import type { MemoryType } from "@cortex/core/representation";

export interface MemoryQuery {
  userId?: string;
  agentId?: string;
  sessionId?: string;
  type?: MemoryType;
}
