import type {
  ConsolidationGroupPlan,
  ConsolidationPlan,
  ConsolidationStrategy,
  Memory,
  StrategyContext,
} from "@abhilov/cortex-core";
import {
  cosineSimilarity,
  extractSignificantTokens,
  LocalHashEmbedder,
} from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

export interface SimilarityConsolidatorOptions {
  similarityThreshold?: number;
}

export class SimilarityConsolidator implements ConsolidationStrategy {
  readonly name = "similarity-merging";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly threshold: number;

  constructor(options: SimilarityConsolidatorOptions = {}) {
    this.threshold = options.similarityThreshold ?? 0.78;
    this.config = { similarityThreshold: this.threshold };
  }

  async consolidate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ConsolidationPlan> {
    const active = memories.filter((m) => (m.status ?? "active") === "active");
    const embedder = context.embedder ?? defaultEmbedder;
    const vecs = new Map<string, number[]>();
    for (const m of active) {
      vecs.set(m.id, m.embedding ?? (await embedder.embed(m.content)));
    }

    const used = new Set<string>();
    const groups: ConsolidationGroupPlan[] = [];
    for (let i = 0; i < active.length; i += 1) {
      const a = active[i]!;
      if (used.has(a.id)) continue;
      const merged: Memory[] = [];
      let bestSim = 0;
      for (let j = i + 1; j < active.length; j += 1) {
        const b = active[j]!;
        if (used.has(b.id) || a.conflictsWith?.includes(b.id)) continue;
        const sim = cosineSimilarity(vecs.get(a.id)!, vecs.get(b.id)!);
        if (sim >= this.threshold) {
          merged.push(b);
          used.add(b.id);
          if (sim > bestSim) bestSim = sim;
        }
      }
      if (merged.length > 0) {
        used.add(a.id);
        groups.push({
          primary: a,
          merged,
          summary: a.content,
          similarity: bestSim,
          reason: `Merged ${merged.length} memory(ies) with cosine >= ${this.threshold}.`,
        });
      }
    }
    return {
      groups,
      skippedCount: active.length - used.size,
      reason: `Similarity consolidation found ${groups.length} merge group(s).`,
    };
  }
}

export interface SemanticConsolidatorOptions {
  threshold?: number;
}

export class SemanticConsolidator implements ConsolidationStrategy {
  readonly name = "semantic-clustering";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly threshold: number;

  constructor(options: SemanticConsolidatorOptions = {}) {
    this.threshold = options.threshold ?? 0.65;
    this.config = { threshold: this.threshold };
  }

  async consolidate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ConsolidationPlan> {
    const active = memories.filter((m) => (m.status ?? "active") === "active");
    const embedder = context.embedder ?? defaultEmbedder;
    const vecs = new Map<string, number[]>();
    const toks = new Map<string, Set<string>>();
    for (const m of active) {
      vecs.set(m.id, m.embedding ?? (await embedder.embed(m.content)));
      toks.set(m.id, new Set(extractSignificantTokens(m.content)));
    }

    const used = new Set<string>();
    const groups: ConsolidationGroupPlan[] = [];
    for (let i = 0; i < active.length; i += 1) {
      const seed = active[i]!;
      if (used.has(seed.id)) continue;
      const cluster: Memory[] = [];
      let avgSim = 0;
      for (let j = i + 1; j < active.length; j += 1) {
        const cand = active[j]!;
        if (used.has(cand.id) || seed.conflictsWith?.includes(cand.id)) continue;
        const cos = Math.max(0, cosineSimilarity(vecs.get(seed.id)!, vecs.get(cand.id)!));
        const st = toks.get(seed.id)!;
        const ct = toks.get(cand.id)!;
        const union = new Set([...st, ...ct]).size;
        let inter = 0;
        for (const t of st) if (ct.has(t)) inter += 1;
        const score = 0.6 * cos + 0.4 * (union > 0 ? inter / union : 0);
        if (score >= this.threshold) {
          cluster.push(cand);
          avgSim += score;
          used.add(cand.id);
        }
      }
      if (cluster.length > 0) {
        used.add(seed.id);
        const primary = [seed, ...cluster].sort((a, b) => b.importance - a.importance)[0]!;
        const others = [seed, ...cluster].filter((m) => m.id !== primary.id);
        groups.push({
          primary,
          merged: others,
          summary: primary.content,
          similarity: avgSim / cluster.length,
          reason: `Semantic cluster of ${cluster.length + 1} memories.`,
        });
      }
    }
    return {
      groups,
      skippedCount: active.length - used.size,
      reason: `Semantic clustering produced ${groups.length} cluster(s).`,
    };
  }
}

export interface TimeWindowConsolidatorOptions {
  windowMinutes?: number;
}

export class TimeWindowConsolidator implements ConsolidationStrategy {
  readonly name = "time-window";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly windowMs: number;

  constructor(options: TimeWindowConsolidatorOptions = {}) {
    const mins = options.windowMinutes ?? 60;
    this.windowMs = mins * 60_000;
    this.config = { windowMinutes: mins };
  }

  async consolidate(memories: Memory[]): Promise<ConsolidationPlan> {
    const sorted = memories
      .filter((m) => (m.status ?? "active") === "active")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const buckets = new Map<string, Memory[]>();
    for (const mem of sorted) {
      const bucketIdx = Math.floor(mem.createdAt.getTime() / this.windowMs);
      const key = `${mem.type}:${bucketIdx}`;
      const list = buckets.get(key) ?? [];
      list.push(mem);
      buckets.set(key, list);
    }

    const groups: ConsolidationGroupPlan[] = [];
    let groupedCount = 0;
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const primary = list.sort((a, b) => b.importance - a.importance)[0]!;
      const merged = list.filter((m) => m.id !== primary.id);
      groupedCount += list.length;
      groups.push({
        primary,
        merged,
        summary: primary.content,
        similarity: 0.5,
        reason: `Grouped ${list.length} ${primary.type} memories within ${Number(this.config.windowMinutes)}m window.`,
      });
    }

    return {
      groups,
      skippedCount: sorted.length - groupedCount,
      reason: `Time-based consolidation formed ${groups.length} window group(s).`,
    };
  }
}
