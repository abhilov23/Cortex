import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { TraceFilter, TraceRecord, TraceStore } from "@abhilov/cortex-core";
import { InMemoryTraceStore } from "@abhilov/cortex-storage";

interface SerializedTrace extends Omit<TraceRecord, "timestamp"> {
  timestamp: string;
}

export class JsonFileTraceStore extends InMemoryTraceStore implements TraceStore {
  private readonly maxEntries: number;
  private persisted: SerializedTrace[] = [];

  constructor(
    private readonly filePath: string,
    maxEntries = 1000,
  ) {
    super();
    this.maxEntries = Math.max(10, Math.floor(maxEntries));
    this.loadSync();
  }

  private loadSync(): void {
    if (!existsSync(this.filePath)) return;
    try {
      const raw = JSON.parse(
        readFileSync(this.filePath, "utf8"),
      ) as SerializedTrace[];
      if (!Array.isArray(raw)) return;
      // Load oldest-first so unshift preserves newest-first order in memory.
      const sliced = raw.slice(0, this.maxEntries);
      this.persisted = [...sliced];
      for (let i = sliced.length - 1; i >= 0; i -= 1) {
        const entry = sliced[i]!;
        const { timestamp, ...rest } = entry;
        void super.record({ ...rest, timestamp: new Date(timestamp) });
      }
    } catch {
      // Corrupt/empty trace file starts fresh without blocking MCP or Studio.
      this.persisted = [];
    }
  }

  private writeDisk(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      writeFileSync(tmpPath, JSON.stringify(this.persisted, null, 2), "utf8");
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

  override async record(entry: TraceRecord): Promise<TraceRecord> {
    const saved = await super.record(entry);
    const { timestamp, ...rest } = saved;
    this.persisted.unshift({ ...rest, timestamp: timestamp.toISOString() });
    if (this.persisted.length > this.maxEntries) {
      this.persisted = this.persisted.slice(0, this.maxEntries);
    }
    this.writeDisk();
    return saved;
  }

  override async list(filter: TraceFilter = {}): Promise<TraceRecord[]> {
    return super.list(filter);
  }

  override async clear(): Promise<void> {
    await super.clear();
    this.persisted = [];
    this.writeDisk();
  }
}
