import type { PipelineStageTrace } from "../observability";
import type { MemoryStatus, MemoryType } from "../representation";
import type { StrategyStageTrace } from "../strategies";
import type { RetrievalStrategy } from "./retrieval-query";

export interface RetrievalWeights {
  semantic: number;
  lexical: number;
  importance: number;
  recency: number;
  confidence: number;
  reinforcement: number;
  strength: number;
}

export interface RetrievalCandidateTrace {
  memoryId: string;
  content?: string;
  memoryType?: MemoryType;
  status?: MemoryStatus;
  rank?: number;
  preRerankRank?: number;

  relevanceScore: number;
  semanticScore?: number;
  importanceScore: number;
  recencyScore: number;
  confidenceScore?: number;
  reinforcementScore?: number;
  strengthScore?: number;
  preRerankScore?: number;
  rerankScore?: number;
  rerankAdjustment?: number;
  rerankReasons?: string[];
  temporalValid?: boolean;
  strategy?: string;

  finalScore: number;

  selected: boolean;
  reason?: string;
}

export interface RetrievalStageSummary {
  total: number;
  temporallyValid: number;
  active: number;
  selected: number;
}

export interface RetrievalTrace {
  query: string;
  originalQuery?: string;
  processedQuery?: string;
  strategy?: RetrievalStrategy;
  weights?: RetrievalWeights;
  asOf?: Date;
  reranked?: boolean;
  stageSummary?: RetrievalStageSummary;

  candidateCount: number;
  selectedCount: number;

  candidates: RetrievalCandidateTrace[];
  stages?: PipelineStageTrace[];
  pipeline?: StrategyStageTrace[];
  errors?: string[];

  durationMs: number;
}
