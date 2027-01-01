import type { MemoryCandidate, MemoryInput } from "../formation";
import type { Memory, MemoryScope } from "../representation";
import type { EmbeddingProvider } from "../retrieval";
import type { TraceStore } from "../observability";

export type StrategyStageName =
  | "formation"
  | "search"
  | "ranking"
  | "retrieval"
  | "deduplication"
  | "conflict_resolution"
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

export type ForgettingAction = "keep" | "decay" | "archive" | "expire";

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

export type ConflictResolutionStrategyName =
  | "keep_both"
  | "supersede_old"
  | "prefer_recent"
  | "prefer_high_confidence"
  | "custom";

export interface ConflictResolutionDecision {
  strategy: ConflictResolutionStrategyName;
  winner: "incoming" | "existing" | "both";
  reason: string;
}

export interface ConflictResolverStrategy extends StrategyDescriptor {
  resolve(
    incoming: Memory,
    existing: Memory,
    slot: string,
    context: StrategyContext,
  ): Promise<ConflictResolutionDecision>;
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

export interface EvalCompareRequest {
  dataset?: unknown;
  pipelines?: string[];
}

export interface EvalCompareRow {
  id: string;
  label: string;
  strategies: Record<string, string>;
  recallAtK: number;
  precisionAtK: number;
  mrr: number;
  avgLatencyMs: number;
  avgTokensUsed: number;
  avgContextSize: number;
  sampleCount: number;
}

export interface EvalCompareResult {
  winnerId: string;
  rows: EvalCompareRow[];
}

export interface OptimizeObjective {
  recall?: "maximize" | number;
  latency?: string;
  contextTokens?: string;
}

export interface OptimizeRequest {
  dataset?: unknown;
  objective?: OptimizeObjective;
}

export interface OptimizeRecommendation {
  recommended: {
    search: string;
    vectorWeight: number;
    bm25Weight: number;
    retriever: string;
    mmrLambda?: number;
    ranker: string;
    topK: number;
  };
  metrics: {
    recallAtK: number;
    precisionAtK: number;
    mrr: number;
    avgLatencyMs: number;
    avgTokensUsed: number;
  };
  evaluatedCount: number;
  explanation: string;
  candidates: Array<{
    label: string;
    recallAtK: number;
    mrr: number;
    avgLatencyMs: number;
    avgTokensUsed: number;
    meetsConstraints: boolean;
  }>;
}

export interface EvaluatorStrategy extends StrategyDescriptor {
  compare(request?: EvalCompareRequest): Promise<EvalCompareResult>;
  optimize(request?: OptimizeRequest): Promise<OptimizeRecommendation>;
}

export interface MemoryHooks {
  beforeRemember?: (input: MemoryInput) => Promise<MemoryInput | void> | MemoryInput | void;
  afterRemember?: (result: { memories: Memory[]; scope: MemoryScope }) => Promise<void> | void;
  beforeSearch?: (ctx: { query: string; memories: Memory[]; scope: MemoryScope }) => Promise<Memory[] | void> | Memory[] | void;
  afterSearch?: (ctx: { query: string; hits: SearchHit[]; scope: MemoryScope }) => Promise<SearchHit[] | void> | SearchHit[] | void;
  beforeRank?: (ctx: { query: string; hits: SearchHit[]; scope: MemoryScope }) => Promise<SearchHit[] | void> | SearchHit[] | void;
  afterRank?: (ctx: { query: string; hits: RankedHit[]; scope: MemoryScope }) => Promise<RankedHit[] | void> | RankedHit[] | void;
  beforeRetrieve?: (ctx: { query: string; hits: RankedHit[]; limit: number; scope: MemoryScope }) => Promise<RankedHit[] | void> | RankedHit[] | void;
  afterRetrieve?: (ctx: { query: string; selected: RankedHit[]; rejected: Array<{ hit: RankedHit; reason: string }>; scope: MemoryScope }) => Promise<void> | void;
  beforeConsolidate?: (ctx: { scope: MemoryScope; memories: Memory[] }) => Promise<Memory[] | void> | Memory[] | void;
  afterConsolidate?: (ctx: { scope: MemoryScope; plan: ConsolidationPlan }) => Promise<void> | void;
}

export type SchemaFieldType = "string" | "number" | "boolean";

export interface TypedMemoryDefinition<
  TSchema extends Record<string, SchemaFieldType> = Record<string, SchemaFieldType>,
> {
  name: string;
  schema: TSchema;
  format?: (data: Record<string, string | number | boolean>) => string;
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

// Public contract aliases matching the Cortex modular architecture specification
export type Searcher = SearchStrategy;
export type Ranker = RankingStrategy;
export type Consolidator = ConsolidationStrategy;
export type ConflictResolver = ConflictResolverStrategy;
export type DecayStrategy = ForgettingStrategy;
export type ContextSelector = ContextSelectionStrategy;
export type Evaluator = EvaluatorStrategy;
export type Tracer = TraceStore;
