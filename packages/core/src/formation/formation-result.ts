import type { MemoryCandidate } from "./memory-candidate";
import type { FormationTrace } from "./formation-trace";

export interface FormationResult {
  candidates: MemoryCandidate[];
  trace: FormationTrace;
}
