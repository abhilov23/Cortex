import { describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../../formation";
import { MemoryLifecycle } from "../../lifecycle";
import { BasicRetriever } from "../../retrieval";
import { BasicContextBuilder, estimateTokens } from "../basic-context-builder";

describe("BasicContextBuilder", () => {
  it("distinguishes available, retrieved, selected, and injected memories with reasons", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const retriever = new BasicRetriever(store);
    const lifecycle = new MemoryLifecycle({ store, traceStore });
    const builder = new BasicContextBuilder({ store, retriever, traceStore });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever,
      traceStore,
    });

    const scope = { userId: "user_1" };
    const m1 = await cortex.remember({
      content: "I primarily use TypeScript for backend development.",
      scope,
    });
    const m2 = await cortex.remember({
      content:
        "Always run automated unit tests and typechecks before deploying production services.",
      scope,
    });
    const m3 = await cortex.remember({
      content: "I prefer npm.",
      scope,
    });
    await lifecycle.archive(m3.memories[0]!.id, "Old preference.");

    const firstTokens = estimateTokens(m1.memories[0]!.content);
    const result = await builder.build({
      query: "TypeScript backend development",
      scope,
      tokenBudget: firstTokens + 2,
      maxMemories: 5,
      format: "bullets",
    });

    expect(result.trace.availableCount).toBe(3);
    expect(result.trace.retrievedCount).toBe(3);
    expect(result.trace.selectedCount).toBe(2);
    expect(result.trace.injectedCount).toBe(1);
    expect(result.trace.excludedCount).toBe(2);
    expect(result.trace.tokensUsed).toBeLessThanOrEqual(firstTokens + 2);
    expect(result.text).toBe(`- ${m1.memories[0]!.content}`);

    const overflow = result.trace.items.find(
      (item) => item.memoryId === m2.memories[0]!.id,
    );
    expect(overflow?.selected).toBe(true);
    expect(overflow?.injected).toBe(false);
    expect(overflow?.reason).toMatch(/token budget/i);

    const archived = result.trace.items.find(
      (item) => item.memoryId === m3.memories[0]!.id,
    );
    expect(archived?.selected).toBe(false);
    expect(archived?.injected).toBe(false);
    expect(archived?.reason).toMatch(/archived/i);

    const ctxTraces = await traceStore.list({ kind: "context" });
    expect(ctxTraces).toHaveLength(1);
  });

  it("excludes selected memories below minScore", async () => {
    const store = new InMemoryStore();
    const retriever = new BasicRetriever(store);
    const builder = new BasicContextBuilder({ store, retriever });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever,
    });

    const scope = { userId: "user_1" };
    await cortex.remember({
      content: "I enjoy drinking espresso every afternoon.",
      scope,
    });

    const result = await builder.build({
      query: "Kubernetes deployment topology",
      scope,
      tokenBudget: 200,
      minScore: 0.7,
    });

    expect(result.trace.injectedCount).toBe(0);
    expect(result.text).toBe("");
    expect(result.trace.items[0]?.reason).toMatch(/below minScore/i);
  });
});
