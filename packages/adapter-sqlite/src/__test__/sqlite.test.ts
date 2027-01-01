import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SqliteMemoryStore, SqliteTraceStore } from "../index";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("@abhilov/cortex-adapter-sqlite", () => {
  it("persists memories and traces with WAL, filtering, updates, and deletion", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cortex-sqlite-"));
    tempDirs.push(dir);
    const dbPath = join(dir, "cortex.sqlite");

    const store = new SqliteMemoryStore(dbPath);
    const traces = new SqliteTraceStore(dbPath);

    const now = new Date("2026-12-31T12:00:00Z");
    await store.create({
      id: "mem_sql_1",
      content: "User uses SQLite for local persistence.",
      type: "semantic",
      scope: { namespace: "ns_a", userId: "u1" },
      importance: 0.9,
      confidence: 0.95,
      status: "active",
      version: 1,
      provenance: { source: "test", createdBy: "unit" },
      metadata: { env: "dev" },
      createdAt: now,
      updatedAt: now,
    });

    await traces.record({
      id: "tr_sql_1",
      kind: "formation",
      timestamp: now,
      durationMs: 2.5,
      correlationId: "corr_1",
      scope: { namespace: "ns_a", userId: "u1" },
      summary: "Stored 1 memory.",
      payload: { ok: true },
    });

    store.close();
    traces.close();

    // Reopen to prove persistence
    const store2 = new SqliteMemoryStore(dbPath);
    const traces2 = new SqliteTraceStore(dbPath);
    try {
      const list = await store2.list({
        namespace: "ns_a",
        userId: "u1",
        metadata: { env: "dev" },
      });
      expect(list).toHaveLength(1);
      expect(list[0]?.content).toContain("SQLite");

      const updated = await store2.update("mem_sql_1", { version: 2 });
      expect(updated?.version).toBe(2);

      const loadedTraces = await traces2.list({ correlationId: "corr_1" });
      expect(loadedTraces).toHaveLength(1);
      expect(loadedTraces[0]?.kind).toBe("formation");

      expect(await store2.delete("mem_sql_1")).toBe(true);
      expect(await store2.get("mem_sql_1")).toBeNull();
      await traces2.clear();
      expect(await traces2.list()).toHaveLength(0);
    } finally {
      store2.close();
      traces2.close();
    }
  });
});
