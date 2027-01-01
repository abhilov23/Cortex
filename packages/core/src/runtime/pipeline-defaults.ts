import type { Memory } from "../representation";
import type {
  RankedHit,
  RankingStrategy,
  SearchHit,
  SearchStrategy,
  SelectionStrategy,
  StrategyContext,
} from "../strategies";

export interface DeclarativeSearchConfig {
  strategy: "bm25" | "vector" | "hybrid";
  semanticWeight?: number;
  keywordWeight?: number;
}

export interface DeclarativeRetrievalConfig {
  strategy: "topk" | "threshold" | "mmr" | "vector" | "hybrid" | "lexical";
  lambda?: number;
  minScore?: number;
}

export interface DeclarativeRankingConfig {
  strategy: "cosine" | "weighted" | "rrf";
  k?: number;
}

export interface InlineEvalSample {
  id?: string;
  observations: string[];
  query: string;
  expectedTerms: string[];
  k?: number;
  tokenBudget?: number;
}

export interface CortexEvalRequest {
  dataset: string | InlineEvalSample[];
  retrieval?: "hybrid" | "vector" | "semantic" | "lexical" | "bm25";
  limit?: number;
}

export interface CortexEvalResult {
  retrieval: string;
  caseCount: number;
  precisionAtK: number;
  recallAtK: number;
  mrr: number;
  ndcgAtK: number;
  duplicateRate: number;
  contradictionRate: number;
  contextPollution: number;
  tokenEfficiency: number;
  avgLatencyMs: number;
  cases: Array<{
    id: string;
    query: string;
    precisionAtK: number;
    recallAtK: number;
    mrr: number;
    ndcgAtK: number;
    latencyMs: number;
  }>;
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "did", "do", "does",
  "for", "from", "in", "is", "it", "my", "of", "on", "or", "that", "the",
  "this", "to", "use", "used", "was", "what", "which", "who", "with",
]);

export function normalizeQueryText(query: string): string {
  const tokens = query
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
  return tokens.length > 0
    ? Array.from(new Set(tokens)).join(" ")
    : query.toLowerCase().trim();
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function hashEmbed(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = tokenize(text);
  for (const tok of tokens) {
    let h = 2166136261;
    for (let i = 0; i < tok.length; i += 1) {
      h ^= tok.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] = (vec[idx] ?? 0) + 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return norm > 0 ? vec.map((v) => v / norm) : vec;
}

function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  return na > 0 && nb > 0 ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

function keywordOverlap(query: string, content: string): number {
  const qToks = Array.from(new Set(tokenize(query)));
  if (qToks.length === 0) return 0;
  const cSet = new Set(tokenize(content));
  let hits = 0;
  for (const t of qToks) {
    if (cSet.has(t)) hits += 1;
  }
  return hits / qToks.length;
}

function recencyFactor(createdAt: Date, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - createdAt.getTime()) / 86_400_000);
  return Math.exp(-ageDays / 30);
}

export function createDeclarativeSearcher(
  config: DeclarativeSearchConfig,
): SearchStrategy {
  const sw = config.semanticWeight ?? 0.65;
  const kw = config.keywordWeight ?? 0.35;
  return {
    name: `core-${config.strategy}`,
    config: { ...config },
    async search(query: string, memories: Memory[], context: StrategyContext): Promise<SearchHit[]> {
      const qVec = context.embedder
        ? await context.embedder.embed(query)
        : hashEmbed(query);
      const hits: SearchHit[] = [];
      for (const memory of memories) {
        const keywordScore = keywordOverlap(query, memory.content);
        const mVec =
          memory.embedding ??
          (context.embedder
            ? await context.embedder.embed(memory.content)
            : hashEmbed(memory.content));
        const semanticScore = Math.max(0, cosine(qVec, mVec));
        const recency = recencyFactor(memory.createdAt, context.now);
        const score =
          config.strategy === "bm25"
            ? keywordScore
            : config.strategy === "vector"
              ? semanticScore
              : semanticScore * sw + keywordScore * kw;
        hits.push({
          memory,
          score,
          keywordScore,
          semanticScore,
          signals: { recency },
          reason: `Matched via declarative ${config.strategy} search.`,
        });
      }
      return hits;
    },
  };
}

export function createDeclarativeRanker(
  config: DeclarativeRankingConfig,
): RankingStrategy {
  const k = config.k ?? 60;
  return {
    name: `core-${config.strategy}`,
    config: { ...config },
    async rank(hits: SearchHit[], _query: string, context: StrategyContext): Promise<RankedHit[]> {
      if (config.strategy === "rrf") {
        const byKw = [...hits].sort((a, b) => (b.keywordScore ?? 0) - (a.keywordScore ?? 0));
        const bySem = [...hits].sort((a, b) => (b.semanticScore ?? 0) - (a.semanticScore ?? 0));
        const kwRank = new Map(byKw.map((h, i) => [h.memory.id, i + 1]));
        const semRank = new Map(bySem.map((h, i) => [h.memory.id, i + 1]));
        return hits
          .map((h) => {
            const rrf =
              1 / (k + (kwRank.get(h.memory.id) ?? hits.length + 1)) +
              1 / (k + (semRank.get(h.memory.id) ?? hits.length + 1));
            const scaled = rrf * (k + 1) * 0.5;
            return {
              ...h,
              preRankScore: h.score,
              score: scaled,
              reason: `Ranked via Reciprocal Rank Fusion (k=${k}).`,
            };
          })
          .sort((a, b) => b.score - a.score);
      }

      if (config.strategy === "cosine") {
        return [...hits]
          .map((h) => ({
            ...h,
            preRankScore: h.score,
            score: h.semanticScore ?? h.score,
            reason: "Ranked by semantic cosine similarity.",
          }))
          .sort((a, b) => b.score - a.score);
      }

      return [...hits]
        .map((h) => {
          const recency = h.signals?.recency ?? recencyFactor(h.memory.createdAt, context.now);
          const score = h.score * 0.65 + h.memory.importance * 0.2 + recency * 0.15;
          return {
            ...h,
            preRankScore: h.score,
            score,
            signals: { ...(h.signals ?? {}), recency },
            reason: "Ranked by weighted score + importance + recency.",
          };
        })
        .sort((a, b) => b.score - a.score);
    },
  };
}

export function createDeclarativeSelector(
  config: DeclarativeRetrievalConfig,
): SelectionStrategy {
  const lambda = config.lambda ?? 0.65;
  const minScore = config.minScore ?? 0.15;
  return {
    name: `core-${config.strategy}`,
    config: { ...config },
    async select(hits: RankedHit[], _query: string, limit: number) {
      if (config.strategy === "threshold") {
        const passing = hits.filter((h) => h.score >= minScore);
        const selected = passing.slice(0, limit);
        const selIds = new Set(selected.map((h) => h.memory.id));
        return {
          selected,
          rejected: hits
            .filter((h) => !selIds.has(h.memory.id))
            .map((hit) => ({
              hit,
              reason:
                hit.score < minScore
                  ? `Excluded: score (${hit.score.toFixed(2)}) below threshold (${minScore.toFixed(2)}).`
                  : `Excluded by retrieval limit (${limit}).`,
            })),
        };
      }

      if (config.strategy === "mmr") {
        const remaining = [...hits];
        const selected: RankedHit[] = [];
        while (selected.length < limit && remaining.length > 0) {
          let bestIdx = 0;
          let bestScore = -Infinity;
          for (let i = 0; i < remaining.length; i += 1) {
            const cand = remaining[i]!;
            const candVec = cand.memory.embedding ?? hashEmbed(cand.memory.content);
            let maxSim = 0;
            for (const picked of selected) {
              const pVec = picked.memory.embedding ?? hashEmbed(picked.memory.content);
              maxSim = Math.max(maxSim, cosine(candVec, pVec));
            }
            const mmr = lambda * cand.score - (1 - lambda) * maxSim;
            if (mmr > bestScore) {
              bestScore = mmr;
              bestIdx = i;
            }
          }
          selected.push(remaining.splice(bestIdx, 1)[0]!);
        }
        return {
          selected,
          rejected: remaining.map((hit) => ({
            hit,
            reason: `Excluded by MMR diversity selection (limit ${limit}).`,
          })),
        };
      }

      return {
        selected: hits.slice(0, limit),
        rejected: hits.slice(limit).map((hit) => ({
          hit,
          reason: `Excluded by retrieval limit (${limit}).`,
        })),
      };
    },
  };
}
