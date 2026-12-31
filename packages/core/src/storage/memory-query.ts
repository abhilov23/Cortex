import type { MemoryType } from "../representation";

export interface MemoryQuery {
  userId?: string;
  agentId?: string;
  sessionId?: string;
  type?: MemoryType;
}
