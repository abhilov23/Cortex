import {
  CortexConfigError,
  CortexProviderError,
  withRetry,
  withTimeout,
  type Memory,
  type MemoryQuery,
  type MemoryScope,
  type MemoryStore,
  type RetrievalCandidateTrace,
  type RetrievalQuery,
  type RetrievalResult,
  type Retriever,
} from "@abhilov/cortex-core";
import type { ContextEngineItem, ContextSourceAdapter } from "@abhilov/cortex-memory";

export interface SupermemoryConfig {
  apiKey: string;
  baseUrl?: string;
  defaultNamespace?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

interface SupermemoryRecord {
  id?: string;
  memoryId?: string;
  content?: string;
  memory?: string;
  chunk?: string;
  score?: number;
  similarity?: number;
  createdAt?: string;
  updatedAt?: string;
  metadata?: Record<string, unknown>;
}

function resolveNamespace(scope: MemoryScope, fallback: string): string {
  return (
    scope.namespace?.trim() ||
    scope.userId?.trim() ||
    scope.agentId?.trim() ||
    fallback
  );
}

function normalizeText(rec: SupermemoryRecord): string {
  return (rec.content ?? rec.memory ?? rec.chunk ?? "").trim();
}

function normalizeScore(rec: SupermemoryRecord): number {
  const raw =
    typeof rec.score === "number"
      ? rec.score
      : typeof rec.similarity === "number"
        ? rec.similarity
        : 0;
  return Math.max(0, Math.min(1, raw));
}

function toCortexMemory(rec: SupermemoryRecord, scope: MemoryScope): Memory {
  const now = new Date();
  const createdAt = rec.createdAt ? new Date(rec.createdAt) : now;
  const updatedAt = rec.updatedAt ? new Date(rec.updatedAt) : createdAt;
  return {
    id: rec.id ?? rec.memoryId ?? `sm_${Math.random().toString(36).slice(2, 10)}`,
    content: normalizeText(rec),
    type: "semantic",
    scope: { ...scope },
    importance: 0.7,
    confidence: normalizeScore(rec) || 0.7,
    status: "active",
    version: 1,
    provenance: {
      source: "supermemory",
      createdBy: "adapter-supermemory",
    },
    ...(rec.metadata ? { metadata: rec.metadata } : {}),
    createdAt: Number.isNaN(createdAt.getTime()) ? now : createdAt,
    updatedAt: Number.isNaN(updatedAt.getTime()) ? now : updatedAt,
  };
}

export class SupermemoryClient {
  readonly baseUrl: string;
  readonly defaultNamespace: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SupermemoryConfig) {
    if (!config.apiKey?.trim()) {
      throw new CortexConfigError("Supermemory adapter requires a non-empty apiKey.");
    }
    this.apiKey = config.apiKey.trim();
    this.baseUrl = (config.baseUrl ?? "https://api.supermemory.ai").replace(/\/+$/, "");
    this.defaultNamespace = config.defaultNamespace?.trim() || "default";
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.maxRetries = config.maxRetries ?? 1;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    return withRetry(
      async () => {
        const res = await withTimeout(
          this.fetchImpl(url, {
            method,
            headers: {
              authorization: `Bearer ${this.apiKey}`,
              "content-type": "application/json",
            },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
          }),
          this.timeoutMs,
          `supermemory ${method} ${path}`,
        );
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new CortexProviderError(
            "supermemory",
            `HTTP ${res.status} on ${method} ${path}${text ? `: ${text.slice(0, 200)}` : ""}`,
          );
        }
        return (await res.json()) as T;
      },
      {
        maxRetries: this.maxRetries,
        shouldRetry: (err) =>
          err instanceof Error && !/HTTP 4\d\d/.test(err.message),
      },
    );
  }

  namespaceFor(scope: MemoryScope): string {
    return resolveNamespace(scope, this.defaultNamespace);
  }
}

export class SupermemoryStore implements MemoryStore {
  constructor(private readonly client: SupermemoryClient) {}

  async create(memory: Memory): Promise<Memory> {
    const ns = this.client.namespaceFor(memory.scope);
    const res = await this.client.request<{ id?: string; documentId?: string }>(
      "POST",
      `/ns/${encodeURIComponent(ns)}/document`,
      {
        content: memory.content,
        customId: memory.id,
        metadata: {
          ...memory.metadata,
          cortexType: memory.type,
          cortexScope: memory.scope,
        },
      },
    );
    return {
      ...memory,
      id: res.id ?? res.documentId ?? memory.id,
    };
  }

  async get(id: string): Promise<Memory | null> {
    const listed = await this.list({});
    return listed.find((m) => m.id === id) ?? null;
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    const existing = await this.get(id);
    if (!existing) return null;
    const merged: Memory = { ...existing, ...updates, updatedAt: new Date() };
    await this.delete(id);
    return this.create(merged);
  }

  async delete(id: string, scope: MemoryScope = {}): Promise<boolean> {
    const ns = this.client.namespaceFor(scope);
    await this.client.request("DELETE", `/ns/${encodeURIComponent(ns)}/memories`, {
      ids: [id],
    });
    return true;
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    const ns = this.client.namespaceFor(query);
    const res = await this.client.request<{
      memories?: SupermemoryRecord[];
      results?: SupermemoryRecord[];
      data?: SupermemoryRecord[];
    }>("POST", `/ns/${encodeURIComponent(ns)}/list/memories`, {
      limit: 100,
    });
    const rows = res.memories ?? res.results ?? res.data ?? [];
    return rows.map((row) =>
      toCortexMemory(row, {
        namespace: query.namespace ?? ns,
        userId: query.userId,
        agentId: query.agentId,
        sessionId: query.sessionId,
      }),
    );
  }
}

export class SupermemoryRetriever implements Retriever {
  constructor(
    private readonly client: SupermemoryClient,
    private readonly searchMode: "memories" | "chunks" | "hybrid" = "hybrid",
  ) {}

  async retrieve(query: RetrievalQuery): Promise<RetrievalResult> {
    const startedAt = performance.now();
    const ns = this.client.namespaceFor(query.scope);
    const limit = query.limit ?? 5;

    const res = await this.client.request<{
      results?: SupermemoryRecord[];
      memories?: SupermemoryRecord[];
    }>("POST", `/ns/${encodeURIComponent(ns)}/search`, {
      query: query.query,
      searchMode: this.searchMode,
      limit,
    });

    const rows = (res.results ?? res.memories ?? [])
      .filter((r) => normalizeText(r).length > 0)
      .sort((a, b) => normalizeScore(b) - normalizeScore(a));

    const memories: Memory[] = [];
    const candidates: RetrievalCandidateTrace[] = rows.map((row, idx) => {
      const mem = toCortexMemory(row, query.scope);
      const score = normalizeScore(row);
      const selected = idx < limit;
      if (selected) memories.push(mem);

      return {
        memoryId: mem.id,
        content: mem.content,
        memoryType: mem.type,
        status: "active",
        rank: idx + 1,
        semanticScore: score,
        relevanceScore: 0,
        importanceScore: 0,
        recencyScore: 0,
        finalScore: score,
        selected,
        rerankReasons: [
          "Scored externally by Supermemory v5 API (sub-signals not exposed).",
        ],
        reason: selected
          ? `Selected by Supermemory (${this.searchMode}) within limit ${limit}.`
          : `Ranked #${idx + 1} outside retrieval limit ${limit}.`,
      };
    });

    return {
      memories,
      trace: {
        query: query.query,
        strategy: "semantic",
        reranked: false,
        candidateCount: candidates.length,
        selectedCount: memories.length,
        candidates,
        durationMs: performance.now() - startedAt,
      },
    };
  }
}

export class SupermemoryContextSource implements ContextSourceAdapter {
  readonly id = "supermemory";
  readonly kind = "rag" as const;
  readonly label = "Supermemory Knowledge";

  constructor(
    private readonly client: SupermemoryClient,
    private readonly limit = 4,
  ) {}

  async fetch(query: string, scope: MemoryScope): Promise<ContextEngineItem[]> {
    const ns = this.client.namespaceFor(scope);
    const res = await this.client.request<{ results?: SupermemoryRecord[] }>(
      "POST",
      `/ns/${encodeURIComponent(ns)}/search`,
      { query, searchMode: "chunks", limit: this.limit },
    );
    return (res.results ?? [])
      .filter((r) => normalizeText(r).length > 0)
      .slice(0, this.limit)
      .map((row, i) => ({
        id: row.id ?? `sm_chunk_${i}`,
        sourceKind: "rag" as const,
        label: "Supermemory Chunk",
        content: normalizeText(row),
        priority: 65,
        score: normalizeScore(row),
      }));
  }
}
