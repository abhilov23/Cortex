import type {
  EvalCompareRequest,
  EvalCompareResult,
  EvaluatorStrategy,
  OptimizeRecommendation,
  OptimizeRequest,
} from "@abhilov/cortex-core";
import {
  BM25Search,
  compareStrategies,
  CosineRanking,
  DEFAULT_STRATEGY_BENCHMARK_DATASET,
  DiversityAwareSelector,
  HybridSearch,
  MMRRetriever,
  ReciprocalRankFusion,
  RelevanceFirstSelector,
  ThresholdRetriever,
  TopKRetriever,
  VectorSearch,
  WeightedFusionRanker,
  type StrategyComparisonSample,
  type StrategyPreset,
} from "../strategies";

export const NAMED_BENCHMARK_PIPELINES: Record<string, StrategyPreset> = {
  bm25: {
    id: "bm25",
    label: "BM25",
    searcher: new BM25Search(),
    ranker: new WeightedFusionRanker({ search: 0.75, importance: 0.15, recency: 0.05, confidence: 0.05 }),
    retriever: new TopKRetriever(),
    contextSelector: new RelevanceFirstSelector(),
  },
  vector: {
    id: "vector",
    label: "Vector",
    searcher: new VectorSearch(),
    ranker: new CosineRanking(),
    retriever: new TopKRetriever(),
    contextSelector: new RelevanceFirstSelector(),
  },
  hybrid: {
    id: "hybrid",
    label: "Hybrid",
    searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
    ranker: new ReciprocalRankFusion({ k: 60 }),
    retriever: new TopKRetriever(),
    contextSelector: new RelevanceFirstSelector(),
  },
  "hybrid-mmr": {
    id: "hybrid-mmr",
    label: "Hybrid + MMR",
    searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
    ranker: new ReciprocalRankFusion({ k: 60 }),
    retriever: new MMRRetriever({ lambda: 0.64 }),
    contextSelector: new DiversityAwareSelector({ maxSimilarity: 0.85 }),
  },
  "hybrid-threshold": {
    id: "hybrid-threshold",
    label: "Hybrid + Threshold",
    searcher: new HybridSearch({ semanticWeight: 0.65, keywordWeight: 0.35 }),
    ranker: new WeightedFusionRanker(),
    retriever: new ThresholdRetriever({ minScore: 0.3 }),
    contextSelector: new RelevanceFirstSelector(),
  },
};

function parseLimitNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = /([0-9]+(?:\.[0-9]+)?)/.exec(raw);
  return match ? Number(match[1]) : null;
}

export async function benchmarkPipelines(
  pipelineNames: string[] = ["bm25", "vector", "hybrid", "hybrid-mmr"],
  dataset: StrategyComparisonSample[] = DEFAULT_STRATEGY_BENCHMARK_DATASET,
): Promise<EvalCompareResult> {
  const presets: StrategyPreset[] = [];
  for (const name of pipelineNames) {
    const preset = NAMED_BENCHMARK_PIPELINES[name];
    if (preset) presets.push(preset);
  }
  const chosen =
    presets.length > 0 ? presets : Object.values(NAMED_BENCHMARK_PIPELINES).slice(0, 4);
  return compareStrategies(chosen, dataset);
}

export async function optimizePipeline(
  request: OptimizeRequest = {},
): Promise<OptimizeRecommendation> {
  const dataset = (
    Array.isArray(request.dataset) && request.dataset.length > 0
      ? request.dataset
      : DEFAULT_STRATEGY_BENCHMARK_DATASET
  ) as StrategyComparisonSample[];

  const maxLatencyMs = parseLimitNumber(request.objective?.latency);
  const maxContextTokens = parseLimitNumber(request.objective?.contextTokens);

  const searchGrid: Array<{ id: string; vecW: number; bm25W: number; mk: () => StrategyPreset["searcher"] }> = [
    { id: "bm25", vecW: 0, bm25W: 1, mk: () => new BM25Search() },
    { id: "vector", vecW: 1, bm25W: 0, mk: () => new VectorSearch() },
    { id: "hybrid", vecW: 0.5, bm25W: 0.5, mk: () => new HybridSearch({ semanticWeight: 0.5, keywordWeight: 0.5 }) },
    { id: "hybrid", vecW: 0.72, bm25W: 0.28, mk: () => new HybridSearch({ semanticWeight: 0.72, keywordWeight: 0.28 }) },
  ];

  const rankerGrid: Array<{ id: string; mk: () => StrategyPreset["ranker"] }> = [
    { id: "weighted", mk: () => new WeightedFusionRanker() },
    { id: "rrf", mk: () => new ReciprocalRankFusion({ k: 60 }) },
  ];

  const retrieverGrid: Array<{ id: string; lambda?: number; mk: () => StrategyPreset["retriever"] }> = [
    { id: "top-k", mk: () => new TopKRetriever() },
    { id: "mmr", lambda: 0.64, mk: () => new MMRRetriever({ lambda: 0.64 }) },
  ];

  const candidatesMeta: Array<{
    search: string;
    vectorWeight: number;
    bm25Weight: number;
    ranker: string;
    retriever: string;
    mmrLambda?: number;
    topK: number;
    preset: StrategyPreset;
  }> = [];

  for (const s of searchGrid) {
    for (const r of rankerGrid) {
      for (const ret of retrieverGrid) {
        const label = `${s.id}(${s.vecW}/${s.bm25W}) + ${r.id} + ${ret.id}${ret.lambda !== undefined ? `(${ret.lambda})` : ""}`;
        candidatesMeta.push({
          search: s.id,
          vectorWeight: s.vecW,
          bm25Weight: s.bm25W,
          ranker: r.id,
          retriever: ret.id,
          ...(ret.lambda !== undefined ? { mmrLambda: ret.lambda } : {}),
          topK: 4,
          preset: {
            id: label,
            label,
            searcher: s.mk(),
            ranker: r.mk(),
            retriever: ret.mk(),
            contextSelector:
              ret.id === "mmr"
                ? new DiversityAwareSelector({ maxSimilarity: 0.85 })
                : new RelevanceFirstSelector(),
          },
        });
      }
    }
  }

  const compared = await compareStrategies(
    candidatesMeta.map((c) => c.preset),
    dataset,
  );

  const scored = compared.rows.map((row, idx) => {
    const meta = candidatesMeta[idx]!;
    const latencyOk = maxLatencyMs === null || row.avgLatencyMs <= maxLatencyMs;
    const tokensOk =
      maxContextTokens === null || row.avgTokensUsed <= maxContextTokens;
    return {
      meta,
      row,
      meetsConstraints: latencyOk && tokensOk,
    };
  });

  const feasible = scored.filter((x) => x.meetsConstraints);
  const pool = feasible.length > 0 ? feasible : scored;
  pool.sort(
    (a, b) =>
      b.row.recallAtK - a.row.recallAtK ||
      b.row.mrr - a.row.mrr ||
      a.row.avgLatencyMs - b.row.avgLatencyMs,
  );
  const best = pool[0]!;

  return {
    recommended: {
      search: best.meta.search,
      vectorWeight: best.meta.vectorWeight,
      bm25Weight: best.meta.bm25Weight,
      retriever: best.meta.retriever,
      ...(best.meta.mmrLambda !== undefined
        ? { mmrLambda: best.meta.mmrLambda }
        : {}),
      ranker: best.meta.ranker,
      topK: best.meta.topK,
    },
    metrics: {
      recallAtK: best.row.recallAtK,
      precisionAtK: best.row.precisionAtK,
      mrr: best.row.mrr,
      avgLatencyMs: best.row.avgLatencyMs,
      avgTokensUsed: best.row.avgTokensUsed,
    },
    evaluatedCount: scored.length,
    explanation:
      feasible.length > 0
        ? `Evaluated ${scored.length} pipeline combinations; ${feasible.length} met objective constraints. Picked highest Recall@K / MRR (${best.meta.preset.label}). No production config was mutated.`
        : `Evaluated ${scored.length} combinations; none strictly met all constraints, so returned the best Recall@K / MRR tradeoff (${best.meta.preset.label}).`,
    candidates: scored.map((s) => ({
      label: s.meta.preset.label,
      recallAtK: s.row.recallAtK,
      mrr: s.row.mrr,
      avgLatencyMs: s.row.avgLatencyMs,
      avgTokensUsed: s.row.avgTokensUsed,
      meetsConstraints: s.meetsConstraints,
    })),
  };
}

export class CortexEvaluator implements EvaluatorStrategy {
  readonly name = "cortex-evaluator";
  readonly config: Readonly<Record<string, unknown>> = {};

  async compare(request: EvalCompareRequest = {}): Promise<EvalCompareResult> {
    const dataset =
      Array.isArray(request.dataset) && request.dataset.length > 0
        ? (request.dataset as StrategyComparisonSample[])
        : DEFAULT_STRATEGY_BENCHMARK_DATASET;
    return benchmarkPipelines(request.pipelines, dataset);
  }

  async optimize(request: OptimizeRequest = {}): Promise<OptimizeRecommendation> {
    return optimizePipeline(request);
  }
}
