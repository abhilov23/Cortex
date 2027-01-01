import type { MemoryStatus, MemoryType } from "../representation";

export interface MemoryQuery {
  organizationId?: string;
  applicationId?: string;
  namespace?: string;
  userId?: string;
  agentId?: string;
  sessionId?: string;
  type?: MemoryType;
  status?: MemoryStatus;
  source?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  metadata?: Record<string, unknown>;
}
