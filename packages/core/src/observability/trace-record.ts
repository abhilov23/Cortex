import type {
  MemoryLifecycleEvent,
  MemoryScope,
  MemoryStatus,
} from "../representation";

export type TraceRecordKind =
  | "formation"
  | "retrieval"
  | "context"
  | "lifecycle"
  | "storage"
  | "consolidation"
  | "decay"
  | "model_call";

export interface LifecycleTracePayload {
  memoryId: string;
  event: MemoryLifecycleEvent;
  reason: string;
  version: number;
  relatedMemoryId?: string;
  previousStatus?: MemoryStatus;
  nextStatus?: MemoryStatus;
}

export interface StorageTracePayload {
  operation: "create" | "delete" | "export" | "purge";
  memoryId: string;
  ok: boolean;
  reason: string;
}

export interface ModelCallTracePayload {
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  costUsd?: number;
  latencyMs: number;
  status: "ok" | "error";
  error?: string;
}

export interface PipelineStageTrace {
  name: string;
  durationMs: number;
  inputCount: number;
  outputCount: number;
  summary: string;
  error?: string;
}

export interface TraceConfigurationSnapshot {
  searchStrategy?: string;
  retrievalStrategy?: string;
  rankingStrategy?: string;
  contextStrategy?: string;
  topK?: number;
  tokenBudget?: number;
  semanticWeight?: number;
  lambda?: number;
  minScore?: number;
  filters?: Record<string, unknown>;
  embedder?: string;
  provider?: string;
  model?: string;
}

export interface TraceRecord<
  TKind extends TraceRecordKind = TraceRecordKind,
  TPayload = unknown,
> {
  id: string;
  kind: TKind;
  timestamp: Date;
  durationMs: number;
  summary: string;
  correlationId?: string;
  parentTraceId?: string;
  replayOf?: string;
  replayMode?: "current_state";
  configurationSnapshot?: TraceConfigurationSnapshot;
  scope?: MemoryScope;
  error?: string;
  payload: TPayload;
}

export interface TraceFilter {
  kind?: TraceRecordKind;
  organizationId?: string;
  applicationId?: string;
  namespace?: string;
  userId?: string;
  agentId?: string;
  correlationId?: string;
  limit?: number;
}

export interface TraceSink {
  onTrace(record: TraceRecord): void | Promise<void>;
}

export interface TraceStats {
  totalCount: number;
  errorCount: number;
  avgDurationMs: number;
  p95DurationMs: number;
  totalTokens: number;
  totalCostUsd: number;
  byKind: Record<string, number>;
}
