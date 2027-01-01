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

export interface Mem0Config {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

interface Mem0Record {
  id?: string;
  memory?: string;
  text?: string;
  score?: number;
  user_id?: string;
  agent_id?: string;
  run_id?: string;
  created_at?: string;
  updated_at?: string;
  metadata?: Record<string, unknown>;
}

function normalizeScore(rec: Mem0Record): number {
  const raw = typeof rec.score === "number" ? rec.score : 0;
  return Math.max(0, Math.min(1, raw));
}

function toCortexMemory(rec: Mem0Record, fallbackScope: MemoryScope): Memory {
  const now = new Date();
  const createdAt = rec.created_at ? new Date(rec.created_at) : now;
  const updatedAt = rec.updated_at ? new Date(rec.updated_at) : createdAt;
  return {
    id: rec.id ?? `m0_${Math.random().toString(36).slice(2, 10)}`,
    content: (rec.memory ?? rec.text ?? "").trim(),
    type: "semantic",
    scope: {
      namespace: fallbackScope.namespace,
      userId: rec.user_id ?? fallbackScope.userId,
      agentId: rec.agent_id ?? fallbackScope.agentId,
      sessionId: rec.run_id ?? fallbackScope.sessionId,
    },
    importance: 0.7,
    confidence: normalizeScore(rec) || 0.7,
    status: "active",
    version: 1,
    provenance: {
      source: "mem0",
      createdBy: "adapter-mem0",
    },
    ...(rec.metadata ? { metadata: rec.metadata } : {}),
    createdAt: Number.isNaN(createdAt.getTime()) ? now : createdAt,
    updatedAt: Number.isNaN(updatedAt.getTime()) ? now : updatedAt,
  };
}

function scopePayload(scope: MemoryScope): Record<string, string> {
  const out: Record<string, string> = {};
  if (scope.userId) out.user_id = scope.userId;
  if (scope.agentId) out.agent_id = scope.agentId;
  if (scope.sessionId) out.run_id = scope.sessionId;
  return out;
}

export class Mem0Client {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: Mem0Config) {
    if (!config.apiKey?.trim()) {
      throw new CortexConfigError("Mem0 adapter requires a non-empty apiKey.");
    }
    this.apiKey = config.apiKey.trim();
    this.baseUrl = (config.baseUrl ?? "https://api.mem0.ai/v1").replace(/\/+$/, "");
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
              authorization: `Token ${this.apiKey}`,
              "content-type": "application/json",
            },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
          }),
          this.timeoutMs,
          `mem0 ${method} ${path}`,
        );
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new CortexProviderError(
            "mem0",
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
}

export class Mem0Store implements MemoryStore {
  constructor(private readonly client: Mem0Client) {}

  async create(memory: Memory): Promise<Memory> {
    const res = await this.client.request<Mem0Record[] | { results?: Mem0Record[] }>(
      "POST",
      "/memories/",
      {
        messages: [{ role: "user", content: memory.content }],
        ...scopePayload(memory.scope),
        ...(memory.metadata ? { metadata: memory.metadata } : {}),
      },
    );
    const list = Array.isArray(res) ? res : (res.results ?? []);
    const first = list[0];
    return {
      ...memory,
      id: first?.id ?? memory.id,
      content: first?.memory ?? memory.content,
    };
  }

  async get(id: string): Promise<Memory | null> {
    try {
      const rec = await this.client.request<Mem0Record>(
        "GET",
        `/memories/${encodeURIComponent(id)}/`,
      );
      return rec && rec.id ? toCortexMemory(rec, {}) : null;
    } catch (err) {
      if (err instanceof Error && /HTTP 404/.test(err.message)) {
        return null;
      }
      throw err;
    }
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    const rec = await this.client.request<Mem0Record>(
      "PUT",
      `/memories/${encodeURIComponent(id)}/`,
      { text: updates.content ?? "" },
    );
    return rec ? toCortexMemory(rec, updates.scope ?? {}) : null;
  }

  async delete(id: string): Promise<boolean> {
    await this.client.request("DELETE", `/memories/${encodeURIComponent(id)}/`);
    return true;
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    const params = new URLSearchParams(scopePayload(query));
    const qs = params.toString();
    const res = await this.client.request<Mem0Record[] | { results?: Mem0Record[] }>(
      "GET",
      `/memories/${qs ? `?${qs}` : ""}`,
    );
    const rows = Array.isArray(res) ? res : (res.results ?? []);
    return rows.map((row) => toCortexMemory(row, query));
  }
}

export class Mem0Retriever implements Retriever {
  constructor(private readonly client: Mem0Client) {}

  async retrieve(query: RetrievalQuery): Promise<RetrievalResult> {
    const startedAt = performance.now();
    const limit = query.limit ?? 5;
    const res = await this.client.request<Mem0Record[] | { results?: Mem0Record[] }>(
      "POST",
      "/memories/search/",
      {
        query: query.query,
        limit,
        ...scopePayload(query.scope),
      },
    );
    const rows = (Array.isArray(res) ? res : (res.results ?? []))
      .filter((r) => (r.memory ?? r.text ?? "").trim().length > 0)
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
          "Scored externally by Mem0 API (sub-signals not exposed).",
        ],
        reason: selected
          ? `Selected by Mem0 within limit ${limit}.`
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
