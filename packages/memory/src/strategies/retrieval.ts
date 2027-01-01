import type {
  RankedHit,
  SelectionStrategy,
  StrategyContext,
} from "@abhilov/cortex-core";
import { cosineSimilarity, LocalHashEmbedder } from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

export class TopKRetriever implements SelectionStrategy {
  readonly name = "top-k";
  readonly config: Readonly<Record<string, unknown>> = {};

  async select(hits: RankedHit[], _query: string, limit: number) {
    const selected: RankedHit[] = [];
    const rejected: Array<{ hit: RankedHit; reason: string }> = [];
    for (let i = 0; i < hits.length; i += 1) {
      const hit = hits[i]!;
      if (i < limit) {
        selected.push(hit);
      } else {
        rejected.push({ hit, reason: `Excluded by top-k limit (${limit}).` });
      }
    }
    return { selected, rejected };
  }
}

export interface ThresholdRetrieverOptions {
  minScore?: number;
}

export class ThresholdRetriever implements SelectionStrategy {
  readonly name = "similarity-threshold";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly minScore: number;

  constructor(options: ThresholdRetrieverOptions = {}) {
    this.minScore = options.minScore ?? 0.35;
    this.config = { minScore: this.minScore };
  }

  async select(hits: RankedHit[], _query: string, limit: number) {
    const selected: RankedHit[] = [];
    const rejected: Array<{ hit: RankedHit; reason: string }> = [];
    for (const hit of hits) {
      if (hit.score < this.minScore) {
        rejected.push({
          hit,
          reason: `Score ${hit.score.toFixed(3)} below threshold ${this.minScore}.`,
        });
      } else if (selected.length >= limit) {
        rejected.push({
          hit,
          reason: `Passed threshold but excluded by limit (${limit}).`,
        });
      } else {
        selected.push(hit);
      }
    }
    return { selected, rejected };
  }
}

export interface MMRRetrieverOptions {
  /** Balance relevance (1.0) vs diversity (0.0). Default 0.6. */
  lambda?: number;
}

export class MMRRetriever implements SelectionStrategy {
  readonly name = "mmr";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly lambda: number;

  constructor(options: MMRRetrieverOptions = {}) {
    this.lambda = Math.max(0, Math.min(1, options.lambda ?? 0.6));
    this.config = { lambda: this.lambda };
  }

  async select(
    hits: RankedHit[],
    _query: string,
    limit: number,
    context: StrategyContext,
  ) {
    if (hits.length === 0 || limit <= 0) {
      return {
        selected: [],
        rejected: hits.map((hit) => ({ hit, reason: "Zero retrieval limit." })),
      };
    }

    const embedder = context.embedder ?? defaultEmbedder;
    const vecs = new Map<string, number[]>();
    for (const hit of hits) {
      vecs.set(
        hit.memory.id,
        hit.memory.embedding ?? (await embedder.embed(hit.memory.content)),
      );
    }

    const remaining = [...hits];
    const selected: RankedHit[] = [];

    while (selected.length < limit && remaining.length > 0) {
      let bestIdx = 0;
      let bestMmr = -Infinity;
      for (let i = 0; i < remaining.length; i += 1) {
        const cand = remaining[i]!;
        const cVec = vecs.get(cand.memory.id)!;
        let maxRedundancy = 0;
        for (const chosen of selected) {
          const sim = Math.max(0, cosineSimilarity(cVec, vecs.get(chosen.memory.id)!));
          if (sim > maxRedundancy) maxRedundancy = sim;
        }
        const mmr =
          this.lambda * cand.score - (1 - this.lambda) * maxRedundancy;
        if (mmr > bestMmr) {
          bestMmr = mmr;
          bestIdx = i;
        }
      }
      const [picked] = remaining.splice(bestIdx, 1);
      if (picked) {
        selected.push({
          ...picked,
          reason: `MMR selected (lambda=${this.lambda}, mmr=${bestMmr.toFixed(3)}).`,
          signals: { ...picked.signals, mmr: bestMmr },
        });
      }
    }

    return {
      selected,
      rejected: remaining.map((hit) => ({
        hit,
        reason: `MMR excluded (redundancy/limit ${limit}).`,
      })),
    };
  }
}
