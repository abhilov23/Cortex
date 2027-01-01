import type { VectorSearchResult, VectorStore } from "@abhilov/cortex-core";

interface StoredVector {
  vector: number[];
  metadata?: Record<string, unknown>;
}

function cosine(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

export class InMemoryVectorStore implements VectorStore {
  private vectors = new Map<string, StoredVector>();

  async upsert(
    id: string,
    vector: number[],
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    this.vectors.set(id, { vector: [...vector], metadata });
  }

  async query(
    vector: number[],
    topK: number,
    filter?: Record<string, unknown>,
  ): Promise<VectorSearchResult[]> {
    const results: VectorSearchResult[] = [];

    for (const [id, entry] of this.vectors.entries()) {
      if (filter) {
        let match = true;
        for (const [key, value] of Object.entries(filter)) {
          if (entry.metadata?.[key] !== value) {
            match = false;
            break;
          }
        }
        if (!match) continue;
      }

      results.push({
        id,
        score: cosine(vector, entry.vector),
        metadata: entry.metadata,
      });
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, Math.max(0, topK));
  }

  async delete(id: string): Promise<boolean> {
    return this.vectors.delete(id);
  }
}
