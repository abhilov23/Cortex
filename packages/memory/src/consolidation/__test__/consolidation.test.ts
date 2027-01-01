import { describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../../formation";
import { HybridRetriever, LocalHashEmbedder } from "../../retrieval";
import { MemoryConsolidator } from "../memory-consolidator";

describe("MemoryConsolidator", () => {
  it("merges related non-conflicting memories, supports dryRun, and logs trace", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const embedder = new LocalHashEmbedder();
    const consolidator = new MemoryConsolidator({
      store,
      embedder,
      traceStore,
    });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever: new HybridRetriever({ store, embedder }),
      embedder,
      traceStore,
    });

    const scope = { userId: "user_1" };
    const m1 = await cortex.remember({
      content: "I use TypeScript for backend API development.",
      scope,
    });
    const m2 = await cortex.remember({
      content: "We use TypeScript for backend service development.",
      scope,
    });

    const preview = await consolidator.consolidate(scope, {
      similarityThreshold: 0.65,
      dryRun: true,
    });
    expect(preview.dryRun).toBe(true);
    expect(preview.mergedCount).toBe(1);
    expect((await store.get(m2.memories[0]!.id))?.status).toBe("active");

    const applied = await consolidator.consolidate(scope, {
      similarityThreshold: 0.65,
      dryRun: false,
    });
    expect(applied.mergedCount).toBe(1);
    const canonical = await store.get(m1.memories[0]!.id);
    const absorbed = await store.get(m2.memories[0]!.id);

    expect(canonical?.mergedFrom).toEqual([m2.memories[0]!.id]);
    expect(absorbed?.status).toBe("superseded");
    expect(absorbed?.supersededBy).toBe(m1.memories[0]!.id);
    expect(absorbed?.validUntil).toBeInstanceOf(Date);

    const consolTraces = await traceStore.list({ kind: "consolidation" });
    expect(consolTraces).toHaveLength(1);
  });

  it("refuses to consolidate contradicting memories", async () => {
    const store = new InMemoryStore();
    const embedder = new LocalHashEmbedder();
    const consolidator = new MemoryConsolidator({ store, embedder });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever: new HybridRetriever({ store, embedder }),
      embedder,
    });

    const scope = { userId: "user_1" };
    await cortex.remember({ content: "I prefer npm for monorepos.", scope });
    await cortex.remember({ content: "I prefer pnpm for monorepos.", scope });

    const res = await consolidator.consolidate(scope, {
      similarityThreshold: 0.5,
    });
    expect(res.mergedCount).toBe(0);
    expect(res.skippedConflicts.length).toBeGreaterThanOrEqual(1);
  });
});
