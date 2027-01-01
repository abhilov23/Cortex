import type {
  EmbeddingProvider,
  Memory,
  RetrievalCandidateTrace,
  RetrievalQuery,
  RetrievalResult,
  RetrievalStrategy,
  RetrievalWeights,
  Retriever,
} from "@abhilov/cortex-core";
import type { MemoryStore } from "@abhilov/cortex-storage";
import { lexicalScore } from "./lexical-scorer";
import {
  cosineSimilarity,
  extractSignificantTokens,
  LocalHashEmbedder,
} from "./local-embedder";
import { recencyScore } from "./recency-scorer";

export const DEFAULT_HYBRID_WEIGHTS: RetrievalWeights = {
  semantic: 0.35,
  lexical: 0.25,
  importance: 0.15,
  recency: 0.10,
  confidence: 0.05,
  reinforcement: 0.05,
  strength: 0.05,
};

export interface HybridRetrieverOptions {
  store: MemoryStore;
  embedder?: EmbeddingProvider;
  strategy?: RetrievalStrategy;
  weights?: Partial<RetrievalWeights>;
  enableReranking?: boolean;
  now?: () => Date;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function resolveWeights(
  strategy: RetrievalStrategy,
  custom?: Partial<RetrievalWeights>,
): RetrievalWeights {
  if (strategy === "lexical") {
    return {
      semantic: 0,
      lexical: custom?.lexical ?? 0.6,
      importance: custom?.importance ?? 0.2,
      recency: custom?.recency ?? 0.1,
      confidence: custom?.confidence ?? 0.04,
      reinforcement: custom?.reinforcement ?? 0.03,
      strength: custom?.strength ?? 0.03,
    };
  }

  if (strategy === "semantic") {
    return {
      semantic: custom?.semantic ?? 0.65,
      lexical: 0,
      importance: custom?.importance ?? 0.15,
      recency: custom?.recency ?? 0.1,
      confidence: custom?.confidence ?? 0.04,
      reinforcement: custom?.reinforcement ?? 0.03,
      strength: custom?.strength ?? 0.03,
    };
  }

  const merged: RetrievalWeights = {
    ...DEFAULT_HYBRID_WEIGHTS,
    ...custom,
  };
  const sum =
    merged.semantic +
    merged.lexical +
    merged.importance +
    merged.recency +
    merged.confidence +
    merged.reinforcement +
    merged.strength;

  if (sum <= 0) {
    return DEFAULT_HYBRID_WEIGHTS;
  }

  return {
    semantic: merged.semantic / sum,
    lexical: merged.lexical / sum,
    importance: merged.importance / sum,
    recency: merged.recency / sum,
    confidence: merged.confidence / sum,
    reinforcement: merged.reinforcement / sum,
    strength: merged.strength / sum,
  };
}

export function isTemporallyValid(memory: Memory, asOf: Date): boolean {
  const from = memory.validFrom ?? memory.createdAt;
  if (from.getTime() > asOf.getTime()) {
    return false;
  }

  if (memory.validUntil && memory.validUntil.getTime() <= asOf.getTime()) {
    return false;
  }

  return true;
}

export class HybridRetriever implements Retriever {
  private readonly store: MemoryStore;
  private readonly embedder: EmbeddingProvider;
  private readonly defaultStrategy: RetrievalStrategy;
  private readonly customWeights?: Partial<RetrievalWeights>;
  private readonly enableReranking: boolean;
  private readonly now: () => Date;

  constructor(options: HybridRetrieverOptions) {
    this.store = options.store;
    this.embedder = options.embedder ?? new LocalHashEmbedder();
    this.defaultStrategy = options.strategy ?? "hybrid";
    this.customWeights = options.weights;
    this.enableReranking = options.enableReranking ?? true;
    this.now = options.now ?? (() => new Date());
  }

  async retrieve(query: RetrievalQuery): Promise<RetrievalResult> {
    const startedAt = performance.now();
    const strategy = query.strategy ?? this.defaultStrategy;
    const weights = resolveWeights(strategy, this.customWeights);
    const asOf = query.asOf;
    const referenceNow = asOf ?? this.now();

    const candidates = await this.store.list({
      organizationId: query.scope.organizationId,
      applicationId: query.scope.applicationId,
      namespace: query.scope.namespace,
      userId: query.scope.userId,
      agentId: query.scope.agentId,
      sessionId: query.scope.sessionId,
    });

    const queryEmbedding =
      weights.semantic > 0 ? await this.embedder.embed(query.query) : [];
    const queryLower = query.query.trim().toLowerCase();
    const querySigTokens = new Set(extractSignificantTokens(query.query));

    let temporallyValidCount = 0;
    let activeCount = 0;

    const scoredEntries = await Promise.all(
      candidates.map(async (memory) => {
        const temporalValid = asOf ? isTemporallyValid(memory, asOf) : true;
        if (temporalValid) temporallyValidCount += 1;

        const status = memory.status ?? "active";
        // For point-in-time `asOf` queries, historical records that were valid at `asOf`
        // are eligible even if later superseded/archived.
        const eligibleStatus = asOf
          ? temporalValid
          : query.includeInactive
            ? true
            : status === "active" ||
              status === "reinforced" ||
              status === "consolidated";

        if (eligibleStatus) activeCount += 1;

        const lexical = lexicalScore(query.query, memory.content);
        const importance = clamp(memory.importance);
        const recency = recencyScore(
          memory.lastAccessedAt ?? memory.createdAt,
          referenceNow,
        );
        const confidence = clamp(memory.confidence);
        const reinforcement = clamp((memory.reinforcementCount ?? 0) / 5);
        const strength = clamp(memory.strength ?? 1);

        let semantic = 0;
        if (weights.semantic > 0) {
          const memoryEmbedding =
            memory.embedding ?? (await this.embedder.embed(memory.content));
          semantic = cosineSimilarity(queryEmbedding, memoryEmbedding);
        }

        const preRerankScore = clamp(
          semantic * weights.semantic +
            lexical * weights.lexical +
            importance * weights.importance +
            recency * weights.recency +
            confidence * weights.confidence +
            reinforcement * weights.reinforcement +
            strength * weights.strength,
        );

        let rerankAdjustment = 0;
        const rerankReasons: string[] = [];

        if (this.enableReranking && eligibleStatus) {
          const contentLower = memory.content.toLowerCase();
          if (queryLower.length >= 4 && contentLower.includes(queryLower)) {
            rerankAdjustment += 0.08;
            rerankReasons.push("+0.08 exact query phrase match");
          }

          if (querySigTokens.size >= 2) {
            const memTokens = new Set(extractSignificantTokens(memory.content));
            let sigMatches = 0;
            for (const tok of querySigTokens) {
              if (memTokens.has(tok)) sigMatches += 1;
            }
            if (sigMatches >= 2) {
              rerankAdjustment += 0.05;
              rerankReasons.push(`+0.05 matched ${sigMatches} key terms`);
            }
          }

          if (confidence >= 0.9) {
            rerankAdjustment += 0.03;
            rerankReasons.push("+0.03 high confidence (>=0.90)");
          }

          if ((memory.conflictsWith?.length ?? 0) > 0) {
            rerankAdjustment -= 0.12;
            rerankReasons.push("-0.12 unresolved conflict penalty");
          }

          if (strength < 0.5) {
            rerankAdjustment -= 0.05;
            rerankReasons.push("-0.05 low retention strength (<0.50)");
          }
        }

        const finalScore = clamp(preRerankScore + rerankAdjustment);

        return {
          memory,
          status,
          temporalValid,
          eligible: eligibleStatus && temporalValid,
          trace: {
            memoryId: memory.id,
            content: memory.content,
            memoryType: memory.type,
            status,
            relevanceScore: lexical,
            semanticScore: semantic,
            importanceScore: importance,
            recencyScore: recency,
            confidenceScore: confidence,
            reinforcementScore: reinforcement,
            strengthScore: strength,
            preRerankScore,
            rerankAdjustment,
            rerankReasons,
            temporalValid,
            finalScore,
            selected: false,
          } satisfies RetrievalCandidateTrace,
        };
      }),
    );

    // Capture pre-rerank ranks among eligible candidates first
    const byPreRerank = [...scoredEntries].sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return (b.trace.preRerankScore ?? 0) - (a.trace.preRerankScore ?? 0);
    });
    const preRerankRankById = new Map<string, number>();
    byPreRerank.forEach((entry, index) => {
      preRerankRankById.set(entry.memory.id, index + 1);
    });

    // Final sort after reranking
    scoredEntries.sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.trace.finalScore - a.trace.finalScore;
    });

    const limit = Math.max(0, query.limit ?? 5);
    const eligible = scoredEntries.filter((entry) => entry.eligible);
    const selected = eligible.slice(0, limit);
    const selectedIds = new Set(selected.map((entry) => entry.memory.id));

    const traces: RetrievalCandidateTrace[] = scoredEntries.map(
      (entry, index) => {
        const isSelected = selectedIds.has(entry.memory.id);
        let reason: string;

        if (!entry.temporalValid) {
          reason = asOf
            ? `Excluded: not temporally valid as of ${asOf.toISOString()}.`
            : "Excluded: outside temporal validity window.";
        } else if (!entry.eligible) {
          reason = `Excluded: memory status is ${entry.status}.`;
        } else if (isSelected) {
          reason = this.enableReranking && entry.trace.rerankAdjustment
            ? `Selected within retrieval limit (rerank ${entry.trace.rerankAdjustment > 0 ? "+" : ""}${entry.trace.rerankAdjustment.toFixed(2)}).`
            : "Selected within retrieval limit.";
        } else {
          reason = "Excluded by retrieval limit.";
        }

        return {
          ...entry.trace,
          preRerankRank: preRerankRankById.get(entry.memory.id),
          rank: index + 1,
          selected: isSelected,
          reason,
        };
      },
    );

    return {
      memories: selected.map((entry) => entry.memory),
      trace: {
        query: query.query,
        strategy,
        weights,
        ...(asOf ? { asOf } : {}),
        reranked: this.enableReranking,
        stageSummary: {
          total: candidates.length,
          temporallyValid: temporallyValidCount,
          active: activeCount,
          selected: selected.length,
        },
        candidateCount: candidates.length,
        selectedCount: selected.length,
        candidates: traces,
        durationMs: performance.now() - startedAt,
      },
    };
  }
}
