# `@cortex/memory`

Complete observable memory, lifecycle, context, diagnostics, evaluation, middleware, and telemetry engines for **Cortex**.

## Install

```bash
pnpm add @cortex/core @cortex/storage @cortex/memory
```

## Key Modules

| Module | Exports |
|---|---|
| Formation | `BasicMemoryFormer` |
| Retrieval | `BasicRetriever`, `HybridRetriever`, `LocalHashEmbedder`, `CachedEmbedder` |
| Lifecycle | `MemoryLifecycle`, `MemoryConsolidator`, `MemoryDecayEngine` |
| Context | `BasicContextBuilder`, `ContextEngine` |
| Diagnostics | `diagnosePipelineFailure` (7-stage root-cause analysis) |
| Privacy & Governance | `MemoryGovernance` (export, purge, retention) |
| Runtime & Sinks | `AsyncMemoryQueue`, `createCortexTurnRunner`, `createJsonlTraceSink`, `createWebhookTraceSink`, `createOtlpTraceSink` |
| Strategy Plugins | Search (`BM25Search`, `VectorSearch`, `HybridSearch`), Ranking (`CosineRanking`, `WeightedFusionRanker`, `ReciprocalRankFusion`), Retrieval (`TopKRetriever`, `ThresholdRetriever`, `MMRRetriever`), Dedup (`ExactHashDeduplicator`, `CosineDeduplicator`, `SemanticDeduplicator`), Conflict Resolution (`KeepBothResolver`, `SupersedeOldResolver`, `PreferRecentResolver`, `PreferHighConfidenceResolver`, `CustomConflictResolver`), Consolidation (`SimilarityConsolidator`, `SemanticConsolidator`, `TimeWindowConsolidator`), Forgetting (`TTLForgetter`, `LRUForgetter`, `ImportanceDecayForgetter`, `TemporalDecayForgetter`), Context (`RelevanceFirstSelector`, `TokenBudgetGreedySelector`, `DiversityAwareSelector`), `compareStrategies` |
| Replay Debugger | `replayRetrieval`, `buildReplaySpec` (non-mutating isolated snapshot replay with rank shifts and metric deltas) |
| Benchmarking & Auto-Tuning | `NAMED_BENCHMARK_PIPELINES`, `benchmarkPipelines`, `optimizePipeline`, `CortexEvaluator` |
| Evals & Experiments | `DEFAULT_EVAL_CASES`, `runEvalSuite`, `runExperiment`, `checkRegression` |

## OpenTelemetry OTLP Trace Sink

Forward every Cortex operation (`formation`, `storage`, `lifecycle`, `retrieval`, `context`, `model_call`) to Jaeger, Grafana Tempo, Honeycomb, or Langfuse with zero external dependencies:

```ts
import { createOtlpTraceSink } from "@cortex/memory";

traceStore.addSink(
  createOtlpTraceSink({
    endpoint: "http://localhost:4318/v1/traces",
    serviceName: "my-agent",
  }),
);
```

## Turn-Runner Middleware

Wrap any chat API or agent loop so retrieval, context, formation, and model calls share one `correlationId`:

```ts
import { ContextEngine, createCortexTurnRunner } from "@cortex/memory";

const runner = createCortexTurnRunner({
  cortex,
  contextEngine: new ContextEngine({ embedder, traceStore }),
  traceStore,
  defaultTokenBudget: 240,
});

const pre = await runner.beforeTurn({
  query: userMessage,
  scope: { namespace: "app", userId: "user_1" },
  systemPrompt: "Be concise.",
});

// Call your LLM with pre.prompt, then:
await runner.afterTurn({
  correlationId: pre.correlationId,
  scope: { namespace: "app", userId: "user_1" },
  userMessage,
  provider: "openai",
  model: "gpt-4o-mini",
  promptTokens: pre.context.trace.tokensUsed,
  completionTokens: 24,
  latencyMs: 180,
});
```

## License

MIT
