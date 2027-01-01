import { describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { MemoryConsolidator } from "../consolidation";
import { MemoryDecayEngine } from "../decay";
import {
  contextPollution,
  contradictionRate,
  CortexEvaluator,
  duplicateRate,
  ndcgAtK,
  tokenEfficiency,
} from "../eval";
import { BasicMemoryFormer } from "../formation";
import { MemoryGovernance } from "../privacy";
import { buildReplaySpec, replayRetrieval } from "../replay";
import { LocalHashEmbedder } from "../retrieval";
import {
  CustomConflictResolver,
  HybridSearch,
  MMRRetriever,
  PreferHighConfidenceResolver,
  ReciprocalRankFusion,
  SupersedeOldResolver,
} from "../strategies";

describe("Observable Memory Infrastructure (V4)", () => {
  it("supports hierarchical scope isolation and explicit multi-scope allow-list", async () => {
    const store = new InMemoryStore();
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      retriever: new MMRRetriever({ lambda: 0.7 }),
    });

    await cortex.remember({
      content: "Org A uses TypeScript strictly.",
      scope: { organizationId: "org_a", applicationId: "app_1", userId: "u1", agentId: "ag1", sessionId: "s1" },
    });
    await cortex.remember({
      content: "Org B uses Go for everything.",
      scope: { organizationId: "org_b", applicationId: "app_1", userId: "u1", agentId: "ag1", sessionId: "s1" },
    });

    const orgAOnly = await cortex.recall({
      query: "programming language",
      scope: { organizationId: "org_a", userId: "u1" },
    });
    expect(orgAOnly.memories).toHaveLength(1);
    expect(orgAOnly.memories[0]?.content).toContain("Org A");

    const bothExplicit = await cortex.recall({
      query: "programming language",
      scope: { organizationId: "org_a" },
      scopes: [
        { organizationId: "org_a", userId: "u1" },
        { organizationId: "org_b", userId: "u1" },
      ],
    });
    expect(bothExplicit.memories).toHaveLength(2);
  });

  it("supports semantic conflict resolution (supersede_old, prefer_high_confidence, custom) without losing history", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    let seq = 0;

    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      conflictResolver: new SupersedeOldResolver(),
      traceStore,
      idGenerator: () => `mem_${++seq}`,
    });

    const scope = { namespace: "prefs", userId: "u1" };
    await cortex.remember({ content: "User prefers Python.", scope });
    await cortex.remember({ content: "User now prefers TypeScript.", scope });

    const oldMem = await store.get("mem_1");
    expect(oldMem?.status).toBe("superseded");
    expect(oldMem?.supersededBy).toBe("mem_2");
    expect(oldMem?.history?.some((h) => h.event === "conflicted")).toBe(true);
    expect(oldMem?.history?.some((h) => h.event === "superseded")).toBe(true);

    const hist = await cortex.memory.history("mem_1");
    expect(hist.length).toBeGreaterThanOrEqual(3);

    const snapAt = await cortex.memory.at({
      memoryId: "mem_1",
      timestamp: new Date(),
    });
    expect(snapAt?.status).toBe("superseded");

    const confStore = new InMemoryStore();
    const confCortex = new Cortex({
      store: confStore,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      conflictResolver: new PreferHighConfidenceResolver(),
    });
    expect(confCortex).toBeTruthy();

    const customResolver = new CustomConflictResolver(async () => ({
      strategy: "custom",
      winner: "both",
      reason: "Keep both for A/B review",
    }));
    expect(customResolver.name).toBe("custom");
  });

  it("supports typed memories via defineMemory() and all lifecycle hooks", async () => {
    const store = new InMemoryStore();
    const called: string[] = [];

    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      ranker: new ReciprocalRankFusion(),
      retriever: new MMRRetriever({ lambda: 0.6 }),
      hooks: {
        beforeRemember: (input) => {
          called.push("beforeRemember");
          return input;
        },
        afterRemember: () => { called.push("afterRemember"); },
        beforeSearch: () => { called.push("beforeSearch"); },
        afterSearch: () => { called.push("afterSearch"); },
        beforeRank: () => { called.push("beforeRank"); },
        afterRank: () => { called.push("afterRank"); },
        beforeRetrieve: () => { called.push("beforeRetrieve"); },
        afterRetrieve: () => { called.push("afterRetrieve"); },
      },
    });

    const PreferenceMemory = cortex.defineMemory({
      name: "preference",
      schema: {
        subject: "string",
        preference: "string",
        confidence: "number",
      },
    });

    const saved = await PreferenceMemory.create(
      { subject: "editor", preference: "Neovim", confidence: 0.92 },
      { userId: "u1" },
    );
    expect(saved.memories[0]?.metadata?.memorySchema).toBe("preference");
    await expect(
      PreferenceMemory.create(
        { subject: "editor", preference: "Neovim", confidence: "bad" as unknown as number },
        { userId: "u1" },
      ),
    ).rejects.toThrow(/expected "number"/);

    const recalled = await cortex.recall({ query: "editor preference", scope: { userId: "u1" } });
    expect(recalled.trace.candidates[0]?.strategy).toContain("hybrid-search");
    expect(called).toEqual([
      "beforeRemember",
      "afterRemember",
      "beforeSearch",
      "afterSearch",
      "beforeRank",
      "afterRank",
      "beforeRetrieve",
      "afterRetrieve",
    ]);
  });

  it("replays retrieval non-mutatingly and evaluates/optimizes pipelines via CortexEvaluator", async () => {
    const store = new InMemoryStore();
    const evaluator = new CortexEvaluator();
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      evaluator,
      embedder: new LocalHashEmbedder(128),
    });

    const scope = { userId: "u1" };
    await cortex.remember({ content: "I prefer TypeScript for backend APIs.", scope });
    await cortex.remember({ content: "I love dark roast coffee.", scope });
    const memories = await store.list({ userId: "u1" });

    const replay = await replayRetrieval({
      memories,
      query: "backend API language",
      scope,
      limit: 2,
      tokenBudget: 80,
      expectedTerms: ["typescript"],
      original: buildReplaySpec({ search: "bm25", ranking: "weighted", retrieval: "topk" }),
      replay: buildReplaySpec({ search: "hybrid", ranking: "rrf", retrieval: "mmr" }),
    });
    expect(replay.mutatedProduction).toBe(false);
    expect(replay.original.selected.length).toBeGreaterThan(0);
    expect(replay.replay.selected.length).toBeGreaterThan(0);

    const bench = await cortex.evals.compare({
      pipelines: ["bm25", "vector", "hybrid", "hybrid-mmr"],
    });
    expect(bench.rows).toHaveLength(4);
    expect(bench.winnerId).toBeTruthy();

    const opt = await cortex.optimize({
      objective: { recall: "maximize", latency: "<50ms", contextTokens: "<3000" },
    });
    expect(opt.evaluatedCount).toBe(16);
    expect(opt.recommended.search).toBeTruthy();
    expect(opt.metrics.recallAtK).toBeGreaterThanOrEqual(0);
  });

  it("isolates governance purge/export, consolidator, decay, and TraceFilter across org/app/agent and reinforced records", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const now = new Date("2027-01-01T00:00:00Z");
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      searcher: new HybridSearch(),
      traceStore,
      now: () => now,
    });

    const scopeA = { organizationId: "org_a", applicationId: "app_1", namespace: "prod", userId: "u1", agentId: "ag_1" };
    const scopeB = { organizationId: "org_b", applicationId: "app_1", namespace: "prod", userId: "u1", agentId: "ag_2" };

    // Reinforce a memory in org_a so its status transitions active -> reinforced
    await cortex.remember({ content: "Org A prefers TypeScript for APIs.", scope: scopeA });
    await cortex.remember({ content: "Org A prefers TypeScript for APIs.", scope: scopeA });
    await cortex.remember({ content: "Org B prefers Rust for APIs.", scope: scopeB });

    const traceA = await traceStore.list({ organizationId: "org_a", applicationId: "app_1", agentId: "ag_1" });
    const traceB = await traceStore.list({ organizationId: "org_b", agentId: "ag_2" });
    expect(traceA.length).toBeGreaterThan(0);
    expect(traceB.length).toBeGreaterThan(0);
    expect(traceA.every((t) => t.scope?.organizationId === "org_a")).toBe(true);

    // Consolidator & Decay must evaluate reinforced records in org_a without touching org_b
    const consolidator = new MemoryConsolidator({ store, traceStore, now: () => now });
    const consol = await consolidator.consolidate(scopeA, { dryRun: true });
    expect(consol.evaluatedCount).toBe(1);

    const decay = new MemoryDecayEngine({ store, traceStore, now: () => now });
    const decayReport = await decay.evaluate(scopeA);
    expect(decayReport.evaluatedCount).toBe(1);

    // Governance purgeScope must only delete org_a, leaving org_b intact
    const gov = new MemoryGovernance({ store, traceStore, now: () => now });
    const deleted = await gov.purgeScope({ organizationId: "org_a", userId: "u1" });
    expect(deleted).toBe(1);
    expect(await store.list({ organizationId: "org_b", userId: "u1" })).toHaveLength(1);
  });

  it("supports declarative search/retrieval/ranking config, explicit 7-stage traces, cortex.eval(), and extended metrics", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      search: { strategy: "hybrid" },
      retrieval: { strategy: "vector" },
      ranking: { strategy: "rrf" },
      traceStore,
    });

    const scope = { userId: "decl_u1" };
    const saved = await cortex.remember({
      content: "I primarily use TypeScript for backend API development.",
      scope,
    });
    expect(saved.trace.stages?.map((s) => s.name)).toEqual([
      "Input",
      "Extraction",
      "Classification",
      "Deduplication",
      "Conflict Detection",
      "Storage",
      "Indexing",
    ]);

    const recalled = await cortex.recall({
      query: "What language is used for backend APIs?",
      scope,
      limit: 3,
    });
    expect(recalled.trace.originalQuery).toBe("What language is used for backend APIs?");
    expect(recalled.trace.processedQuery).toBeTruthy();
    expect(recalled.trace.stages?.map((s) => s.name)).toEqual([
      "Query",
      "Query Processing",
      "Candidate Generation",
      "Retrieval",
      "Ranking",
      "Filtering",
      "Context Assembly",
    ]);

    const evalRes = await cortex.eval({
      dataset: [
        {
          id: "ts-api",
          observations: [
            "I use TypeScript for backend APIs.",
            "I like espresso in the morning.",
          ],
          query: "backend API language",
          expectedTerms: ["typescript"],
          k: 2,
          tokenBudget: 40,
        },
      ],
      retrieval: "hybrid",
    });
    expect(evalRes.caseCount).toBe(1);
    expect(evalRes.ndcgAtK).toBeGreaterThan(0);
    expect(evalRes.recallAtK).toBe(1);

    expect(ndcgAtK(["a", "b"], { a: 3, b: 1 }, 2)).toBeCloseTo(1, 5);
    expect(duplicateRate(["Hello world", "hello world!", "Other"])).toBeCloseTo(1 / 3, 5);
    expect(contradictionRate([{ conflictsWith: ["x"] }, {}])).toBe(0.5);
    expect(contextPollution(["TypeScript APIs", "Likes espresso"], ["typescript"])).toBe(0.5);
    expect(tokenEfficiency(["typescript", "pnpm"], "Uses TypeScript and pnpm", 10)).toBe(20);
  });
});
