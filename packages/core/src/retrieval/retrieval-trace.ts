export interface RetrievalCandidateTrace {
  memoryId: string;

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
