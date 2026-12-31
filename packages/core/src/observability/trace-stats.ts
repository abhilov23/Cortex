import type {
  ModelCallTracePayload,
  TraceRecord,
  TraceStats,
} from "./trace-record";

export function aggregateTraceStats(records: TraceRecord[]): TraceStats {
  const byKind: Record<string, number> = {};
  const durations: number[] = [];
  let errorCount = 0;
  let totalTokens = 0;
  let totalCostUsd = 0;

  for (const record of records) {
    byKind[record.kind] = (byKind[record.kind] ?? 0) + 1;
    durations.push(record.durationMs);
    if (record.error) {
      errorCount += 1;
    }

    if (record.kind === "model_call" && record.payload) {
      const payload = record.payload as Partial<ModelCallTracePayload>;
      if (payload.status === "error" && !record.error) {
        errorCount += 1;
      }
      totalTokens +=
        (payload.promptTokens ?? 0) + (payload.completionTokens ?? 0);
      totalCostUsd += payload.costUsd ?? 0;
    } else if (record.kind === "context" && record.payload) {
      const payload = record.payload as { tokensUsed?: number };
      if (typeof payload.tokensUsed === "number") {
        totalTokens += payload.tokensUsed;
      }
    }
  }

  durations.sort((a, b) => a - b);
  const totalDuration = durations.reduce((sum, d) => sum + d, 0);
  const p95Index =
    durations.length === 0
      ? 0
      : Math.min(durations.length - 1, Math.floor(durations.length * 0.95));

  return {
    totalCount: records.length,
    errorCount,
    avgDurationMs:
      durations.length === 0 ? 0 : totalDuration / durations.length,
    p95DurationMs: durations[p95Index] ?? 0,
    totalTokens,
    totalCostUsd,
    byKind,
  };
}
