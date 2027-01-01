import type {
  DeduplicationMatch,
  DeduplicationStrategy,
  Memory,
  MemoryCandidate,
  StrategyContext,
} from "@abhilov/cortex-core";
import {
  cosineSimilarity,
  extractSignificantTokens,
  LocalHashEmbedder,
} from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export class ExactHashDeduplicator implements DeduplicationStrategy {
  readonly name = "exact-hash";
  readonly config: Readonly<Record<string, unknown>> = {};

  async findDuplicate(
    candidate: MemoryCandidate,
    existing: Memory[],
  ): Promise<DeduplicationMatch | null> {
    const key = normalizeText(candidate.content);
    if (!key) return null;
    for (const mem of existing) {
      if (normalizeText(mem.content) === key) {
        return {
          memory: mem,
          similarity: 1,
          reason: `Exact normalized match with "${mem.id}".`,
        };
      }
    }
    return null;
  }
}

export interface CosineDeduplicatorOptions {
  threshold?: number;
}

export class CosineDeduplicator implements DeduplicationStrategy {
  readonly name = "cosine-dedup";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly threshold: number;

  constructor(options: CosineDeduplicatorOptions = {}) {
    this.threshold = options.threshold ?? 0.92;
    this.config = { threshold: this.threshold };
  }

  async findDuplicate(
    candidate: MemoryCandidate,
    existing: Memory[],
    context: StrategyContext,
  ): Promise<DeduplicationMatch | null> {
    const embedder = context.embedder ?? defaultEmbedder;
    const cVec = await embedder.embed(candidate.content);
    let best: DeduplicationMatch | null = null;
    for (const mem of existing) {
      const mVec = mem.embedding ?? (await embedder.embed(mem.content));
      const sim = cosineSimilarity(cVec, mVec);
      if (sim >= this.threshold && (!best || sim > best.similarity)) {
        best = {
          memory: mem,
          similarity: sim,
          reason: `Cosine similarity ${sim.toFixed(3)} >= ${this.threshold} with "${mem.id}".`,
        };
      }
    }
    return best;
  }
}

export interface SemanticDeduplicatorOptions {
  threshold?: number;
}

export class SemanticDeduplicator implements DeduplicationStrategy {
  readonly name = "semantic-dedup";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly threshold: number;

  constructor(options: SemanticDeduplicatorOptions = {}) {
    this.threshold = options.threshold ?? 0.8;
    this.config = { threshold: this.threshold };
  }

  async findDuplicate(
    candidate: MemoryCandidate,
    existing: Memory[],
    context: StrategyContext,
  ): Promise<DeduplicationMatch | null> {
    const embedder = context.embedder ?? defaultEmbedder;
    const cVec = await embedder.embed(candidate.content);
    const cToks = new Set(extractSignificantTokens(candidate.content));

    let best: DeduplicationMatch | null = null;
    for (const mem of existing) {
      const mVec = mem.embedding ?? (await embedder.embed(mem.content));
      const cos = Math.max(0, cosineSimilarity(cVec, mVec));
      const mToks = new Set(extractSignificantTokens(mem.content));
      const union = new Set([...cToks, ...mToks]).size;
      let inter = 0;
      for (const tok of cToks) if (mToks.has(tok)) inter += 1;
      const jaccard = union > 0 ? inter / union : 0;
      const score = 0.65 * cos + 0.35 * jaccard;
      if (score >= this.threshold && (!best || score > best.similarity)) {
        best = {
          memory: mem,
          similarity: score,
          reason: `Semantic overlap ${score.toFixed(3)} (cos=${cos.toFixed(2)}, jac=${jaccard.toFixed(2)}) with "${mem.id}".`,
        };
      }
    }
    return best;
  }
}
