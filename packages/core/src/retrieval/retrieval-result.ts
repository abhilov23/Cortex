import type { Memory } from "../representation";
import type { RetrievalTrace } from "./retrieval-trace";

export interface RetrievalResult {
  memories: Memory[];
  trace: RetrievalTrace;
}
