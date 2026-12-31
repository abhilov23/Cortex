import { beforeEach, describe, expect, it } from "vitest";

import type { Memory } from "@cortex/core";
import { InMemoryStore } from "@cortex/storage";

import { BasicRetriever } from "../basic-retriever";

describe("BasicRetriever", () => {
  let store: InMemoryStore;
  let retriever: BasicRetriever;

  const createMemory = (overrides: Partial<Memory> = {}): Memory => ({
    id: "mem_1",
    content: "User prefers TypeScript for backend development.",
    type: "semantic",

    scope: {
      userId: "user_1",
    },

    importance: 0.8,
    confidence: 0.95,

    provenance: {
      source: "conversation",
      createdBy: "formation",
    },

    createdAt: new Date(),
    updatedAt: new Date(),

    ...overrides,
  });

  beforeEach(() => {
    store = new InMemoryStore();
    retriever = new BasicRetriever(store);
  });

  it("should retrieve relevant memories", async () => {
    await store.create(
      createMemory({
        id: "typescript",
        content: "User prefers TypeScript for backend development.",
      }),
    );

    await store.create(
      createMemory({
        id: "food",
        content: "User likes vegetarian food.",
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript backend",
      scope: {
        userId: "user_1",
      },
      limit: 1,
    });

    expect(result.memories).toHaveLength(1);
    expect(result.memories[0]?.id).toBe("typescript");
  });

  it("should respect memory scope", async () => {
    await store.create(
      createMemory({
        id: "user_1_memory",
        scope: {
          userId: "user_1",
        },
      }),
    );

    await store.create(
      createMemory({
        id: "user_2_memory",
        scope: {
          userId: "user_2",
        },
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript backend",
      scope: {
        userId: "user_1",
      },
    });

    expect(result.memories).toHaveLength(1);
    expect(result.memories[0]?.id).toBe("user_1_memory");
  });

  it("should respect the retrieval limit", async () => {
    await store.create(
      createMemory({
        id: "mem_1",
      }),
    );

    await store.create(
      createMemory({
        id: "mem_2",
      }),
    );

    await store.create(
      createMemory({
        id: "mem_3",
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript",
      scope: {
        userId: "user_1",
      },
      limit: 2,
    });

    expect(result.memories).toHaveLength(2);
  });

  it("should rank more relevant memories higher", async () => {
    await store.create(
      createMemory({
        id: "high_relevance",
        content: "User uses TypeScript for backend development.",
      }),
    );

    await store.create(
      createMemory({
        id: "low_relevance",
        content: "User enjoys hiking in the mountains.",
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript backend",
      scope: {
        userId: "user_1",
      },
    });

    expect(result.memories[0]?.id).toBe("high_relevance");
  });

  it("should generate a retrieval trace", async () => {
    await store.create(
      createMemory({
        id: "mem_trace",
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript backend",
      scope: {
        userId: "user_1",
      },
    });

    expect(result.trace.query).toBe("TypeScript backend");

    expect(result.trace.candidateCount).toBe(1);
    expect(result.trace.selectedCount).toBe(1);

    expect(result.trace.candidates).toHaveLength(1);

    expect(result.trace.candidates[0]).toMatchObject({
      memoryId: "mem_trace",
      selected: true,
    });

    expect(result.trace.candidates[0]?.relevanceScore).toBeGreaterThan(0);

    expect(result.trace.candidates[0]?.finalScore).toBeGreaterThan(0);
  });

  it("should expose rejected candidates in the trace", async () => {
    await store.create(
      createMemory({
        id: "selected",
        content: "TypeScript backend development.",
      }),
    );

    await store.create(
      createMemory({
        id: "rejected",
        content: "User likes coffee.",
      }),
    );

    const result = await retriever.retrieve({
      query: "TypeScript backend",
      scope: {
        userId: "user_1",
      },
      limit: 1,
    });

    expect(result.trace.candidateCount).toBe(2);
    expect(result.trace.selectedCount).toBe(1);

    const rejected = result.trace.candidates.find(
      (candidate) => candidate.memoryId === "rejected",
    );

    expect(rejected?.selected).toBe(false);
    expect(rejected?.reason).toBe("Excluded by retrieval limit.");
  });
});
