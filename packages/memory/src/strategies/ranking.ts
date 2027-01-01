import type {
  RankedHit,
  RankingStrategy,
  SearchHit,
  StrategyContext,
} from "@abhilov/cortex-core";
import {
  cosineSimilarity,
  LocalHashEmbedder,
  recencyScore,
} from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

export class CosineRanking implements RankingStrategy {
  readonly name = "cosine-ranking";
  readonly config: Readonly<Record<string, unknown>> = {};

  async rank(
    hits: SearchHit[],
    query: string,
    context: StrategyContext,
  ): Promise<RankedHit[]> {
    const embedder = context.embedder ?? defaultEmbedder;
    const qVec = await embedder.embed(query);
    const ranked: RankedHit[] = [];
    for (const hit of hits) {
      const mVec =
        hit.memory.embedding ?? (await embedder.embed(hit.memory.content));
      const sim = Math.max(0, Math.min(1, (cosineSimilarity(qVec, mVec) + 1) / 2));
      ranked.push({
        memory: hit.memory,
        score: sim,
        preRankScore: hit.score,
        keywordScore: hit.keywordScore,
        semanticScore: sim,
        reason: `Ranked by cosine similarity (${sim.toFixed(3)}).`,
        signals: { ...hit.signals, cosine: sim },
      });
    }
    return ranked.sort((a, b) => b.score - a.score);
  }
}

export interface WeightedFusionOptions {
  search?: number;
  importance?: number;
  recency?: number;
  confidence?: number;
  conflictPenalty?: number;
}

export class WeightedFusionRanker implements RankingStrategy {
  readonly name = "weighted-fusion";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly weights: {
    search: number;
    importance: number;
    recency: number;
    confidence: number;
  };
  private readonly conflictPenalty: number;

  constructor(options: WeightedFusionOptions = {}) {
    const s = options.search ?? 0.55;
    const imp = options.importance ?? 0.2;
    const rec = options.recency ?? 0.15;
    const conf = options.confidence ?? 0.1;
    const sum = s + imp + rec + conf || 1;
    this.weights = {
      search: s / sum,
      importance: imp / sum,
      recency: rec / sum,
      confidence: conf / sum,
    };
    this.conflictPenalty = options.conflictPenalty ?? 0.12;
    this.config = { ...this.weights, conflictPenalty: this.conflictPenalty };
  }

  async rank(
    hits: SearchHit[],
    _query: string,
    context: StrategyContext,
  ): Promise<RankedHit[]> {
    return hits
      .map((hit) => {
        const rec = recencyScore(hit.memory.createdAt, context.now);
        const hasConflict = Boolean(hit.memory.conflictsWith?.length);
        const penalty = hasConflict ? this.conflictPenalty : 0;
        const base =
          this.weights.search * hit.score +
          this.weights.importance * hit.memory.importance +
          this.weights.recency * rec +
          this.weights.confidence * hit.memory.confidence;
        const score = Math.max(0, base - penalty);
        return {
          memory: hit.memory,
          score,
          preRankScore: hit.score,
          keywordScore: hit.keywordScore,
          semanticScore: hit.semanticScore,
          reason: hasConflict
            ? `Weighted fusion ${base.toFixed(3)} - conflict penalty ${penalty.toFixed(2)}.`
            : `Weighted fusion ${base.toFixed(3)}.`,
          signals: {
            ...hit.signals,
            recency: rec,
            importance: hit.memory.importance,
            confidence: hit.memory.confidence,
            conflictPenalty: penalty,
          },
        };
      })
      .sort((a, b) => b.score - a.score);
  }
}

export interface ReciprocalRankFusionOptions {
  k?: number;
}

export class ReciprocalRankFusion implements RankingStrategy {
  readonly name = "reciprocal-rank-fusion";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly k: number;

  constructor(options: ReciprocalRankFusionOptions = {}) {
    this.k = options.k ?? 60;
    this.config = { k: this.k };
  }

  async rank(hits: SearchHit[]): Promise<RankedHit[]> {
    if (hits.length === 0) return [];
    const byKeyword = [...hits].sort(
      (a, b) => (b.keywordScore ?? b.score) - (a.keywordScore ?? a.score),
    );
    const bySemantic = [...hits].sort(
      (a, b) => (b.semanticScore ?? b.score) - (a.semanticScore ?? a.score),
    );
    const byImportance = [...hits].sort(
      (a, b) => b.memory.importance - a.memory.importance,
    );

    const kwRank = new Map(byKeyword.map((h, i) => [h.memory.id, i + 1]));
    const semRank = new Map(bySemantic.map((h, i) => [h.memory.id, i + 1]));
    const impRank = new Map(byImportance.map((h, i) => [h.memory.id, i + 1]));
    const maxRrf = 3 / (this.k + 1);

    return hits
      .map((hit) => {
        const rk = kwRank.get(hit.memory.id) ?? hits.length;
        const rs = semRank.get(hit.memory.id) ?? hits.length;
        const ri = impRank.get(hit.memory.id) ?? hits.length;
        const rrfRaw = 1 / (this.k + rk) + 1 / (this.k + rs) + 1 / (this.k + ri);
        const score = Math.min(1, rrfRaw / maxRrf);
        return {
          memory: hit.memory,
          score,
          preRankScore: hit.score,
          keywordScore: hit.keywordScore,
          semanticScore: hit.semanticScore,
          reason: `RRF(k=${this.k}): ranks kw=#${rk}, sem=#${rs}, imp=#${ri}.`,
          signals: { ...hit.signals, rrfRaw, kwRank: rk, semRank: rs, impRank: ri },
        };
      })
      .sort((a, b) => b.score - a.score);
  }
}
