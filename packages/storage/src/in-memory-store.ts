import type { Memory } from "@abhilov/cortex-core";
import type { MemoryQuery } from "./memory-query";
import type { MemoryStore } from "./memory-store";

export class InMemoryStore implements MemoryStore {
  private memories = new Map<string, Memory>();

  async create(memory: Memory): Promise<Memory> {
    if (this.memories.has(memory.id)) {
      throw new Error(`Memory with id "${memory.id}" already exists.`);
    }

    this.memories.set(memory.id, memory);

    return memory;
  }

  async get(id: string): Promise<Memory | null> {
    return this.memories.get(id) ?? null;
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    const existingMemory = this.memories.get(id);

    if (!existingMemory) {
      return null;
    }

    const updatedMemory: Memory = {
      ...existingMemory,
      ...updates,
      id: existingMemory.id,
      createdAt: existingMemory.createdAt,
      updatedAt: new Date(),
    };

    this.memories.set(id, updatedMemory);

    return updatedMemory;
  }

  async delete(id: string): Promise<boolean> {
    return this.memories.delete(id);
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    const memories = Array.from(this.memories.values());

    return memories.filter((memory) => {
      if (
        query.organizationId !== undefined &&
        memory.scope.organizationId !== query.organizationId
      ) {
        return false;
      }

      if (
        query.applicationId !== undefined &&
        memory.scope.applicationId !== query.applicationId
      ) {
        return false;
      }

      if (
        query.namespace !== undefined &&
        memory.scope.namespace !== query.namespace
      ) {
        return false;
      }

      if (query.userId !== undefined && memory.scope.userId !== query.userId) {
        return false;
      }

      if (
        query.agentId !== undefined &&
        memory.scope.agentId !== query.agentId
      ) {
        return false;
      }

      if (
        query.sessionId !== undefined &&
        memory.scope.sessionId !== query.sessionId
      ) {
        return false;
      }

      if (query.type !== undefined && memory.type !== query.type) {
        return false;
      }

      if (
        query.status !== undefined &&
        (memory.status ?? "active") !== query.status
      ) {
        return false;
      }

      if (
        query.source !== undefined &&
        memory.provenance.source !== query.source
      ) {
        return false;
      }

      if (
        query.createdAfter !== undefined &&
        memory.createdAt.getTime() < query.createdAfter.getTime()
      ) {
        return false;
      }

      if (
        query.createdBefore !== undefined &&
        memory.createdAt.getTime() > query.createdBefore.getTime()
      ) {
        return false;
      }

      if (query.metadata !== undefined) {
        for (const [key, value] of Object.entries(query.metadata)) {
          if (memory.metadata?.[key] !== value) {
            return false;
          }
        }
      }

      return true;
    });
  }
}
