import type { Memory } from "@cortex/core/representation";
import type { MemoryQuery } from "./memory-query";

export interface MemoryStore {
  create(memory: Memory): Promise<Memory>;
  get(id: string): Promise<Memory | null>;
  update(id: string, updates: Partial<Memory>): Promise<Memory | null>;
  delete(id: string): Promise<boolean>;
  list(query: MemoryQuery): Promise<Memory[]>;
}
