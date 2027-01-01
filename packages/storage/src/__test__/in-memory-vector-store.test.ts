import { describe, expect, it } from "vitest";
import type { Memory, TraceRecord } from "@abhilov/cortex-core";
import { InMemoryStore } from "../in-memory-store";
import { InMemoryTraceStore } from "../in-memory-trace-store";
import { InMemoryVectorStore } from "../in-memory-vector-store";

describe("InMemoryVectorStore", () => {
  it("upserts, queries by cosine similarity with metadata filter, and deletes", async () => {
    const vectors = new InMemoryVectorStore();
    await vectors.upsert("a", [1, 0, 0], { userId: "u1" });
    await vectors.upsert("b", [0.9, 0.1, 0], { userId: "u2" });
    await vectors.upsert("c", [0, 1, 0], { userId: "u1" });

    const hits = await vectors.query([1, 0, 0], 2, { userId: "u1" });
    expect(hits.map((h) => h.id)).toEqual(["a", "c"]);
    expect(hits[0]?.score).toBeCloseTo(1, 5);

    expect(await vectors.delete("a")).toBe(true);
    expect(await vectors.delete("missing")).toBe(false);
  });
});

describe("InMemoryStore V3 filters", () => {
  it("filters by namespace, source, time range, and metadata", async () => {
    const store = new InMemoryStore();
    const base: Memory = {
      id: "m1",
      content: "Tenant alpha note.",
      type: "semantic",
      scope: { namespace: "tenant_a", userId: "u1" },
      importance: 0.7,
      confidence: 0.9,
      provenance: { source: "chat", createdBy: "former" },
      metadata: { env: "prod" },
      createdAt: new Date("2026-06-01T00:00:00Z"),
      updatedAt: new Date("2026-06-01T00:00:00Z"),
    };

    await store.create(base);
    await store.create({
      ...base,
      id: "m2",
      scope: { namespace: "tenant_b", userId: "u1" },
      provenance: { source: "import", createdBy: "former" },
      metadata: { env: "staging" },
      createdAt: new Date("2026-12-01T00:00:00Z"),
    });

    expect((await store.list({ namespace: "tenant_a" })).map((m) => m.id)).toEqual(["m1"]);
    expect((await store.list({ source: "import" })).map((m) => m.id)).toEqual(["m2"]);
    expect((await store.list({ metadata: { env: "prod" } })).map((m) => m.id)).toEqual(["m1"]);
    expect(
      (
        await store.list({
          createdAfter: new Date("2026-09-01T00:00:00Z"),
        })
      ).map((m) => m.id),
    ).toEqual(["m2"]);
  });
});

describe("InMemoryTraceStore sinks and correlation", () => {
  it("notifies sinks, isolates sink errors, and filters by correlationId", async () => {
    const traceStore = new InMemoryTraceStore();
    const seen: string[] = [];

    traceStore.addSink({
      onTrace() {
        throw new Error("boom sink");
      },
    });
    const unsubscribe = traceStore.addSink({
      onTrace(record: TraceRecord) {
        seen.push(record.id);
      },
    });

    await traceStore.record({
      id: "tr_1",
      kind: "retrieval",
      timestamp: new Date(),
      durationMs: 2,
      summary: "Recalled",
      correlationId: "req_123",
      scope: { namespace: "ns_1", userId: "u1" },
      payload: {},
    });
    unsubscribe();

    expect(seen).toEqual(["tr_1"]);
    const filtered = await traceStore.list({
      correlationId: "req_123",
      namespace: "ns_1",
    });
    expect(filtered).toHaveLength(1);
  });
});
