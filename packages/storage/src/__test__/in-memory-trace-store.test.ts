import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryTraceStore } from "../in-memory-trace-store";
import { InMemoryStore } from "../in-memory-store";
import type { Memory } from "@abhilov/cortex-core";

describe("InMemoryTraceStore", () => {
  let traceStore: InMemoryTraceStore;

  beforeEach(() => {
    traceStore = new InMemoryTraceStore();
  });

  it("records traces newest-first and supports kind, userId, and limit filters", async () => {
    await traceStore.record({
      id: "tr_1",
      kind: "formation",
      timestamp: new Date("2026-12-31T10:00:00Z"),
      durationMs: 1,
      summary: "Formed 1",
      scope: { userId: "user_1" },
      payload: {},
    });

    await traceStore.record({
      id: "tr_2",
      kind: "retrieval",
      timestamp: new Date("2026-12-31T10:01:00Z"),
      durationMs: 2,
      summary: "Recalled 1",
      scope: { userId: "user_2" },
      payload: {},
    });

    await traceStore.record({
      id: "tr_3",
      kind: "formation",
      timestamp: new Date("2026-12-31T10:02:00Z"),
      durationMs: 1,
      summary: "Formed 2",
      scope: { userId: "user_1" },
      payload: {},
    });

    const all = await traceStore.list();
    expect(all.map((e) => e.id)).toEqual(["tr_3", "tr_2", "tr_1"]);

    const formationOnly = await traceStore.list({ kind: "formation" });
    expect(formationOnly.map((e) => e.id)).toEqual(["tr_3", "tr_1"]);

    const user2Only = await traceStore.list({ userId: "user_2" });
    expect(user2Only.map((e) => e.id)).toEqual(["tr_2"]);

    const limited = await traceStore.list({ limit: 2 });
    expect(limited.map((e) => e.id)).toEqual(["tr_3", "tr_2"]);

    await traceStore.clear();
    expect(await traceStore.list()).toHaveLength(0);
  });
});

describe("InMemoryStore status filter", () => {
  it("filters memories by lifecycle status and treats omitted status as active", async () => {
    const store = new InMemoryStore();
    const base: Memory = {
      id: "mem_active",
      content: "Active memory",
      type: "semantic",
      scope: { userId: "user_1" },
      importance: 0.8,
      confidence: 0.9,
      provenance: { source: "test", createdBy: "test" },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await store.create(base);
    await store.create({ ...base, id: "mem_arch", status: "archived" });
    await store.create({ ...base, id: "mem_sup", status: "superseded" });

    expect((await store.list({ status: "active" })).map((m) => m.id)).toEqual([
      "mem_active",
    ]);
    expect((await store.list({ status: "archived" })).map((m) => m.id)).toEqual(
      ["mem_arch"],
    );
    expect(
      (await store.list({ status: "superseded" })).map((m) => m.id),
    ).toEqual(["mem_sup"]);
  });
});
