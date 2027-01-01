import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Memory, MemoryHistoryEntry } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";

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

function hydrateMemory(raw: SerializedMemory): Memory {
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
    ...(lastReinforcedAt
      ? { lastReinforcedAt: new Date(lastReinforcedAt) }
      : {}),
    ...(lastAccessedAt ? { lastAccessedAt: new Date(lastAccessedAt) } : {}),
    ...(history
      ? {
          history: history.map((entry) => ({
            ...entry,
            at: new Date(entry.at),
          })),
        }
      : {}),
  };
}

function serializeMemory(memory: Memory): SerializedMemory {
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
  } = memory;

  return {
    ...rest,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    ...(validFrom ? { validFrom: validFrom.toISOString() } : {}),
    ...(validUntil ? { validUntil: validUntil.toISOString() } : {}),
    ...(expiresAt ? { expiresAt: expiresAt.toISOString() } : {}),
    ...(lastReinforcedAt
      ? { lastReinforcedAt: lastReinforcedAt.toISOString() }
      : {}),
    ...(lastAccessedAt
      ? { lastAccessedAt: lastAccessedAt.toISOString() }
      : {}),
    ...(history
      ? {
          history: history.map((entry) => ({
            ...entry,
            at: entry.at.toISOString(),
          })),
        }
      : {}),
  };
}

export class JsonFileMemoryStore extends InMemoryStore {
  constructor(private readonly filePath: string) {
    super();
    this.loadSync();
  }

  private loadSync(): void {
    if (!existsSync(this.filePath)) return;
    try {
      const raw = JSON.parse(
        readFileSync(this.filePath, "utf8"),
      ) as SerializedMemory[];
      if (!Array.isArray(raw)) return;
      for (const item of raw) {
        void super.create(hydrateMemory(item));
      }
    } catch {
      // Ignore corrupt/empty file and start fresh rather than crashing the MCP server.
    }
  }

  private async persist(): Promise<void> {
    const all = await super.list({});
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      writeFileSync(
        tmpPath,
        JSON.stringify(all.map(serializeMemory), null, 2),
        "utf8",
      );
      renameSync(tmpPath, this.filePath);
    } catch (err) {
      try {
        if (existsSync(tmpPath)) unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
      throw err;
    }
  }

  override async create(memory: Memory): Promise<Memory> {
    const created = await super.create(memory);
    await this.persist();
    return created;
  }

  override async update(
    id: string,
    updates: Partial<Memory>,
  ): Promise<Memory | null> {
    const updated = await super.update(id, updates);
    if (updated) {
      await this.persist();
    }
    return updated;
  }

  override async delete(id: string): Promise<boolean> {
    const deleted = await super.delete(id);
    if (deleted) {
      await this.persist();
    }
    return deleted;
  }
}
