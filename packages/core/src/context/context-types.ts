import type {
  Memory,
  MemoryScope,
  MemoryStatus,
  MemoryType,
} from "../representation";
import type { RetrievalStrategy } from "../retrieval";

export type ContextFormat = "bullets" | "numbered" | "plain";
export type ContextPriorityOrder = "score" | "recency" | "importance";

export interface ContextRequest {
  query: string;
  scope: MemoryScope;
  tokenBudget: number;
  maxMemories?: number;
  minScore?: number;
  format?: ContextFormat;
  strategy?: RetrievalStrategy;
  asOf?: Date;
  deduplicate?: boolean;
  compress?: boolean;
  priorityOrder?: ContextPriorityOrder;
}

export type ContextItemStage = "injected" | "excluded";

export interface ContextItemTrace {
  memoryId: string;
  content: string;
  renderedContent?: string;
  memoryType?: MemoryType;
  status?: MemoryStatus;
  score: number;
  estimatedTokens: number;
  originalTokens?: number;
  compressed?: boolean;
  duplicateOfMemoryId?: string;
  stage: ContextItemStage;
  retrieved: boolean;
  selected: boolean;
  injected: boolean;
  reason: string;
}

export interface ContextTrace {
  query: string;
  tokenBudget: number;
  tokensUsed: number;
  tokensRemaining: number;
  tokensSaved?: number;
  deduplicatedCount?: number;
  compressedCount?: number;
  priorityOrder?: ContextPriorityOrder;
  strategy?: RetrievalStrategy;
  availableCount: number;
  retrievedCount: number;
  selectedCount: number;
  injectedCount: number;
  excludedCount: number;
  items: ContextItemTrace[];
  durationMs: number;
}

export interface ContextResult {
  text: string;
  memories: Memory[];
  trace: ContextTrace;
}
