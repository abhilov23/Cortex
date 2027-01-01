import type {
  Memory,
  SearchHit,
  SearchStrategy,
  StrategyContext,
} from "@abhilov/cortex-core";
import {
  cosineSimilarity,
  extractSignificantTokens,
  LocalHashEmbedder,
} from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

export interface BM25SearchOptions {
  k1?: number;
  b?: number;
}

export class BM25Search implements SearchStrategy {
  readonly name = "bm25";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly k1: number;
  private readonly b: number;

  constructor(options: BM25SearchOptions = {}) {
    this.k1 = options.k1 ?? 1.2;
    this.b = options.b ?? 0.75;
    this.config = { k1: this.k1, b: this.b };
  }

  async search(query: string, memories: Memory[]): Promise<SearchHit[]> {
    if (memories.length === 0) return [];
    const qTokens = extractSignificantTokens(query);
    const terms = qTokens.length > 0 ? qTokens : tokenize(query);
    if (terms.length === 0) {
      return memories.map((memory) => ({
        memory,
        score: 0,
        keywordScore: 0,
        reason: "Empty query.",
      }));
    }

    const docs = memories.map((m) => tokenize(m.content));
    const avgLen =
      docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, docs.length);
    const df = new Map<string, number>();
    for (const term of new Set(terms)) {
      let count = 0;
      for (const doc of docs) {
        if (doc.includes(term)) count += 1;
      }
      df.set(term, count);
    }

    const N = memories.length;
    const rawScores = docs.map((doc) => {
      const tfMap = new Map<string, number>();
      for (const tok of doc) tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);
      let score = 0;
      for (const term of terms) {
        const tf = tfMap.get(term) ?? 0;
        if (tf === 0) continue;
        const nq = df.get(term) ?? 0;
        const idf = Math.log((N - nq + 0.5) / (nq + 0.5) + 1);
        const denom = tf + this.k1 * (1 - this.b + this.b * (doc.length / Math.max(1, avgLen)));
        score += idf * ((tf * (this.k1 + 1)) / denom);
      }
      return score;
    });

    const maxScore = Math.max(0.0001, ...rawScores);
    return memories.map((memory, idx) => {
      const norm = Math.min(1, rawScores[idx]! / maxScore);
      return {
        memory,
        score: norm,
        keywordScore: norm,
        reason: `BM25 score ${rawScores[idx]!.toFixed(3)} (norm ${norm.toFixed(3)}).`,
        signals: { bm25: rawScores[idx]!, bm25Norm: norm },
      };
    });
  }
}

export interface VectorSearchOptions {
  minSimilarity?: number;
}

export class VectorSearch implements SearchStrategy {
  readonly name = "vector-similarity";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly minSimilarity: number;

  constructor(options: VectorSearchOptions = {}) {
    this.minSimilarity = options.minSimilarity ?? 0;
    this.config = { minSimilarity: this.minSimilarity };
  }

  async search(
    query: string,
    memories: Memory[],
    context: StrategyContext,
  ): Promise<SearchHit[]> {
    const embedder = context.embedder ?? defaultEmbedder;
    const qVec = await embedder.embed(query);
    const hits: SearchHit[] = [];

    for (const memory of memories) {
      const mVec = memory.embedding ?? (await embedder.embed(memory.content));
      const rawSim = cosineSimilarity(qVec, mVec);
      const sim = Math.max(0, Math.min(1, (rawSim + 1) / 2));
      if (rawSim < this.minSimilarity) continue;
      hits.push({
        memory,
        score: sim,
        semanticScore: sim,
        reason: `Vector cosine similarity ${rawSim.toFixed(3)}.`,
        signals: { cosineRaw: rawSim, semantic: sim },
      });
    }
    return hits;
  }
}

export interface HybridSearchOptions {
  semanticWeight?: number;
  keywordWeight?: number;
  k1?: number;
  b?: number;
}

export class HybridSearch implements SearchStrategy {
  readonly name = "hybrid-search";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly semanticWeight: number;
  private readonly keywordWeight: number;
  private readonly bm25: BM25Search;
  private readonly vector: VectorSearch;

  constructor(options: HybridSearchOptions = {}) {
    const sw = options.semanticWeight ?? 0.7;
    const kw = options.keywordWeight ?? 0.3;
    const total = sw + kw || 1;
    this.semanticWeight = sw / total;
    this.keywordWeight = kw / total;
    this.bm25 = new BM25Search({ k1: options.k1, b: options.b });
    this.vector = new VectorSearch();
    this.config = {
      semanticWeight: Number(this.semanticWeight.toFixed(3)),
      keywordWeight: Number(this.keywordWeight.toFixed(3)),
    };
  }

  async search(
    query: string,
    memories: Memory[],
    context: StrategyContext,
  ): Promise<SearchHit[]> {
    const [kwHits, semHits] = await Promise.all([
      this.bm25.search(query, memories),
      this.vector.search(query, memories, context),
    ]);

    const kwById = new Map(kwHits.map((h) => [h.memory.id, h]));
    const semById = new Map(semHits.map((h) => [h.memory.id, h]));

    return memories.map((memory) => {
      const kw = kwById.get(memory.id)?.keywordScore ?? 0;
      const sem = semById.get(memory.id)?.semanticScore ?? 0;
      const score = this.semanticWeight * sem + this.keywordWeight * kw;
      return {
        memory,
        score,
        keywordScore: kw,
        semanticScore: sem,
        reason: `Hybrid (${this.semanticWeight.toFixed(2)}*sem ${sem.toFixed(3)} + ${this.keywordWeight.toFixed(2)}*bm25 ${kw.toFixed(3)}).`,
        signals: { semantic: sem, keyword: kw },
      };
    });
  }
}
