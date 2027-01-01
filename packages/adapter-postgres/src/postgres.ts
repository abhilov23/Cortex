import type {
  Memory,
  MemoryHistoryEntry,
  MemoryQuery,
  MemoryStore,
  VectorSearchResult,
  VectorStore,
} from "@abhilov/cortex-core";

/** Duck-typed executor matching `pg.Pool` / `pg.Client` so `@abhilov/cortex-adapter-postgres` stays zero-dep. */
export interface PostgresExecutor {
  query<TRow = Record<string, unknown>>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: TRow[]; rowCount?: number | null }>;
}

export const POSTGRES_SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS cortex_memories (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  application_id TEXT,
  namespace TEXT,
  user_id TEXT,
  agent_id TEXT,
  session_id TEXT,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL
);

ALTER TABLE cortex_memories ADD COLUMN IF NOT EXISTS organization_id TEXT;
ALTER TABLE cortex_memories ADD COLUMN IF NOT EXISTS application_id TEXT;

CREATE INDEX IF NOT EXISTS idx_pg_cortex_scope
  ON cortex_memories (organization_id, application_id, namespace, user_id, agent_id, session_id);

CREATE TABLE IF NOT EXISTS cortex_vectors (
  id TEXT PRIMARY KEY,
  namespace TEXT,
  user_id TEXT,
  embedding vector(1536) NOT NULL,
  metadata JSONB
);

CREATE INDEX IF NOT EXISTS idx_pg_cortex_vec_hnsw
  ON cortex_vectors USING hnsw (embedding vector_cosine_ops);
`;

function vectorLiteral(values: number[]): string {
  return `[${values.map((v) => (Number.isFinite(v) ? v : 0)).join(",")}]`;
}

function hydrateRow(payload: unknown): Memory {
  const raw = (typeof payload === "string" ? JSON.parse(payload) : payload) as Record<
    string,
    unknown
  >;
  const historyRaw = Array.isArray(raw.history)
    ? (raw.history as Array<Record<string, unknown>>)
    : undefined;
  return {
    ...(raw as unknown as Memory),
    createdAt: new Date(String(raw.createdAt)),
    updatedAt: new Date(String(raw.updatedAt)),
    ...(raw.validFrom ? { validFrom: new Date(String(raw.validFrom)) } : {}),
    ...(raw.validUntil ? { validUntil: new Date(String(raw.validUntil)) } : {}),
    ...(raw.expiresAt ? { expiresAt: new Date(String(raw.expiresAt)) } : {}),
    ...(raw.lastReinforcedAt
      ? { lastReinforcedAt: new Date(String(raw.lastReinforcedAt)) }
      : {}),
    ...(raw.lastAccessedAt
      ? { lastAccessedAt: new Date(String(raw.lastAccessedAt)) }
      : {}),
    ...(historyRaw
      ? {
          history: historyRaw.map((entry) => ({
            ...(entry as unknown as MemoryHistoryEntry),
            at: new Date(String(entry.at)),
          })),
        }
      : {}),
  };
}

export class PostgresMemoryStore implements MemoryStore {
  constructor(private readonly db: PostgresExecutor) {}

  async create(memory: Memory): Promise<Memory> {
    await this.db.query(
      `INSERT INTO cortex_memories
       (id, organization_id, application_id, namespace, user_id, agent_id, session_id, type, status, source, created_at, updated_at, payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         organization_id = EXCLUDED.organization_id,
         application_id = EXCLUDED.application_id,
         status = EXCLUDED.status,
         updated_at = EXCLUDED.updated_at,
         payload = EXCLUDED.payload`,
      [
        memory.id,
        memory.scope.organizationId ?? null,
        memory.scope.applicationId ?? null,
        memory.scope.namespace ?? null,
        memory.scope.userId ?? null,
        memory.scope.agentId ?? null,
        memory.scope.sessionId ?? null,
        memory.type,
        memory.status ?? "active",
        memory.provenance.source,
        memory.createdAt.toISOString(),
        memory.updatedAt.toISOString(),
        JSON.stringify(memory),
      ],
    );
    return memory;
  }

  async get(id: string): Promise<Memory | null> {
    const res = await this.db.query<{ payload: unknown }>(
      "SELECT payload FROM cortex_memories WHERE id = $1",
      [id],
    );
    return res.rows[0] ? hydrateRow(res.rows[0].payload) : null;
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    const existing = await this.get(id);
    if (!existing) return null;
    const merged: Memory = {
      ...existing,
      ...updates,
      id: existing.id,
      updatedAt: updates.updatedAt ?? new Date(),
    };
    return this.create(merged);
  }

  async delete(id: string): Promise<boolean> {
    const res = await this.db.query("DELETE FROM cortex_memories WHERE id = $1", [
      id,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    const clauses: string[] = [];
    const values: unknown[] = [];
    const add = (col: string, op: string, val: unknown) => {
      values.push(val);
      clauses.push(`${col} ${op} $${values.length}`);
    };
    if (query.organizationId !== undefined) add("organization_id", "=", query.organizationId);
    if (query.applicationId !== undefined) add("application_id", "=", query.applicationId);
    if (query.namespace !== undefined) add("namespace", "=", query.namespace);
    if (query.userId !== undefined) add("user_id", "=", query.userId);
    if (query.agentId !== undefined) add("agent_id", "=", query.agentId);
    if (query.sessionId !== undefined) add("session_id", "=", query.sessionId);
    if (query.type !== undefined) add("type", "=", query.type);
    if (query.status !== undefined) add("status", "=", query.status);
    if (query.source !== undefined) add("source", "=", query.source);
    if (query.createdAfter !== undefined) add("created_at", ">=", query.createdAfter.toISOString());
    if (query.createdBefore !== undefined) add("created_at", "<=", query.createdBefore.toISOString());

    const sql = `SELECT payload FROM cortex_memories${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""} ORDER BY created_at DESC`;
    const res = await this.db.query<{ payload: unknown }>(sql, values);
    return res.rows
      .map((r) => hydrateRow(r.payload))
      .filter((m) => {
        if (
          query.organizationId !== undefined &&
          m.scope.organizationId !== query.organizationId
        ) {
          return false;
        }
        if (
          query.applicationId !== undefined &&
          m.scope.applicationId !== query.applicationId
        ) {
          return false;
        }
        return true;
      });
  }
}

export class PostgresVectorStore implements VectorStore {
  constructor(private readonly db: PostgresExecutor) {}

  async upsert(
    id: string,
    vector: number[],
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO cortex_vectors (id, namespace, user_id, embedding, metadata)
       VALUES ($1,$2,$3,$4::vector,$5::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         embedding = EXCLUDED.embedding,
         metadata = EXCLUDED.metadata`,
      [
        id,
        typeof metadata?.namespace === "string" ? metadata.namespace : null,
        typeof metadata?.userId === "string" ? metadata.userId : null,
        vectorLiteral(vector),
        JSON.stringify(metadata ?? {}),
      ],
    );
  }

  async delete(id: string): Promise<boolean> {
    const res = await this.db.query("DELETE FROM cortex_vectors WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async query(
    vector: number[],
    topK: number,
    filter?: Record<string, unknown>,
  ): Promise<VectorSearchResult[]> {
    const clauses: string[] = [];
    const values: unknown[] = [vectorLiteral(vector)];
    if (typeof filter?.namespace === "string") {
      values.push(filter.namespace);
      clauses.push(`namespace = $${values.length}`);
    }
    if (typeof filter?.userId === "string") {
      values.push(filter.userId);
      clauses.push(`user_id = $${values.length}`);
    }
    values.push(Math.max(1, Math.floor(topK)));
    const limitParam = `$${values.length}`;

    const res = await this.db.query<{
      id: string;
      score: number;
      metadata?: Record<string, unknown>;
    }>(
      `SELECT id, (1 - (embedding <=> $1::vector)) AS score, metadata
       FROM cortex_vectors${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""}
       ORDER BY embedding <=> $1::vector
       LIMIT ${limitParam}`,
      values,
    );
    return res.rows.map((r) => ({
      id: r.id,
      score: Number(r.score),
      ...(r.metadata ? { metadata: r.metadata } : {}),
    }));
  }
}
