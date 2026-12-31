import type { MemoryCandidate } from "../formation";
import type { Memory, MemoryScope } from "../representation";
import type { EmbeddingProvider } from "../retrieval";

export type StrategyStageName =
  | "formation"
  | "search"
  | "ranking"
  | "retrieval"
  | "deduplication"
  | "consolidation"
  | "forgetting"
  | "context_selection";

export interface StrategyDescriptor {
  readonly name: string;
  readonly config?: Readonly<Record<string, unknown>>;
}

export interface StrategyContext {
  now: Date;
  scope?: MemoryScope;
  limit?: number;
  embedder?: EmbeddingProvider;
}

export interface SearchHit {
  memory: Memory;
  score: number;
  keywordScore?: number;
  semanticScore?: number;
  reason?: string;
  signals?: Record<string, number>;
}

export interface RankedHit {
  memory: Memory;
  score: number;
  preRankScore?: number;
  keywordScore?: number;
  semanticScore?: number;
  reason?: string;
  signals?: Record<string, number>;
}

export interface DeduplicationMatch {
  memory: Memory;
  similarity: number;
  reason: string;
}

export interface ConsolidationGroupPlan {
  primary: Memory;
  merged: Memory[];
  summary: string;
  similarity: number;
  reason: string;
}

export interface ConsolidationPlan {
  groups: ConsolidationGroupPlan[];
  skippedCount: number;
  reason: string;
}

export type ForgettingAction = "keep" | "archive" | "expire";

export interface ForgettingDecision {
  memory: Memory;
  action: ForgettingAction;
  strength: number;
  reason: string;
}

export interface ContextSelectionDrop {
  hit: RankedHit;
  tokens: number;
  reason: string;
}

export interface ContextSelectionResult {
  selected: RankedHit[];
  dropped: ContextSelectionDrop[];
  tokensUsed: number;
  tokenBudget: number;
}

export interface SearchStrategy extends StrategyDescriptor {
  search(
    query: string,
    memories: Memory[],
    context: StrategyContext,
  ): Promise<SearchHit[]>;
}

export interface RankingStrategy extends StrategyDescriptor {
  rank(
    hits: SearchHit[],
    query: string,
    context: StrategyContext,
  ): Promise<RankedHit[]>;
}

export interface SelectionStrategy extends StrategyDescriptor {
  select(
    hits: RankedHit[],
    query: string,
    limit: number,
    context: StrategyContext,
  ): Promise<{
    selected: RankedHit[];
    rejected: Array<{ hit: RankedHit; reason: string }>;
  }>;
}

export interface DeduplicationStrategy extends StrategyDescriptor {
  findDuplicate(
    candidate: MemoryCandidate,
    existing: Memory[],
    context: StrategyContext,
  ): Promise<DeduplicationMatch | null>;
}

export interface ConsolidationStrategy extends StrategyDescriptor {
  consolidate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ConsolidationPlan>;
}

export interface ForgettingStrategy extends StrategyDescriptor {
  evaluate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ForgettingDecision[]>;
}

export interface ContextSelectionStrategy extends StrategyDescriptor {
  select(
    query: string,
    hits: RankedHit[],
    tokenBudget: number,
    context: StrategyContext,
  ): Promise<ContextSelectionResult>;
}

export interface StrategyScoreEntry {
  memoryId: string;
  score: number;
  reason?: string;
}

export interface StrategyStageTrace {
  stage: StrategyStageName;
  strategy: string;
  config: Readonly<Record<string, unknown>>;
  inputCount: number;
  selectedIds: string[];
  rejectedIds: string[];
  scores: StrategyScoreEntry[];
  durationMs: number;
  tokenUsage?: number;
  output?: unknown;
}
