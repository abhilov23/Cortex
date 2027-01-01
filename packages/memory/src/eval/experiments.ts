import {
  Cortex,
  type RetrievalStrategy,
  type RetrievalWeights,
} from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicContextBuilder } from "../context";
import { BasicMemoryFormer } from "../formation";
import {
  BasicRetriever,
  HybridRetriever,
  LocalHashEmbedder,
} from "../retrieval";
import { contextRecall, contextUtilization, mrr, precisionAtK, recallAtK } from "./metrics";

export interface ExperimentSample {
  id: string;
  observations: string[];
  query: string;
  expectedTerms: string[];
  k: number;
  tokenBudget: number;
}

export interface ExperimentVariant {
  id: string;
  label: string;
  strategy: RetrievalStrategy;
  enableReranking?: boolean;
  weights?: Partial<RetrievalWeights>;
  deduplicate?: boolean;
  compress?: boolean;
  estimatedCostPer1kTokensUsd?: number;
}

export interface VariantMetrics {
  variant: ExperimentVariant;
  precisionAtK: number;
  recallAtK: number;
  mrr: number;
  contextRecall: number;
  contextUtilization: number;
  avgLatencyMs: number;
  totalTokensUsed: number;
  totalTokensSaved: number;
  estimatedCostUsd: number;
}

export interface ExperimentReport {
  id: string;
  name: string;
  ranAt: string;
  sampleCount: number;
  variants: VariantMetrics[];
  winnerId: string;
}

export interface RegressionCheck {
  passed: boolean;
  metric: string;
  baseline: number;
  candidate: number;
  delta: number;
  maxAllowedDrop: number;
  reason: string;
}

export const DEFAULT_EXPERIMENT_DATASET: ExperimentSample[] = [
  {
    id: "backend-paraphrase",
    observations: [
      "I strongly prefer dark roast coffee every morning.",
      "I use TypeScript for backend development.",
      "I strictly always wear blue shirts on Fridays.",
    ],
    query: "server programming stack",
    expectedTerms: ["typescript"],
    k: 1,
    tokenBudget: 40,
  },
  {
    id: "deploy-workflow",
    observations: [
      "I strongly prefer writing notes in markdown files.",
      "Always run tests and typechecks before deploying production services.",
      "I strictly always prefer morning walks before work.",
    ],
    query: "release checklist before shipping",
    expectedTerms: ["tests", "typechecks"],
    k: 1,
    tokenBudget: 60,
  },
  {
    id: "database-stack",
    observations: [
      "I strongly prefer quiet mechanical keyboards at home.",
      "We use Postgres for primary transactional storage.",
      "I strictly always schedule calls after noon.",
    ],
    query: "sql db storage engine",
    expectedTerms: ["postgres"],
    k: 1,
    tokenBudget: 40,
  },
];

export const DEFAULT_EXPERIMENT_VARIANTS: ExperimentVariant[] = [
  {
    id: "lexical-baseline",
    label: "Lexical Baseline",
    strategy: "lexical",
    enableReranking: false,
    deduplicate: false,
    compress: false,
    estimatedCostPer1kTokensUsd: 0.002,
  },
  {
    id: "semantic-only",
    label: "Semantic Only",
    strategy: "semantic",
    enableReranking: true,
    deduplicate: true,
    compress: false,
    estimatedCostPer1kTokensUsd: 0.002,
  },
  {
    id: "hybrid-rerank",
    label: "Hybrid + Rerank + Compress",
    strategy: "hybrid",
    enableReranking: true,
    deduplicate: true,
    compress: true,
    estimatedCostPer1kTokensUsd: 0.002,
  },
];

export async function runExperiment(params: {
  name: string;
  dataset?: ExperimentSample[];
  variants?: ExperimentVariant[];
}): Promise<ExperimentReport> {
  const dataset = params.dataset ?? DEFAULT_EXPERIMENT_DATASET;
  const variants = params.variants ?? DEFAULT_EXPERIMENT_VARIANTS;
  const variantMetrics: VariantMetrics[] = [];

  for (const variant of variants) {
    let sumP = 0;
    let sumR = 0;
    let sumMrr = 0;
    let sumCtxRecall = 0;
    let sumCtxUtil = 0;
    let sumLatency = 0;
    let totalTokensUsed = 0;
    let totalTokensSaved = 0;

    for (const sample of dataset) {
      const store = new InMemoryStore();
      const traceStore = new InMemoryTraceStore();
      const embedder = new LocalHashEmbedder();
      const retriever =
        variant.strategy === "lexical" && variant.enableReranking === false
          ? new BasicRetriever(store)
          : new HybridRetriever({
              store,
              embedder,
              strategy: variant.strategy,
              weights: variant.weights,
              enableReranking: variant.enableReranking ?? true,
            });
      const builder = new BasicContextBuilder({
        store,
        retriever,
        embedder,
        traceStore,
      });
      const cortex = new Cortex({
        store,
        former: new BasicMemoryFormer(),
        retriever,
        embedder,
        traceStore,
      });

      const scope = { userId: "exp_user" };
      for (const obs of sample.observations) {
        await cortex.remember({ content: obs, scope });
      }

      const start = performance.now();
      const recalled = await cortex.recall({
        query: sample.query,
        scope,
        limit: sample.k,
        strategy: variant.strategy,
      });
      const built = await builder.build({
        query: sample.query,
        scope,
        maxMemories: sample.k,
        tokenBudget: sample.tokenBudget,
        strategy: variant.strategy,
        deduplicate: variant.deduplicate ?? true,
        compress: variant.compress ?? false,
      });
      sumLatency += performance.now() - start;

      const allStored = await store.list({ userId: "exp_user" });
      const expectedIds = allStored
        .filter((m) =>
          sample.expectedTerms.every((t) =>
            m.content.toLowerCase().includes(t.toLowerCase()),
          ),
        )
        .map((m) => m.id);
      const retrievedIds = recalled.memories.map((m) => m.id);

      sumP += precisionAtK(retrievedIds, expectedIds, sample.k);
      sumR += recallAtK(retrievedIds, expectedIds, sample.k);
      sumMrr += mrr(retrievedIds, expectedIds);
      sumCtxRecall += contextRecall(built.text, sample.expectedTerms);
      sumCtxUtil += contextUtilization(built.trace.tokensUsed, sample.tokenBudget);
      totalTokensUsed += built.trace.tokensUsed;
      totalTokensSaved += built.trace.tokensSaved ?? 0;
    }

    const n = Math.max(1, dataset.length);
    const rate = variant.estimatedCostPer1kTokensUsd ?? 0.002;
    variantMetrics.push({
      variant,
      precisionAtK: sumP / n,
      recallAtK: sumR / n,
      mrr: sumMrr / n,
      contextRecall: sumCtxRecall / n,
      contextUtilization: sumCtxUtil / n,
      avgLatencyMs: sumLatency / n,
      totalTokensUsed,
      totalTokensSaved,
      estimatedCostUsd: (totalTokensUsed / 1000) * rate,
    });
  }

  const ranked = [...variantMetrics].sort((a, b) => {
    if (b.mrr !== a.mrr) return b.mrr - a.mrr;
    if (b.contextRecall !== a.contextRecall) {
      return b.contextRecall - a.contextRecall;
    }
    return a.totalTokensUsed - b.totalTokensUsed;
  });

  return {
    id: `exp_${Date.now()}`,
    name: params.name,
    ranAt: new Date().toISOString(),
    sampleCount: dataset.length,
    variants: variantMetrics,
    winnerId: ranked[0]?.variant.id ?? "",
  };
}

export function checkRegression(
  baselineValue: number,
  candidateValue: number,
  metric: string,
  maxAllowedDrop = 0.05,
): RegressionCheck {
  const delta = candidateValue - baselineValue;
  const passed = delta >= -Math.abs(maxAllowedDrop);
  return {
    passed,
    metric,
    baseline: baselineValue,
    candidate: candidateValue,
    delta,
    maxAllowedDrop,
    reason: passed
      ? `${metric} change (${delta >= 0 ? "+" : ""}${delta.toFixed(3)}) is within allowed drop (-${maxAllowedDrop.toFixed(3)}).`
      : `Regression detected on ${metric}: dropped by ${Math.abs(delta).toFixed(3)} (max allowed ${maxAllowedDrop.toFixed(3)}).`,
  };
}
