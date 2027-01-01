import type {
  MemoryLifecycleEvent,
  MemoryMetadata,
  MemoryType,
} from "../representation";
import type { PipelineStageTrace } from "../observability";

export type FormationDecision = "store" | "skip";

export interface FormationCandidateTrace {
  content: string;
  type?: MemoryType;
  importance?: number;
  confidence?: number;
  decision: FormationDecision;
  reason: string;
  memoryId?: string;
  duplicateOfMemoryId?: string;
  conflictWithMemoryIds?: string[];
  lifecycleEvent?: MemoryLifecycleEvent;
  metadata?: MemoryMetadata;
}

export interface FormationTrace {
  input: string;
  candidateCount: number;
  acceptedCount: number;
  skippedCount: number;
  candidates: FormationCandidateTrace[];
  stages?: PipelineStageTrace[];
  errors?: string[];
  deduplicationStrategy?: string;
  deduplicationConfig?: Readonly<Record<string, unknown>>;
  durationMs: number;
}
