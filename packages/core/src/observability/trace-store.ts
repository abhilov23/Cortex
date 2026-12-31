import type { TraceFilter, TraceRecord } from "./trace-record";

export interface TraceStore {
  record(entry: TraceRecord): Promise<TraceRecord>;
  list(filter?: TraceFilter): Promise<TraceRecord[]>;
  clear(): Promise<void>;
}
