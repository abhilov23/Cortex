import type { Memory } from "../representation";

export interface RerankCandidate {
  memory: Memory;
  score: number;
}

export interface RerankResult {
  memoryId: string;
  adjustment: number;
  reasons: string[];
}

export interface Reranker {
  readonly name: string;
  rerank(query: string, candidates: RerankCandidate[]): Promise<RerankResult[]>;
}
