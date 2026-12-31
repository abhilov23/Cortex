import type { MemoryType } from "../representation";

export interface RetrievalCandidateTrace {
  memoryId: string;
  content?: string;
  memoryType?: MemoryType;
  rank?: number;

  relevanceScore: number;
  importanceScore: number;
  recencyScore: number;

  finalScore: number;

  selected: boolean;
  reason?: string;
}

export interface RetrievalTrace {
  query: string;

  candidateCount: number;
  selectedCount: number;

  candidates: RetrievalCandidateTrace[];

  durationMs: number;
}
