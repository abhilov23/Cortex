import type {
  TraceFilter,
  TraceRecord,
  TraceSink,
  TraceStore,
} from "@abhilov/cortex-core";

export class InMemoryTraceStore implements TraceStore {
  private entries: TraceRecord[] = [];
  private sinks: TraceSink[] = [];

  addSink(sink: TraceSink): () => void {
    this.sinks.push(sink);
    return () => {
      this.sinks = this.sinks.filter((s) => s !== sink);
    };
  }

  async record(entry: TraceRecord): Promise<TraceRecord> {
    this.entries.unshift(entry);
    for (const sink of this.sinks) {
      try {
        await sink.onTrace(entry);
      } catch {
        // Sinks are observers; sink failures must never break the memory runtime.
      }
    }
    return entry;
  }

  async list(filter: TraceFilter = {}): Promise<TraceRecord[]> {
    let result = this.entries;

    if (filter.kind !== undefined) {
      result = result.filter((entry) => entry.kind === filter.kind);
    }

    if (filter.organizationId !== undefined) {
      result = result.filter(
        (entry) => entry.scope?.organizationId === filter.organizationId,
      );
    }

    if (filter.applicationId !== undefined) {
      result = result.filter(
        (entry) => entry.scope?.applicationId === filter.applicationId,
      );
    }

    if (filter.namespace !== undefined) {
      result = result.filter(
        (entry) => entry.scope?.namespace === filter.namespace,
      );
    }

    if (filter.userId !== undefined) {
      result = result.filter(
        (entry) => entry.scope?.userId === filter.userId,
      );
    }

    if (filter.agentId !== undefined) {
      result = result.filter(
        (entry) => entry.scope?.agentId === filter.agentId,
      );
    }

    if (filter.correlationId !== undefined) {
      result = result.filter(
        (entry) => entry.correlationId === filter.correlationId,
      );
    }

    if (filter.limit !== undefined) {
      result = result.slice(0, Math.max(0, filter.limit));
    }

    return [...result];
  }

  async clear(): Promise<void> {
    this.entries = [];
  }
}
