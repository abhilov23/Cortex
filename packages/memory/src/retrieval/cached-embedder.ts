import type { EmbeddingProvider } from "@abhilov/cortex-core";

export interface EmbedderCacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
}

export class CachedEmbedder implements EmbeddingProvider {
  readonly name: string;
  readonly dimensions: number;
  private readonly cache = new Map<string, number[]>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly inner: EmbeddingProvider,
    maxEntries = 1024,
  ) {
    this.name = `cached(${inner.name})`;
    this.dimensions = inner.dimensions;
    this.maxEntries = Math.max(16, Math.floor(maxEntries));
  }

  async embed(text: string): Promise<number[]> {
    const key = text.trim().toLowerCase();
    const cached = this.cache.get(key);
    if (cached) {
      this.hits += 1;
      return cached;
    }

    this.misses += 1;
    const vector = await this.inner.embed(text);

    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, vector);
    return vector;
  }

  getStats(): EmbedderCacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      hitRate: total === 0 ? 0 : this.hits / total,
    };
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }
}
