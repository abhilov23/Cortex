import { beforeEach, describe, expect, it } from "vitest";
import { Cortex, type MemoryFormer } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../formation";
import { BasicRetriever } from "../retrieval";

describe("Cortex runtime", () => {
  let store: InMemoryStore;
  let former: BasicMemoryFormer;
  let retriever: BasicRetriever;
  let cortex: Cortex;
  let counter: number;

  beforeEach(() => {
    counter = 0;
    store = new InMemoryStore();
    former = new BasicMemoryFormer();
    retriever = new BasicRetriever(store);
    cortex = new Cortex({
      store,
      former,
      retriever,
      idGenerator: () => `mem_${++counter}`,
      now: () => new Date("2026-12-31T12:00:00Z"),
    });
  });

  it("remembers formed memories, records provenance, and returns formation trace", async () => {
    const result = await cortex.remember({
      content: "I primarily use TypeScript for backend development.",
      scope: { userId: "user_1" },
      source: "chat",
      interactionId: "int_1",
      messageId: "msg_1",
      metadata: { origin: "test" },
    });

    expect(result.memories).toHaveLength(1);
    const created = result.memories[0]!;

    expect(created).toMatchObject({
      id: "mem_1",
      content: "I primarily use TypeScript for backend development.",
      type: "semantic",
      scope: { userId: "user_1" },
      provenance: {
        source: "chat",
        createdBy: "basic-memory-former",
        interactionId: "int_1",
        messageId: "msg_1",
      },
      metadata: {
        origin: "test",
        extractor: "basic-memory-former",
      },
    });

    expect(await store.get("mem_1")).toEqual(created);

    expect(result.trace).toMatchObject({
      input: "I primarily use TypeScript for backend development.",
      candidateCount: 1,
      acceptedCount: 1,
      skippedCount: 0,
    });
    expect(result.trace.candidates[0]).toMatchObject({
      decision: "store",
      memoryId: "mem_1",
      type: "semantic",
    });
    expect(result.trace.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("skips duplicate memories within the same scope across calls", async () => {
    const first = await cortex.remember({
      content: "I primarily use TypeScript for backend development.",
      scope: { userId: "user_1" },
    });

    const duplicate = await cortex.remember({
      content: "i primarily use typescript for backend development",
      scope: { userId: "user_1" },
    });

    expect(first.memories).toHaveLength(1);
    expect(duplicate.memories).toHaveLength(0);
    expect(duplicate.trace.acceptedCount).toBe(0);
    expect(duplicate.trace.skippedCount).toBe(1);
    expect(duplicate.trace.candidates[0]).toMatchObject({
      decision: "skip",
      duplicateOfMemoryId: "mem_1",
    });
    expect(duplicate.trace.candidates[0]?.reason).toMatch(/duplicate/i);
  });

  it("skips duplicate candidates within a single remember call", async () => {
    const result = await cortex.remember({
      content:
        "I prefer pnpm for monorepos. I prefer pnpm for monorepos.",
      scope: { userId: "user_1" },
    });

    expect(result.memories).toHaveLength(1);
    expect(result.trace.candidateCount).toBe(2);
    expect(result.trace.acceptedCount).toBe(1);
    expect(result.trace.skippedCount).toBe(1);
    expect(result.trace.candidates[1]).toMatchObject({
      decision: "skip",
      duplicateOfMemoryId: "mem_1",
    });
  });

  it("isolates duplicate checks and recall results by scope", async () => {
    await cortex.remember({
      content: "I prefer Rust for systems programming.",
      scope: { userId: "user_1" },
    });

    const user2Remember = await cortex.remember({
      content: "I prefer Rust for systems programming.",
      scope: { userId: "user_2" },
    });

    expect(user2Remember.memories).toHaveLength(1);
    expect(user2Remember.memories[0]?.id).toBe("mem_2");

    const user1Agent1 = await cortex.remember({
      content: "I prefer Rust for systems programming.",
      scope: { userId: "user_1", agentId: "agent_1" },
    });

    expect(user1Agent1.memories).toHaveLength(1);
    expect(user1Agent1.memories[0]?.id).toBe("mem_3");

    const user2Recall = await cortex.recall({
      query: "Rust systems",
      scope: { userId: "user_2" },
      limit: 5,
    });

    expect(user2Recall.memories).toHaveLength(1);
    expect(user2Recall.memories[0]?.id).toBe("mem_2");
  });

  it("recalls ranked memories with structured retrieval trace", async () => {
    await cortex.remember({
      content: "I primarily use TypeScript for backend development.",
      scope: { userId: "user_1" },
    });

    await cortex.remember({
      content: "I prefer dark roast coffee every morning.",
      scope: { userId: "user_1" },
    });

    const result = await cortex.recall({
      query: "What language does the user use for backend development?",
      scope: { userId: "user_1" },
      limit: 1,
    });

    expect(result.memories).toHaveLength(1);
    expect(result.memories[0]?.content).toContain("TypeScript");

    expect(result.trace.query).toBe(
      "What language does the user use for backend development?",
    );
    expect(result.trace.candidateCount).toBe(2);
    expect(result.trace.selectedCount).toBe(1);
    expect(result.trace.candidates[0]).toMatchObject({
      memoryId: "mem_1",
      content: "I primarily use TypeScript for backend development.",
      rank: 1,
      selected: true,
      reason: "Selected within retrieval limit.",
    });
    expect(result.trace.candidates[1]).toMatchObject({
      memoryId: "mem_2",
      rank: 2,
      selected: false,
      reason: "Excluded by retrieval limit.",
    });
  });

  it("forgets memories from storage so they are no longer recalled", async () => {
    const created = await cortex.remember({
      content: "I prefer TypeScript for backend services.",
      scope: { userId: "user_1" },
    });

    const memoryId = created.memories[0]!.id;

    expect(await cortex.forget(memoryId)).toBe(true);
    expect(await cortex.forget(memoryId)).toBe(false);

    const recalled = await cortex.recall({
      query: "TypeScript backend",
      scope: { userId: "user_1" },
    });

    expect(recalled.memories).toHaveLength(0);
    expect(recalled.trace.candidateCount).toBe(0);
  });

  it("supports replacing the formation implementation with a custom MemoryFormer", async () => {
    const customFormer: MemoryFormer = {
      name: "custom-llm-former",
      async form(input) {
        return {
          candidates: [
            {
              content: `Normalized fact: ${input.content}`,
              type: "entity",
              importance: 0.9,
              confidence: 0.99,
            },
          ],
          trace: {
            input: input.content,
            candidateCount: 1,
            acceptedCount: 1,
            skippedCount: 0,
            candidates: [
              {
                content: `Normalized fact: ${input.content}`,
                type: "entity",
                importance: 0.9,
                confidence: 0.99,
                decision: "store",
                reason: "Extracted by custom former.",
              },
            ],
            durationMs: 1,
          },
        };
      },
    };

    const customCortex = new Cortex({
      store,
      former: customFormer,
      retriever,
      idGenerator: () => `custom_${++counter}`,
    });

    const result = await customCortex.remember({
      content: "Cortex is open source",
      scope: { userId: "user_1" },
    });

    expect(result.memories[0]).toMatchObject({
      id: "custom_1",
      content: "Normalized fact: Cortex is open source",
      type: "entity",
      provenance: {
        createdBy: "custom-llm-former",
      },
    });
    expect(result.trace.candidates[0]?.reason).toBe(
      "Extracted by custom former.",
    );
  });
});
