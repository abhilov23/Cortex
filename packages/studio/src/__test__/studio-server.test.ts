import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { JsonFileTraceStore } from "../json-file-trace-store";
import { startStudioServer } from "../studio-server";
import { StudioService } from "../studio-service";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "cortex-studio-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("JsonFileTraceStore", () => {
  it("persists traces across instances and respects maxEntries", async () => {
    const dir = makeTempDir();
    const traceFile = join(dir, "traces.json");
    const storeA = new JsonFileTraceStore(traceFile, 10);

    for (let i = 0; i < 12; i += 1) {
      await storeA.record({
        id: `tr_${i}`,
        kind: "storage",
        timestamp: new Date(1700000000000 + i * 1000),
        durationMs: i,
        summary: `Event ${i}`,
        correlationId: "corr_test",
        payload: { i },
      });
    }

    const storeB = new JsonFileTraceStore(traceFile, 10);
    const loaded = await storeB.list();
    expect(loaded).toHaveLength(10);
    expect(loaded[0]?.id).toBe("tr_11");
    expect(loaded[9]?.id).toBe("tr_2");

    await storeB.clear();
    expect(await new JsonFileTraceStore(traceFile, 10).list()).toHaveLength(0);
  });
});

describe("Cortex Studio HTTP server", () => {
  it("serves UI and full end-to-end observability, lifecycle, context, diagnosis, eval, and experiment APIs", async () => {
    const dir = makeTempDir();
    const service = new StudioService({
      dataPath: join(dir, "memory.json"),
      tracePath: join(dir, "traces.json"),
    });
    const { server, url } = await startStudioServer(service, { port: 0 });

    try {
      // UI HTML + client JS syntax check
      const htmlRes = await fetch(`${url}/`);
      expect(htmlRes.status).toBe(200);
      const html = await htmlRes.text();
      expect(html).toContain("Cortex Studio");
      expect(html).toContain("LOCAL-FIRST");
      const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
      expect(scriptMatch?.[1]).toBeTruthy();
      expect(() => new Function(scriptMatch![1]!)).not.toThrow();

      // SSE events endpoint responds with connected event
      const ac = new AbortController();
      const sseRes = await fetch(`${url}/api/events`, { signal: ac.signal });
      expect(sseRes.status).toBe(200);
      expect(sseRes.headers.get("content-type")).toContain("text/event-stream");
      const reader = sseRes.body!.getReader();
      const firstChunk = await reader.read();
      const sseText = new TextDecoder().decode(firstChunk.value);
      expect(sseText).toContain("event: connected");
      ac.abort();

      // Health
      const health = await (await fetch(`${url}/api/health`)).json();
      expect(health.ok).toBe(true);
      expect(health.mode).toBe("local-first");

      // Seed demo
      const seeded = await (
        await fetch(`${url}/api/seed`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            scope: { namespace: "demo", userId: "user_1" },
          }),
        })
      ).json();
      expect(seeded.seeded).toBeGreaterThan(0);

      // Overview
      const overview = await (await fetch(`${url}/api/overview`)).json();
      expect(overview.totalMemories).toBeGreaterThan(0);
      expect(overview.openConflicts).toBeGreaterThanOrEqual(1);
      expect(overview.recentRequests.length).toBeGreaterThan(0);

      // List memories & create/update/delete
      const list = await (
        await fetch(`${url}/api/memories?namespace=demo&userId=user_1`)
      ).json();
      expect(list.count).toBeGreaterThan(0);

      const createdRes = await fetch(`${url}/api/memories`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          content: "I deploy services using Docker containers.",
          scope: { namespace: "demo", userId: "user_1" },
          correlationId: "req_custom_1",
        }),
      });
      expect(createdRes.status).toBe(201);
      const created = await createdRes.json();
      const memId = created.memories[0].id as string;
      expect(memId).toBeTruthy();
      expect(created.trace.stages?.length).toBe(7);

      const detail = await (
        await fetch(`${url}/api/memories/${encodeURIComponent(memId)}`)
      ).json();
      expect(detail.memory.id).toBe(memId);
      expect(detail.relatedTraces.length).toBeGreaterThan(0);

      const patched = await (
        await fetch(`${url}/api/memories/${encodeURIComponent(memId)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "I deploy services using Docker and Compose.",
          }),
        })
      ).json();
      expect(patched.version).toBe(2);

      // Recall
      const recalled = await (
        await fetch(`${url}/api/recall`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "server programming stack",
            scope: { namespace: "demo", userId: "user_1" },
            strategy: "hybrid",
            limit: 4,
            correlationId: "req_custom_1",
          }),
        })
      ).json();
      expect(recalled.trace.strategy).toBe("hybrid");
      expect(recalled.trace.stages?.length).toBe(7);
      expect(recalled.trace.processedQuery).toBeTruthy();
      expect(recalled.memories.length).toBeGreaterThan(0);

      // Context
      const ctx = await (
        await fetch(`${url}/api/context`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "server programming stack",
            scope: { namespace: "demo", userId: "user_1" },
            tokenBudget: 80,
            systemPrompt: "Be concise.",
            ragSnippet: "Local docs chunk.",
            correlationId: "req_custom_1",
          }),
        })
      ).json();
      expect(ctx.assembled.prompt).toContain("Be concise.");
      expect(ctx.funnel.availableCount).toBeGreaterThan(0);

      // Correlated request pipeline
      const requests = await (await fetch(`${url}/api/requests`)).json();
      const customReq = requests.requests.find(
        (r: { correlationId: string }) => r.correlationId === "req_custom_1",
      );
      expect(customReq).toBeTruthy();
      const stageNames = customReq.stages.map((s: { stage: string }) => s.stage);
      expect(stageNames).toContain("Formation");
      expect(stageNames).toContain("Storage");
      expect(stageNames).toContain("Retrieval & Ranking");
      expect(stageNames).toContain("Context");

      // Failure diagnosis
      const diag = await (
        await fetch(`${url}/api/diagnose`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "server programming stack",
            expectedTerm: "typescript",
            scope: { namespace: "demo", userId: "user_1" },
          }),
        })
      ).json();
      expect(diag.checks.length).toBeGreaterThan(0);

      // Evals
      const evals = await (
        await fetch(`${url}/api/evals`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ strategy: "hybrid" }),
        })
      ).json();
      expect(evals.total).toBe(14);
      expect(evals.passed).toBeGreaterThan(0);

      // Connectors status (never exposes raw API keys)
      const connectors = await (await fetch(`${url}/api/connectors`)).json();
      expect(connectors.local.configured).toBe(true);
      expect(typeof connectors.supermemory.configured).toBe("boolean");
      expect(typeof connectors.mem0.configured).toBe("boolean");
      expect(JSON.stringify(connectors)).not.toContain("apiKey");

      // Experiments (built-in + custom dataset)
      const exp = await (
        await fetch(`${url}/api/experiments`, { method: "POST" })
      ).json();
      expect(exp.report.variants.length).toBe(3);

      const customExp = await (
        await fetch(`${url}/api/experiments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: "Custom check",
            dataset: [
              {
                id: "c1",
                observations: ["I use Postgres for billing."],
                query: "billing database",
                expectedTerms: ["postgres"],
                k: 1,
                tokenBudget: 40,
              },
            ],
          }),
        })
      ).json();
      expect(customExp.report.sampleCount).toBe(1);

      // Export & Import
      const exported = await (
        await fetch(`${url}/api/export?namespace=demo&userId=user_1`)
      ).json();
      expect(exported.count).toBeGreaterThan(0);
      expect(Array.isArray(exported.memories)).toBe(true);
      expect(exported.memories.length).toBe(exported.count);

      const imported = await (
        await fetch(`${url}/api/import`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            memories: [
              { id: "mem_imp_test_1", content: "Imported preference: Vim keys." },
              { id: "mem_imp_test_1", content: "Duplicate should be skipped." },
            ],
          }),
        })
      ).json();
      expect(imported.imported).toBe(1);
      expect(imported.skipped).toBe(1);

      // Connector ping (never exposes raw API keys)
      const ping = await (
        await fetch(`${url}/api/connectors/ping`, { method: "POST" })
      ).json();
      expect(ping.local.reachable).toBe(true);
      expect(JSON.stringify(ping)).not.toContain("apiKey");

      // Strategy Lab endpoints (custom pipeline + preset comparison)
      const stratRun = await (
        await fetch(`${url}/api/strategies/run`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "server programming stack",
            scope: { namespace: "demo", userId: "user_1" },
            search: "hybrid",
            ranking: "rrf",
            retrieval: "mmr",
            deduplication: "semantic",
            consolidation: "semantic",
            forgetting: "importance",
            context: "diversity",
            semanticWeight: 0.7,
            lambda: 0.6,
            tokenBudget: 64,
          }),
        })
      ).json();
      expect(stratRun.stages.length).toBeGreaterThanOrEqual(5);
      expect(stratRun.stages[0].strategy).toBe("hybrid-search");

      const stratCmp = await (
        await fetch(`${url}/api/strategies/compare`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        })
      ).json();
      expect(stratCmp.rows.length).toBe(3);
      expect(stratCmp.winnerId).toBeTruthy();

      // Time travel snapshot
      const ttRes = await (
        await fetch(
          `${url}/api/memories/${encodeURIComponent(memId)}/at?timestamp=${encodeURIComponent(new Date().toISOString())}`,
        )
      ).json();
      expect(ttRes.memoryId).toBe(memId);
      expect(ttRes.content).toBeTruthy();

      const runs = await (await fetch(`${url}/api/runs`)).json();
      expect(runs.count).toBeGreaterThanOrEqual(2);

      // Non-mutating Replay Debugger
      const replayRes = await (
        await fetch(`${url}/api/replay`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "server programming stack",
            scope: { namespace: "demo", userId: "user_1" },
            limit: 3,
            tokenBudget: 80,
            expectedTerms: ["typescript"],
            original: { search: "bm25", ranking: "weighted", retrieval: "topk" },
            replay: { search: "hybrid", ranking: "rrf", retrieval: "mmr" },
          }),
        })
      ).json();
      expect(replayRes.mutatedProduction).toBe(false);
      expect(replayRes.rankingChanges.length).toBeGreaterThan(0);

      // Algorithm Benchmark & Auto-Tune Optimizer
      const benchRes = await (
        await fetch(`${url}/api/evals/compare`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pipelines: ["bm25", "vector", "hybrid", "hybrid-mmr"] }),
        })
      ).json();
      expect(benchRes.rows.length).toBe(4);

      const optRes = await (
        await fetch(`${url}/api/optimize`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            objective: { recall: "maximize", latency: "<50ms", contextTokens: "<3000" },
          }),
        })
      ).json();
      expect(optRes.evaluatedCount).toBe(16);
      expect(optRes.recommended.search).toBeTruthy();

      // Strategy Registry
      const registry = await (
        await fetch(`${url}/api/strategies/registry`)
      ).json();
      expect(Array.isArray(registry.search)).toBe(true);
      expect(Array.isArray(registry.retrieval)).toBe(true);
      expect(Array.isArray(registry.ranking)).toBe(true);
      expect(Array.isArray(registry.context)).toBe(true);
      expect(registry.search.length).toBeGreaterThanOrEqual(3);

      // Memory Playground: Remember + Recall (real runtime & traces)
      const countBeforePg = (
        await (await fetch(`${url}/api/memories?namespace=demo&userId=user_1`)).json()
      ).count as number;

      const pgRemember = await (
        await fetch(`${url}/api/playground/remember`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "User prefers PostgreSQL for relational transactional workloads.",
            scope: { namespace: "demo", userId: "user_1" },
            source: "playground-test",
            metadata: { tag: "database" },
          }),
        })
      ).json();
      expect(pgRemember.memories.length).toBeGreaterThanOrEqual(1);
      expect(pgRemember.memories[0].metadata?.tag).toBe("database");
      expect(pgRemember.traceId).toBeTruthy();
      expect(pgRemember.configurationSnapshot?.embedder).toBeTruthy();
      expect(pgRemember.trace.stages?.length).toBe(7);

      const pgRecall = await (
        await fetch(`${url}/api/playground/recall`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: "What database does the user prefer?",
            scope: { namespace: "demo", userId: "user_1" },
            search: "hybrid",
            retrieval: "topk",
            ranking: "rrf",
            context: "relevance",
            limit: 5,
            tokenBudget: 96,
          }),
        })
      ).json();
      expect(pgRecall.traceId).toBeTruthy();
      expect(pgRecall.configurationSnapshot?.searchStrategy).toBe("hybrid-search");
      expect(pgRecall.configurationSnapshot?.rankingStrategy).toBe("reciprocal-rank-fusion");
      expect(pgRecall.configurationSnapshot?.retrievalStrategy).toBe("top-k");
      expect(pgRecall.trace.stages?.length).toBe(7);
      expect(pgRecall.memories.length).toBeGreaterThan(0);
      expect(typeof pgRecall.context.finalContext).toBe("string");

      const countAfterPg = (
        await (await fetch(`${url}/api/memories?namespace=demo&userId=user_1`)).json()
      ).count as number;
      expect(countAfterPg).toBeGreaterThan(countBeforePg);

      // Trace Replay / Time Travel: Recall Replay with config overrides (non-mutating)
      const recallReplay = await (
        await fetch(
          `${url}/api/traces/${encodeURIComponent(pgRecall.traceId)}/replay`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              search: "bm25",
              ranking: "weighted",
              retrieval: "mmr",
              limit: 3,
            }),
          },
        )
      ).json();
      expect(recallReplay.kind).toBe("retrieval");
      expect(recallReplay.replayMode).toBe("current_state");
      expect(recallReplay.parentTraceId).toBe(pgRecall.traceId);
      expect(recallReplay.replayOf).toBe(pgRecall.traceId);
      expect(recallReplay.replayTraceId).toBeTruthy();
      expect(recallReplay.overlap.label).toMatch(/^\d+\/\d+$/);
      expect(Array.isArray(recallReplay.unchanged)).toBe(true);
      expect(Array.isArray(recallReplay.added)).toBe(true);
      expect(Array.isArray(recallReplay.removed)).toBe(true);
      expect(recallReplay.replayConfig.search).toBe("bm25");
      expect(recallReplay.replayConfig.ranking).toBe("weighted");
      expect(recallReplay.replayConfig.retrieval).toBe("mmr");
      expect(recallReplay.replayConfig.topK).toBe(3);

      // Remember Replay (isolated non-mutating store)
      const rememberReplay = await (
        await fetch(
          `${url}/api/traces/${encodeURIComponent(pgRemember.traceId)}/replay`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          },
        )
      ).json();
      expect(rememberReplay.kind).toBe("formation");
      expect(rememberReplay.replayMode).toBe("current_state");
      expect(rememberReplay.parentTraceId).toBe(pgRemember.traceId);
      expect(rememberReplay.replayTraceId).toBeTruthy();

      // Verify neither replay mutated production memories
      const countAfterReplays = (
        await (await fetch(`${url}/api/memories?namespace=demo&userId=user_1`)).json()
      ).count as number;
      expect(countAfterReplays).toBe(countAfterPg);

      // Replay Lineage
      const recallLineage = await (
        await fetch(
          `${url}/api/traces/${encodeURIComponent(pgRecall.traceId)}/lineage`,
        )
      ).json();
      expect(recallLineage.root.id).toBe(pgRecall.traceId);
      expect(recallLineage.replays.length).toBeGreaterThanOrEqual(1);
      expect(
        recallLineage.replays.some(
          (r: { id: string }) => r.id === recallReplay.replayTraceId,
        ),
      ).toBe(true);

      // Requests API exposes Playground & Replay lineage fields without secrets
      const reqsAfterPg = await (await fetch(`${url}/api/requests`)).json();
      const replayPipeline = reqsAfterPg.requests.find(
        (r: { correlationId: string }) =>
          r.correlationId === `replay_${pgRecall.traceId}`,
      );
      expect(replayPipeline).toBeTruthy();
      expect(replayPipeline.stages[0].parentTraceId).toBe(pgRecall.traceId);
      expect(replayPipeline.stages[0].replayMode).toBe("current_state");
      expect(replayPipeline.stages[0].configurationSnapshot?.searchStrategy).toBe("bm25");
      expect(JSON.stringify(reqsAfterPg)).not.toContain("apiKey");

      // Delete & 404
      const del = await fetch(
        `${url}/api/memories/${encodeURIComponent(memId)}`,
        { method: "DELETE" },
      );
      expect(del.status).toBe(200);
      expect((await fetch(`${url}/api/unknown-route`)).status).toBe(404);
      expect(
        (await fetch(`${url}/api/memories/does-not-exist`)).status,
      ).toBe(404);

      // Traces clear
      const clr = await fetch(`${url}/api/traces`, { method: "DELETE" });
      expect(clr.status).toBe(200);
      expect((await (await fetch(`${url}/api/traces`)).json()).count).toBe(0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
