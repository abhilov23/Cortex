import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryStore } from "../in-memory-store";
import type { Memory } from "@cortex/core/representation";

describe("InMemoryStore", () => {
  let store: InMemoryStore;

  const memory: Memory = {
    id: "mem_1",
    content: "User prefers TypeScript.",
    type: "semantic",

    scope: {
      userId: "user_1",
      agentId: "agent_1",
      sessionId: "session_1",
    },

    importance: 0.8,
    confidence: 0.95,

    provenance: {
      source: "conversation",
      createdBy: "formation",
      interactionId: "interaction_1",
      messageId: "message_1",
    },

    metadata: {
      project: "cortex",
    },

    createdAt: new Date("2026-12-31T10:00:00Z"),
    updatedAt: new Date("2026-12-31T10:00:00Z"),
  };

  beforeEach(() => {
    store = new InMemoryStore();
  });

  describe("create", () => {
    it("should create a memory", async () => {
      const result = await store.create(memory);

      expect(result).toEqual(memory);
    });

    it("should throw when a memory with the same id already exists", async () => {
      await store.create(memory);

      await expect(store.create(memory)).rejects.toThrow(
        'Memory with id "mem_1" already exists.',
      );
    });
  });

  describe("get", () => {
    it("should return an existing memory", async () => {
      await store.create(memory);

      const result = await store.get("mem_1");

      expect(result).toEqual(memory);
    });

    it("should return null when memory does not exist", async () => {
      const result = await store.get("does_not_exist");

      expect(result).toBeNull();
    });
  });

  describe("update", () => {
    it("should update an existing memory", async () => {
      await store.create(memory);

      const result = await store.update("mem_1", {
        content: "User strongly prefers TypeScript.",
        importance: 0.9,
      });

      expect(result?.content).toBe("User strongly prefers TypeScript.");

      expect(result?.importance).toBe(0.9);
    });

    it("should preserve id and createdAt", async () => {
      await store.create(memory);

      const result = await store.update("mem_1", {
        id: "evil_id",
        createdAt: new Date("2000-01-01"),
      });

      expect(result?.id).toBe("mem_1");
      expect(result?.createdAt).toEqual(memory.createdAt);
    });

    it("should return null when memory does not exist", async () => {
      const result = await store.update("does_not_exist", {
        importance: 1,
      });

      expect(result).toBeNull();
    });
  });

  describe("delete", () => {
    it("should delete an existing memory", async () => {
      await store.create(memory);

      const deleted = await store.delete("mem_1");

      expect(deleted).toBe(true);
      expect(await store.get("mem_1")).toBeNull();
    });

    it("should return false when memory does not exist", async () => {
      const deleted = await store.delete("does_not_exist");

      expect(deleted).toBe(false);
    });
  });

  describe("list", () => {
    it("should return all memories when query is empty", async () => {
      await store.create(memory);

      const results = await store.list({});

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual(memory);
    });

    it("should filter memories by userId", async () => {
      await store.create(memory);

      const results = await store.list({
        userId: "user_1",
      });

      expect(results).toHaveLength(1);
      expect(results[0]?.id).toBe("mem_1");
    });

    it("should return no memories when scope does not match", async () => {
      await store.create(memory);

      const results = await store.list({
        userId: "user_999",
      });

      expect(results).toHaveLength(0);
    });

    it("should filter memories by type", async () => {
      await store.create(memory);

      const results = await store.list({
        type: "semantic",
      });

      expect(results).toHaveLength(1);
    });
  });
});
