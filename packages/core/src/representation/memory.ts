import type { MemoryType } from "./memory-type";
import type { MemoryScope } from "./memory-scope";
import type { MemoryProvenance } from "./memory-provenance";
import type { MemoryMetadata } from "./memory-metadata";
import type { MemoryHistoryEntry, MemoryStatus } from "./memory-lifecycle";

export interface Memory {
  id: string;
  content: string;
  type: MemoryType;
  scope: MemoryScope;

  importance: number;
  confidence: number;

  embedding?: number[];
  validFrom?: Date;
  validUntil?: Date;
  expiresAt?: Date;
  strength?: number;
  redacted?: boolean;
  lastAccessedAt?: Date;

  status?: MemoryStatus;
  version?: number;
  reinforcementCount?: number;
  lastReinforcedAt?: Date;
  supersedes?: string;
  supersededBy?: string;
  mergedFrom?: string[];
  conflictsWith?: string[];
  history?: MemoryHistoryEntry[];

  provenance: MemoryProvenance;
  metadata?: MemoryMetadata;

  createdAt: Date;
  updatedAt: Date;
}
