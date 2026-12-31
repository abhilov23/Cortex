export interface VectorSearchResult {
  id: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface VectorStore {
  upsert(
    id: string,
    vector: number[],
    metadata?: Record<string, unknown>,
  ): Promise<void>;
  query(
    vector: number[],
    topK: number,
    filter?: Record<string, unknown>,
  ): Promise<VectorSearchResult[]>;
  delete(id: string): Promise<boolean>;
}
