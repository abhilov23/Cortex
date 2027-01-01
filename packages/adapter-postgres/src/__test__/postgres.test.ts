import { describe, expect, it, vi } from "vitest";
import {
  POSTGRES_SCHEMA_SQL,
  PostgresMemoryStore,
  PostgresVectorStore,
  type PostgresExecutor,
} from "../index";

describe("@abhilov/cortex-adapter-postgres", () => {
  it("generates parameterized SQL for memories and pgvector HNSW search", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    const samplePayload = {
      id: "pg_1",
      content: "User uses Postgres.",
      type: "semantic",
      scope: { namespace: "prod", userId: "u1" },
      importance: 0.9,
      confidence: 0.9,
      provenance: { source: "test", createdBy: "unit" },
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const query = vi.fn(async (sql: string) => {
      if (sql.includes("FROM cortex_vectors")) {
        return { rows: [{ id: "pg_1", score: 0.92, metadata: { k: "v" } }], rowCount: 1 };
      }
      if (sql.includes("SELECT payload")) {
        return { rows: [{ payload: samplePayload }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });
    const db: PostgresExecutor = { query: query as PostgresExecutor["query"] };

    expect(POSTGRES_SCHEMA_SQL).toContain("vector_cosine_ops");
    const store = new PostgresMemoryStore(db);
    await store.create({ ...samplePayload, type: "semantic", createdAt: now, updatedAt: now });
    expect((await store.list({ namespace: "prod", userId: "u1" }))).toHaveLength(1);
    expect((await store.get("pg_1"))?.content).toBe("User uses Postgres.");
    expect(await store.delete("pg_1")).toBe(true);

    const vec = new PostgresVectorStore(db);
    await vec.upsert("pg_1", [0.1, 0.2], { namespace: "prod", userId: "u1" });
    const hits = await vec.query([0.1, 0.2], 3, { namespace: "prod", userId: "u1" });
    expect(hits[0]?.score).toBe(0.92);
  });
});
