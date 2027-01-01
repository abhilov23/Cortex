import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  Memory,
  MemoryHistoryEntry,
  MemoryQuery,
  MemoryStore,
  TraceFilter,
  TraceRecord,
  TraceStore,
} from "@abhilov/cortex-core";

interface SerializedMemory extends Omit<
  Memory,
  | "createdAt"
  | "updatedAt"
  | "validFrom"
  | "validUntil"
  | "expiresAt"
  | "lastReinforcedAt"
  | "lastAccessedAt"
  | "history"
> {
  createdAt: string;
  updatedAt: string;
  validFrom?: string;
  validUntil?: string;
  expiresAt?: string;
  lastReinforcedAt?: string;
  lastAccessedAt?: string;
  history?: Array<Omit<MemoryHistoryEntry, "at"> & { at: string }>;
}

function serializeMemory(m: Memory): string {
  const {
    createdAt,
    updatedAt,
    validFrom,
    validUntil,
    expiresAt,
    lastReinforcedAt,
    lastAccessedAt,
    history,
    ...rest
  } = m;
  const payload: SerializedMemory = {
    ...rest,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    ...(validFrom ? { validFrom: validFrom.toISOString() } : {}),
    ...(validUntil ? { validUntil: validUntil.toISOString() } : {}),
    ...(expiresAt ? { expiresAt: expiresAt.toISOString() } : {}),
    ...(lastReinforcedAt ? { lastReinforcedAt: lastReinforcedAt.toISOString() } : {}),
    ...(lastAccessedAt ? { lastAccessedAt: lastAccessedAt.toISOString() } : {}),
    ...(history ? { history: history.map((h) => ({ ...h, at: h.at.toISOString() })) } : {}),
  };
  return JSON.stringify(payload);
}

function hydrateMemory(json: string): Memory {
  const raw = JSON.parse(json) as SerializedMemory;
  const {
    createdAt,
    updatedAt,
    validFrom,
    validUntil,
    expiresAt,
    lastReinforcedAt,
    lastAccessedAt,
    history,
    ...rest
  } = raw;
  return {
    ...rest,
    createdAt: new Date(createdAt),
    updatedAt: new Date(updatedAt),
    ...(validFrom ? { validFrom: new Date(validFrom) } : {}),
    ...(validUntil ? { validUntil: new Date(validUntil) } : {}),
    ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
    ...(lastReinforcedAt ? { lastReinforcedAt: new Date(lastReinforcedAt) } : {}),
    ...(lastAccessedAt ? { lastAccessedAt: new Date(lastAccessedAt) } : {}),
    ...(history ? { history: history.map((h) => ({ ...h, at: new Date(h.at) })) } : {}),
  };
}

function matchesMetadata(
  mem: Memory,
  required?: Record<string, unknown>,
): boolean {
  if (!required) return true;
  for (const [k, v] of Object.entries(required)) {
    if (mem.metadata?.[k] !== v) return false;
  }
  return true;
}

export class SqliteMemoryStore implements MemoryStore {
  private readonly db: DatabaseSync;

  constructor(filePath: string) {
    if (filePath !== ":memory:") {
      mkdirSync(dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    if (filePath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cortex_memories (
        id TEXT PRIMARY KEY,
        organization_id TEXT,
        application_id TEXT,
        namespace TEXT,
        user_id TEXT,
        agent_id TEXT,
        session_id TEXT,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cortex_mem_status ON cortex_memories (status);
    `);
    // Idempotent column migration for databases created before hierarchical scopes
    for (const col of ["organization_id", "application_id"]) {
      try {
        this.db.exec(`ALTER TABLE cortex_memories ADD COLUMN ${col} TEXT;`);
      } catch {
        // Column already exists
      }
    }
    this.db.exec(
      "CREATE INDEX IF NOT EXISTS idx_cortex_mem_scope ON cortex_memories (organization_id, application_id, namespace, user_id, agent_id, session_id);",
    );
  }

  close(): void {
    this.db.close();
  }

  async create(memory: Memory): Promise<Memory> {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO cortex_memories
         (id, organization_id, application_id, namespace, user_id, agent_id, session_id, type, status, source, created_at, updated_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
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
        serializeMemory(memory),
      );
    return memory;
  }

  async get(id: string): Promise<Memory | null> {
    const row = this.db
      .prepare("SELECT payload FROM cortex_memories WHERE id = ?")
      .get(id) as { payload: string } | undefined;
    return row ? hydrateMemory(row.payload) : null;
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
    await this.create(merged);
    return merged;
  }

  async delete(id: string): Promise<boolean> {
    const res = this.db
      .prepare("DELETE FROM cortex_memories WHERE id = ?")
      .run(id);
    return Number(res.changes ?? 0) > 0;
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    const clauses: string[] = [];
    const params: Array<string> = [];
    if (query.organizationId !== undefined) {
      clauses.push("organization_id = ?");
      params.push(query.organizationId);
    }
    if (query.applicationId !== undefined) {
      clauses.push("application_id = ?");
      params.push(query.applicationId);
    }
    if (query.namespace !== undefined) {
      clauses.push("namespace = ?");
      params.push(query.namespace);
    }
    if (query.userId !== undefined) {
      clauses.push("user_id = ?");
      params.push(query.userId);
    }
    if (query.agentId !== undefined) {
      clauses.push("agent_id = ?");
      params.push(query.agentId);
    }
    if (query.sessionId !== undefined) {
      clauses.push("session_id = ?");
      params.push(query.sessionId);
    }
    if (query.type !== undefined) {
      clauses.push("type = ?");
      params.push(query.type);
    }
    if (query.status !== undefined) {
      clauses.push("status = ?");
      params.push(query.status);
    }
    if (query.source !== undefined) {
      clauses.push("source = ?");
      params.push(query.source);
    }
    if (query.createdAfter !== undefined) {
      clauses.push("created_at >= ?");
      params.push(query.createdAfter.toISOString());
    }
    if (query.createdBefore !== undefined) {
      clauses.push("created_at <= ?");
      params.push(query.createdBefore.toISOString());
    }

    const sql = `SELECT payload FROM cortex_memories${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""} ORDER BY created_at DESC`;
    const rows = this.db.prepare(sql).all(...params) as Array<{ payload: string }>;
    return rows
      .map((r) => hydrateMemory(r.payload))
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
        return matchesMetadata(m, query.metadata);
      });
  }
}

export class SqliteTraceStore implements TraceStore {
  private readonly db: DatabaseSync;

  constructor(filePath: string) {
    if (filePath !== ":memory:") {
      mkdirSync(dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    if (filePath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cortex_traces (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        correlation_id TEXT,
        organization_id TEXT,
        application_id TEXT,
        namespace TEXT,
        user_id TEXT,
        agent_id TEXT,
        timestamp TEXT NOT NULL,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cortex_tr_corr ON cortex_traces (correlation_id);
      CREATE INDEX IF NOT EXISTS idx_cortex_tr_kind ON cortex_traces (kind);
    `);
    for (const col of ["organization_id", "application_id", "agent_id"]) {
      try {
        this.db.exec(`ALTER TABLE cortex_traces ADD COLUMN ${col} TEXT;`);
      } catch {
        // Column already exists
      }
    }
    this.db.exec(
      "CREATE INDEX IF NOT EXISTS idx_cortex_tr_scope ON cortex_traces (organization_id, application_id, namespace, user_id, agent_id);",
    );
  }

  close(): void {
    this.db.close();
  }

  async record(entry: TraceRecord): Promise<TraceRecord> {
    const serialized = JSON.stringify({
      ...entry,
      timestamp: entry.timestamp.toISOString(),
    });
    this.db
      .prepare(
        `INSERT OR REPLACE INTO cortex_traces
         (id, kind, correlation_id, organization_id, application_id, namespace, user_id, agent_id, timestamp, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.id,
        entry.kind,
        entry.correlationId ?? null,
        entry.scope?.organizationId ?? null,
        entry.scope?.applicationId ?? null,
        entry.scope?.namespace ?? null,
        entry.scope?.userId ?? null,
        entry.scope?.agentId ?? null,
        entry.timestamp.toISOString(),
        serialized,
      );
    return entry;
  }

  async list(filter: TraceFilter = {}): Promise<TraceRecord[]> {
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (filter.kind) {
      clauses.push("kind = ?");
      params.push(filter.kind);
    }
    if (filter.correlationId) {
      clauses.push("correlation_id = ?");
      params.push(filter.correlationId);
    }
    if (filter.organizationId) {
      clauses.push("organization_id = ?");
      params.push(filter.organizationId);
    }
    if (filter.applicationId) {
      clauses.push("application_id = ?");
      params.push(filter.applicationId);
    }
    if (filter.namespace) {
      clauses.push("namespace = ?");
      params.push(filter.namespace);
    }
    if (filter.userId) {
      clauses.push("user_id = ?");
      params.push(filter.userId);
    }
    if (filter.agentId) {
      clauses.push("agent_id = ?");
      params.push(filter.agentId);
    }
    const limitSql =
      filter.limit && filter.limit > 0 ? ` LIMIT ${Math.floor(filter.limit)}` : "";
    const sql = `SELECT payload FROM cortex_traces${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""} ORDER BY timestamp DESC${limitSql}`;
    const rows = this.db.prepare(sql).all(...params) as Array<{ payload: string }>;
    return rows.map((r) => {
      const parsed = JSON.parse(r.payload) as Omit<TraceRecord, "timestamp"> & {
        timestamp: string;
      };
      return { ...parsed, timestamp: new Date(parsed.timestamp) };
    });
  }

  async clear(): Promise<void> {
    this.db.exec("DELETE FROM cortex_traces;");
  }
}
