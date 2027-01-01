<p align="center">
  <a href="https://cortex.abhilov.me">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-memory</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-memory"><img src="https://img.shields.io/npm/v/@abhilov/cortex-memory?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex.abhilov.me"><img src="https://img.shields.io/badge/docs-cortex.abhilov.me-0562ef" alt="Documentation" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Complete observable memory, lifecycle, context, diagnostics, evaluation, strategy plugins, middleware, and telemetry engines for **Cortex**.

**Docs:** [cortex-three-livid.vercel.app](https://cortex.abhilov.me) · **Designing Memory:** [/docs/designing-memory](https://cortex.abhilov.me/docs/designing-memory) · **Evals:** [/docs/evaluations](https://cortex.abhilov.me/docs/evaluations)

```mermaid
flowchart LR
  subgraph Remember["Remember Pipeline"]
    R1["Input"] --> R2["Extract"] --> R3["Classify"] --> R4["Dedup"] --> R5["Conflict"] --> R6["Store"] --> R7["Index"]
  end
  subgraph Recall["Recall Pipeline"]
    Q1["Query"] --> Q2["Process"] --> Q3["Candidates"] --> Q4["Retrieve"] --> Q5["Rank"] --> Q6["Filter"] --> Q7["Context"]
  end
  subgraph Loop["Observability Loop"]
    L1["Trace"] --> L2["Replay"] --> L3["Evaluate"] --> L4["Optimize"]
  end
```

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-storage @abhilov/cortex-memory
# or: npm install @abhilov/cortex-core @abhilov/cortex-storage @abhilov/cortex-memory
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
| Replay Debugger | `replayRetrieval`, `buildReplaySpec` (non-mutating snapshot replay with rank shifts and metric deltas) |
| Benchmarking & Auto-Tuning | `NAMED_BENCHMARK_PIPELINES`, `benchmarkPipelines`, `optimizePipeline`, `CortexEvaluator` |
| Evals & Experiments | `DEFAULT_EVAL_CASES`, `runEvalSuite`, `runExperiment`, `checkRegression` |

## OpenTelemetry OTLP Trace Sink

Forward every Cortex operation (`formation`, `storage`, `lifecycle`, `retrieval`, `context`, `model_call`) to Jaeger, Grafana Tempo, Honeycomb, or Langfuse with zero external dependencies:

```ts
import { createOtlpTraceSink } from "@abhilov/cortex-memory";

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
import { ContextEngine, createCortexTurnRunner } from "@abhilov/cortex-memory";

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
