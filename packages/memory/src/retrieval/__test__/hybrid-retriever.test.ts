import { describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../../formation";
import { HybridRetriever } from "../hybrid-retriever";
import { cosineSimilarity, LocalHashEmbedder } from "../local-embedder";

describe("LocalHashEmbedder and HybridRetriever", () => {
  it("produces deterministic normalized embeddings with higher similarity for related phrases", async () => {
    const embedder = new LocalHashEmbedder(128);
    const a = await embedder.embed("TypeScript for backend development");
    const b = await embedder.embed("server programming stack");
    const c = await embedder.embed("morning espresso coffee drink");

    expect(a).toHaveLength(128);
    expect(cosineSimilarity(a, b)).toBeGreaterThan(cosineSimilarity(a, c));
  });

  it("retrieves paraphrased memories using hybrid semantic scoring", async () => {
    const store = new InMemoryStore();
    const embedder = new LocalHashEmbedder();
    const retriever = new HybridRetriever({ store, embedder });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever,
      embedder,
    });

    const scope = { userId: "user_1" };
    const ts = await cortex.remember({
      content: "I use TypeScript for backend development.",
      scope,
    });
    await cortex.remember({
      content: "I enjoy drinking espresso every morning.",
      scope,
    });

    expect(ts.memories[0]?.embedding).toHaveLength(128);

    const recalled = await cortex.recall({
      query: "server programming stack",
      scope,
      limit: 1,
    });

    expect(recalled.memories[0]?.id).toBe(ts.memories[0]!.id);
    expect(recalled.trace.strategy).toBe("hybrid");
    expect(recalled.trace.candidates[0]?.semanticScore).toBeGreaterThan(0);
    expect(recalled.trace.stageSummary).toMatchObject({
      total: 2,
      active: 2,
      selected: 1,
    });
  });

  it("exposes pre-rerank and post-rerank ranks and penalizes unresolved conflicts", async () => {
    const store = new InMemoryStore();
    const retriever = new HybridRetriever({ store, enableReranking: true });
    const now = new Date();
    const scope = { userId: "user_1" };

    await store.create({
      id: "clean",
      content: "We prefer Postgres for transactional storage.",
      type: "semantic",
      scope,
      importance: 0.8,
      confidence: 0.92,
      status: "active",
      strength: 1,
      provenance: { source: "test", createdBy: "test" },
      createdAt: now,
      updatedAt: now,
    });

    await store.create({
      id: "conflicted",
      content: "We prefer Postgres for transactional storage.",
      type: "semantic",
      scope,
      importance: 0.8,
      confidence: 0.92,
      status: "active",
      conflictsWith: ["other"],
      strength: 1,
      provenance: { source: "test", createdBy: "test" },
      createdAt: now,
      updatedAt: now,
    });

    const result = await retriever.retrieve({
      query: "Postgres transactional storage",
      scope,
      limit: 2,
    });

    expect(result.memories[0]?.id).toBe("clean");
    const conf = result.trace.candidates.find((c) => c.memoryId === "conflicted");
    expect(conf?.rerankAdjustment).toBeLessThan(0);
    expect(conf?.rerankReasons?.some((r) => /conflict/i.test(r))).toBe(true);
    expect(conf?.preRerankRank).toBeDefined();
    expect(conf?.rank).toBe(2);
  });

  it("supports temporal point-in-time queries with asOf", async () => {
    const store = new InMemoryStore();
    const retriever = new HybridRetriever({ store });
    const scope = { userId: "user_1" };
    const jan = new Date("2026-01-01T00:00:00Z");
    const jun = new Date("2026-06-01T00:00:00Z");

    await store.create({
      id: "m_old",
      content: "We deploy using Heroku.",
      type: "semantic",
      scope,
      importance: 0.8,
      confidence: 0.9,
      status: "superseded",
      validFrom: jan,
      validUntil: jun,
      provenance: { source: "test", createdBy: "test" },
      createdAt: jan,
      updatedAt: jun,
    });

    await store.create({
      id: "m_new",
      content: "We deploy using Fly.",
      type: "semantic",
      scope,
      importance: 0.8,
      confidence: 0.9,
      status: "active",
      validFrom: jun,
      provenance: { source: "test", createdBy: "test" },
      createdAt: jun,
      updatedAt: jun,
    });

    const march = await retriever.retrieve({
      query: "deploy platform",
      scope,
      asOf: new Date("2026-03-01T00:00:00Z"),
    });
    expect(march.memories.map((m) => m.id)).toEqual(["m_old"]);

    const july = await retriever.retrieve({
      query: "deploy platform",
      scope,
      asOf: new Date("2026-07-01T00:00:00Z"),
    });
    expect(july.memories.map((m) => m.id)).toEqual(["m_new"]);
  });
});
