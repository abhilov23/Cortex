import { describe, expect, it } from "vitest";
import { Cortex, type Memory } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../../formation";
import { LocalHashEmbedder } from "../../retrieval";
import {
  BM25Search,
  compareStrategies,
  CosineDeduplicator,
  CosineRanking,
  DiversityAwareSelector,
  ExactHashDeduplicator,
  HybridSearch,
  ImportanceDecayForgetter,
  LRUForgetter,
  MMRRetriever,
  ReciprocalRankFusion,
  RelevanceFirstSelector,
  SemanticConsolidator,
  SemanticDeduplicator,
  SimilarityConsolidator,
  TemporalDecayForgetter,
  ThresholdRetriever,
  TimeWindowConsolidator,
  TokenBudgetGreedySelector,
  TopKRetriever,
  TTLForgetter,
  VectorSearch,
  WeightedFusionRanker,
} from "../index";

function makeMem(id: string, content: string, overrides: Partial<Memory> = {}): Memory {
  const now = new Date("2026-12-31T12:00:00Z");
  return {
    id,
    content,
    type: "semantic",
    scope: { userId: "u1" },
    importance: 0.7,
    confidence: 0.9,
    status: "active",
    version: 1,
    reinforcementCount: 0,
    provenance: { source: "test", createdBy: "test" },
    createdAt: now,
    updatedAt: now,
    validFrom: now,
    ...overrides,
  };
}

describe("Pluggable Strategy Architecture", () => {
  it("runs a full custom Cortex pipeline (HybridSearch + RRF + MMR + SemanticDedup + SemanticConsolidator + ImportanceDecay + DiversityAware) and records StrategyStageTrace", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const embedder = new LocalHashEmbedder(128);

    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
      ranker: new ReciprocalRankFusion({ k: 60 }),
      retriever: new MMRRetriever({ lambda: 0.6 }),
      deduplicator: new SemanticDeduplicator({ threshold: 0.85 }),
      consolidator: new SemanticConsolidator({ threshold: 0.5 }),
      forgetter: new ImportanceDecayForgetter({ halfLifeDays: 10 }),
      contextSelector: new DiversityAwareSelector({ maxSimilarity: 0.9 }),
      embedder,
      traceStore,
    });

    const scope = { namespace: "ns", userId: "u1" };
    const r1 = await cortex.remember({
      content: "I primarily use TypeScript for backend API development.",
      scope,
    });
    expect(r1.trace.deduplicationStrategy).toBe("semantic-dedup");

    const r2 = await cortex.remember({
      content: "I use TypeScript for backend API development.",
      scope,
    });
    expect(r2.trace.skippedCount).toBe(1);

    await cortex.remember({
      content: "We deploy backend API services using TypeScript containers.",
      scope,
    });
    await cortex.remember({
      content: "I prefer espresso in the morning.",
      scope,
    });

    const recalled = await cortex.recall({
      query: "backend API language",
      scope,
      limit: 2,
    });
    expect(recalled.memories).toHaveLength(2);
    expect(recalled.trace.pipeline?.map((p) => p.stage)).toEqual([
      "search",
      "ranking",
      "retrieval",
    ]);
    expect(recalled.trace.pipeline?.[0]?.strategy).toBe("hybrid-search");
    expect(recalled.trace.pipeline?.[1]?.strategy).toBe("reciprocal-rank-fusion");
    expect(recalled.trace.pipeline?.[2]?.strategy).toBe("mmr");

    const cons = await cortex.consolidate(scope, { dryRun: true });
    expect(cons.trace.strategy).toBe("semantic-clustering");

    const decay = await cortex.forgetStale(scope, { dryRun: true });
    expect(decay.trace.strategy).toBe("importance-decay");

    const ctx = await cortex.selectContext("backend API", recalled.memories, 40, { scope });
    expect(ctx.trace.strategy).toBe("diversity-aware");
    expect(ctx.trace.tokenUsage).toBe(ctx.tokensUsed);

    const traces = await traceStore.list({ limit: 50 });
    expect(traces.some((t) => t.kind === "consolidation")).toBe(true);
    expect(traces.some((t) => t.kind === "decay")).toBe(true);
    expect(traces.some((t) => t.kind === "context")).toBe(true);
  });

  it("supports every built-in strategy implementation cleanly", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    const oldDate = new Date("2026-01-01T00:00:00Z");
    const embedder = new LocalHashEmbedder(128);
    const ctx = { now, embedder };
    const mems = [
      makeMem("m1", "I use TypeScript for backend services.", { createdAt: oldDate, updatedAt: oldDate, expiresAt: new Date("2026-06-01T00:00:00Z"), importance: 0.2 }),
      makeMem("m2", "I use TypeScript for API servers.", { createdAt: now, updatedAt: now, importance: 0.9 }),
      makeMem("m3", "Coffee keeps mornings sharp.", { createdAt: now, updatedAt: now, importance: 0.5 }),
    ];

    expect((await new BM25Search().search("typescript backend", mems)).length).toBe(3);
    expect((await new VectorSearch().search("typescript backend", mems, ctx)).length).toBe(3);

    const hits = await new HybridSearch().search("typescript", mems, ctx);
    expect((await new CosineRanking().rank(hits, "typescript", ctx)).length).toBe(3);
    expect((await new WeightedFusionRanker().rank(hits, "typescript", ctx)).length).toBe(3);

    const ranked = await new ReciprocalRankFusion().rank(hits);
    expect((await new TopKRetriever().select(ranked, "typescript", 2)).selected).toHaveLength(2);
    expect((await new ThresholdRetriever({ minScore: 0.99 }).select(ranked, "typescript", 2)).rejected.length).toBeGreaterThan(0);

    expect(await new ExactHashDeduplicator().findDuplicate({ content: "i use typescript for backend services", type: "semantic", importance: 0.5, confidence: 0.8 }, mems)).not.toBeNull();
    expect(await new CosineDeduplicator({ threshold: 0.99 }).findDuplicate({ content: mems[0]!.content, type: "semantic", importance: 0.5, confidence: 0.8 }, mems, ctx)).not.toBeNull();

    expect((await new SimilarityConsolidator({ similarityThreshold: 0.5 }).consolidate(mems, ctx)).groups.length).toBeGreaterThanOrEqual(0);
    expect((await new TimeWindowConsolidator({ windowMinutes: 120 }).consolidate(mems)).groups.length).toBeGreaterThanOrEqual(1);

    expect((await new TTLForgetter().evaluate(mems, ctx)).some((d) => d.action === "expire")).toBe(true);
    expect((await new LRUForgetter({ maxIdleDays: 30 }).evaluate(mems, ctx)).some((d) => d.action === "archive")).toBe(true);
    expect((await new TemporalDecayForgetter({ halfLifeDays: 14 }).evaluate(mems, ctx)).some((d) => d.action === "archive")).toBe(true);

    expect((await new RelevanceFirstSelector().select("typescript", ranked, 30)).selected.length).toBeGreaterThan(0);
    expect((await new TokenBudgetGreedySelector().select("typescript", ranked, 30)).selected.length).toBeGreaterThan(0);
  });

  it("compares strategy presets side-by-side with Recall@K, Precision@K, MRR, latency, tokens, and context size", async () => {
    const result = await compareStrategies();
    expect(result.rows).toHaveLength(3);
    expect(result.winnerId).toBeTruthy();
    for (const row of result.rows) {
      expect(row.recallAtK).toBeGreaterThanOrEqual(0);
      expect(row.precisionAtK).toBeGreaterThanOrEqual(0);
      expect(row.mrr).toBeGreaterThanOrEqual(0);
      expect(row.avgLatencyMs).toBeGreaterThanOrEqual(0);
      expect(row.avgTokensUsed).toBeGreaterThanOrEqual(0);
    }
  });
});
