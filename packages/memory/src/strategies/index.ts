import {
  Cortex,
  type ConsolidationStrategy,
  type ContextSelectionStrategy,
  type DeduplicationStrategy,
  type ForgettingStrategy,
  type RankingStrategy,
  type SearchStrategy,
  type SelectionStrategy,
} from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { estimateTokens } from "../context";
import { BasicMemoryFormer } from "../formation";
import { LocalHashEmbedder } from "../retrieval";
import {
  HybridSearch,
  BM25Search,
  VectorSearch,
} from "./search";
import {
  CosineRanking,
  ReciprocalRankFusion,
  WeightedFusionRanker,
} from "./ranking";
import {
  MMRRetriever,
  ThresholdRetriever,
  TopKRetriever,
} from "./retrieval";
import {
  CosineDeduplicator,
  ExactHashDeduplicator,
  SemanticDeduplicator,
} from "./deduplication";
import {
  SemanticConsolidator,
  SimilarityConsolidator,
  TimeWindowConsolidator,
} from "./consolidation";
import {
  ImportanceDecayForgetter,
  LRUForgetter,
  TemporalDecayForgetter,
  TTLForgetter,
} from "./forgetting";
import {
  DiversityAwareSelector,
  RelevanceFirstSelector,
  TokenBudgetGreedySelector,
} from "./context-selection";

export interface StrategyPreset {
  id: string;
  label: string;
  searcher: SearchStrategy;
  ranker: RankingStrategy;
  retriever: SelectionStrategy;
  deduplicator?: DeduplicationStrategy;
  consolidator?: ConsolidationStrategy;
  forgetter?: ForgettingStrategy;
  contextSelector: ContextSelectionStrategy;
}

export interface StrategyComparisonRow {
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

export interface StrategyComparisonSample {
  id: string;
  observations: string[];
  query: string;
  expectedTerms: string[];
  k?: number;
  tokenBudget?: number;
}

export const DEFAULT_STRATEGY_PRESETS: StrategyPreset[] = [
  {
    id: "bm25-topk",
    label: "BM25 + Top-K + Relevance",
    searcher: new BM25Search(),
    ranker: new WeightedFusionRanker({ search: 0.7, importance: 0.15, recency: 0.1, confidence: 0.05 }),
    retriever: new TopKRetriever(),
    deduplicator: new ExactHashDeduplicator(),
    consolidator: new SimilarityConsolidator(),
    forgetter: new TTLForgetter(),
    contextSelector: new RelevanceFirstSelector(),
  },
  {
    id: "vector-threshold",
    label: "Vector + Cosine + Threshold",
    searcher: new VectorSearch(),
    ranker: new CosineRanking(),
    retriever: new ThresholdRetriever({ minScore: 0.3 }),
    deduplicator: new CosineDeduplicator(),
    consolidator: new TimeWindowConsolidator(),
    forgetter: new TemporalDecayForgetter(),
    contextSelector: new TokenBudgetGreedySelector(),
  },
  {
    id: "hybrid-rrf-mmr",
    label: "Hybrid + RRF + MMR + Diversity",
    searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
    ranker: new ReciprocalRankFusion({ k: 60 }),
    retriever: new MMRRetriever({ lambda: 0.6 }),
    deduplicator: new SemanticDeduplicator(),
    consolidator: new SemanticConsolidator(),
    forgetter: new ImportanceDecayForgetter(),
    contextSelector: new DiversityAwareSelector({ maxSimilarity: 0.82 }),
  },
];

export const DEFAULT_STRATEGY_BENCHMARK_DATASET: StrategyComparisonSample[] = [
  {
    id: "stack-pref",
    observations: [
      "I primarily use TypeScript for backend API development.",
      "We also write TypeScript for backend services.",
      "I love espresso in the morning.",
      "Our frontend deploys automatically on Vercel.",
    ],
    query: "What language is used for backend APIs?",
    expectedTerms: ["typescript"],
    k: 2,
    tokenBudget: 40,
  },
  {
    id: "pkg-manager",
    observations: [
      "I prefer pnpm for TypeScript monorepos.",
      "Always run typecheck and unit tests before shipping.",
      "I live in Bengaluru.",
    ],
    query: "preferred monorepo package manager",
    expectedTerms: ["pnpm"],
    k: 2,
    tokenBudget: 40,
  },
  {
    id: "db-choice",
    observations: [
      "Billing records live inside Postgres with pgvector enabled.",
      "Redis handles short-lived session caching.",
      "My favorite color is cobalt blue.",
    ],
    query: "database used for billing",
    expectedTerms: ["postgres"],
    k: 2,
    tokenBudget: 40,
  },
];

export async function compareStrategies(
  presets: StrategyPreset[] = DEFAULT_STRATEGY_PRESETS,
  dataset: StrategyComparisonSample[] = DEFAULT_STRATEGY_BENCHMARK_DATASET,
): Promise<{
  winnerId: string;
  rows: StrategyComparisonRow[];
}> {
  const rows: StrategyComparisonRow[] = [];

  for (const preset of presets) {
    let sumRecall = 0;
    let sumPrecision = 0;
    let sumMrr = 0;
    let sumLatency = 0;
    let sumTokens = 0;
    let sumCtxSize = 0;

    for (const sample of dataset) {
      const store = new InMemoryStore();
      const traceStore = new InMemoryTraceStore();
      const embedder = new LocalHashEmbedder(128);
      const cortex = new Cortex({
        store,
        former: new BasicMemoryFormer(),
        searcher: preset.searcher,
        ranker: preset.ranker,
        retriever: preset.retriever,
        deduplicator: preset.deduplicator,
        consolidator: preset.consolidator,
        forgetter: preset.forgetter,
        contextSelector: preset.contextSelector,
        embedder,
        traceStore,
      });

      const scope = { namespace: "bench", userId: sample.id };
      for (const obs of sample.observations) {
        await cortex.remember({ content: obs, scope });
      }

      const k = sample.k ?? 3;
      const recalled = await cortex.recall({ query: sample.query, scope, limit: k });
      sumLatency += recalled.trace.durationMs;

      const selectedTexts = recalled.memories.map((m) => m.content.toLowerCase());
      const hits = sample.expectedTerms.filter((term) =>
        selectedTexts.some((txt) => txt.includes(term.toLowerCase())),
      ).length;
      sumRecall += hits / Math.max(1, sample.expectedTerms.length);
      sumPrecision +=
        recalled.memories.length > 0
          ? recalled.memories.filter((m) =>
              sample.expectedTerms.some((t) =>
                m.content.toLowerCase().includes(t.toLowerCase()),
              ),
            ).length / recalled.memories.length
          : 0;

      const firstRank = recalled.memories.findIndex((m) =>
        sample.expectedTerms.some((t) =>
          m.content.toLowerCase().includes(t.toLowerCase()),
        ),
      );
      sumMrr += firstRank >= 0 ? 1 / (firstRank + 1) : 0;

      const ctxRes = await cortex.selectContext(
        sample.query,
        recalled.memories,
        sample.tokenBudget ?? 48,
      );
      sumTokens += ctxRes.tokensUsed;
      sumCtxSize +=
        ctxRes.selected.length > 0
          ? ctxRes.selected.reduce((s, h) => s + estimateTokens(h.memory.content), 0)
          : 0;
    }

    const n = Math.max(1, dataset.length);
    rows.push({
      id: preset.id,
      label: preset.label,
      strategies: {
        search: preset.searcher.name,
        ranking: preset.ranker.name,
        retrieval: preset.retriever.name,
        deduplication: preset.deduplicator?.name ?? "exact-hash",
        consolidation: preset.consolidator?.name ?? "none",
        forgetting: preset.forgetter?.name ?? "none",
        context: preset.contextSelector.name,
      },
      recallAtK: sumRecall / n,
      precisionAtK: sumPrecision / n,
      mrr: sumMrr / n,
      avgLatencyMs: sumLatency / n,
      avgTokensUsed: Math.round(sumTokens / n),
      avgContextSize: Math.round(sumCtxSize / n),
      sampleCount: dataset.length,
    });
  }

  const sorted = [...rows].sort(
    (a, b) =>
      b.mrr - a.mrr ||
      b.recallAtK - a.recallAtK ||
      a.avgLatencyMs - b.avgLatencyMs,
  );
  return {
    winnerId: sorted[0]?.id ?? "",
    rows,
  };
}

export {
  CustomConflictResolver,
  KeepBothResolver,
  PreferHighConfidenceResolver,
  PreferRecentResolver,
  SupersedeOldResolver,
} from "./conflict";

export {
  BM25Search,
  CosineDeduplicator,
  CosineRanking,
  DiversityAwareSelector,
  ExactHashDeduplicator,
  HybridSearch,
  ImportanceDecayForgetter,
  LRUForgetter,
  MMRRetriever,
  ReciprocalRankFusion,
  RelevanceFirstSelector,
  SemanticConsolidator,
  SemanticDeduplicator,
  SimilarityConsolidator,
  TemporalDecayForgetter,
  ThresholdRetriever,
  TimeWindowConsolidator,
  TokenBudgetGreedySelector,
  TopKRetriever,
  TTLForgetter,
  VectorSearch,
  WeightedFusionRanker,
};
