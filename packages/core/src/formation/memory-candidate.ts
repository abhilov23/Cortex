import type { MemoryMetadata, MemoryType } from "../representation";

export interface MemoryCandidate {
  content: string;
  type: MemoryType;
  importance: number;
  confidence: number;
  metadata?: MemoryMetadata;
}
