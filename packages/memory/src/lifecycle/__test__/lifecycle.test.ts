import { beforeEach, describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../../formation";
import { BasicRetriever } from "../../retrieval";
import { MemoryLifecycle } from "../memory-lifecycle";

describe("MemoryLifecycle and Cortex observability", () => {
  let store: InMemoryStore;
  let traceStore: InMemoryTraceStore;
  let lifecycle: MemoryLifecycle;
  let cortex: Cortex;
  let seq: number;

  beforeEach(() => {
    seq = 0;
    store = new InMemoryStore();
    traceStore = new InMemoryTraceStore();
    lifecycle = new MemoryLifecycle({
      store,
      traceStore,
      now: () => new Date("2026-12-31T12:00:00Z"),
    });
    cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever: new BasicRetriever(store),
      traceStore,
      idGenerator: () => `mem_${++seq}`,
      now: () => new Date("2026-12-31T12:00:00Z"),
    });
  });

  it("initializes lifecycle metadata and reinforces duplicate observations", async () => {
    const scope = { userId: "user_1" };
    const first = await cortex.remember({
      content: "I prefer pnpm for monorepos.",
      scope,
    });

    const created = first.memories[0]!;
    expect(created.status).toBe("active");
    expect(created.version).toBe(1);
    expect(created.reinforcementCount).toBe(0);
    expect(created.history).toHaveLength(1);
    expect(created.history?.[0]?.event).toBe("created");

    const second = await cortex.remember({
      content: "i prefer pnpm for monorepos",
      scope,
    });

    expect(second.memories).toHaveLength(0);
    expect(second.trace.candidates[0]?.lifecycleEvent).toBe("reinforced");

    const updated = await store.get(created.id);
    expect(updated?.version).toBe(2);
    expect(updated?.reinforcementCount).toBe(1);
    expect(updated?.history?.map((h) => h.event)).toEqual([
      "created",
      "reinforced",
    ]);
  });

  it("detects conflicts between opposing claims and records history on both", async () => {
    const scope = { userId: "user_1" };
    const first = await cortex.remember({
      content: "I prefer npm.",
      scope,
    });
    const second = await cortex.remember({
      content: "I prefer pnpm.",
      scope,
    });

    expect(second.trace.candidates[0]?.lifecycleEvent).toBe("conflicted");
    expect(second.trace.candidates[0]?.conflictWithMemoryIds).toEqual([
      first.memories[0]!.id,
    ]);

    const m1 = await store.get(first.memories[0]!.id);
    const m2 = await store.get(second.memories[0]!.id);

    expect(m1?.conflictsWith).toEqual([second.memories[0]!.id]);
    expect(m2?.conflictsWith).toEqual([first.memories[0]!.id]);
    expect(m1?.history?.some((h) => h.event === "conflicted")).toBe(true);
    expect(m2?.history?.some((h) => h.event === "conflicted")).toBe(true);
  });

  it("supersedes outdated memory, clears conflict links, and excludes it from recall selection", async () => {
    const scope = { userId: "user_1" };
    const oldMem = await cortex.remember({ content: "I prefer npm.", scope });
    const newMem = await cortex.remember({ content: "I prefer pnpm.", scope });

    const oldId = oldMem.memories[0]!.id;
    const newId = newMem.memories[0]!.id;

    const result = await lifecycle.supersede(
      oldId,
      newId,
      "User switched package manager.",
    );

    expect(result?.superseded.status).toBe("superseded");
    expect(result?.superseded.supersededBy).toBe(newId);
    expect(result?.superseded.conflictsWith).toBeUndefined();
    expect(result?.replacement.supersedes).toBe(oldId);
    expect(result?.replacement.conflictsWith).toBeUndefined();

    const recalled = await cortex.recall({
      query: "What package manager do I prefer?",
      scope,
      limit: 5,
    });

    expect(recalled.memories.map((m) => m.id)).toEqual([newId]);
    const oldTrace = recalled.trace.candidates.find(
      (c) => c.memoryId === oldId,
    );
    expect(oldTrace?.selected).toBe(false);
    expect(oldTrace?.status).toBe("superseded");
    expect(oldTrace?.reason).toBe("Excluded: memory status is superseded.");
  });

  it("updates and archives memories while recording lifecycle traces", async () => {
    const scope = { userId: "user_1" };
    const created = await cortex.remember({
      content: "I use TypeScript for backend APIs.",
      scope,
    });
    const id = created.memories[0]!.id;

    const updated = await lifecycle.update(
      id,
      "I use TypeScript and Node for backend APIs.",
      "Added runtime detail.",
    );
    expect(updated?.version).toBe(2);
    expect(updated?.history?.at(-1)).toMatchObject({
      event: "updated",
      previousContent: "I use TypeScript for backend APIs.",
      nextContent: "I use TypeScript and Node for backend APIs.",
    });

    const archived = await lifecycle.archive(id, "No longer relevant.");
    expect(archived?.status).toBe("archived");
    expect(archived?.version).toBe(3);

    const recalled = await cortex.recall({
      query: "TypeScript backend",
      scope,
    });
    expect(recalled.memories).toHaveLength(0);
    expect(recalled.trace.candidates[0]?.reason).toBe(
      "Excluded: memory status is archived.",
    );

    const traces = await traceStore.list();
    expect(traces.some((t) => t.kind === "formation")).toBe(true);
    expect(traces.some((t) => t.kind === "storage")).toBe(true);
    expect(traces.some((t) => t.kind === "lifecycle")).toBe(true);
    expect(traces.some((t) => t.kind === "retrieval")).toBe(true);
  });
});
