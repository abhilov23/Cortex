<p align="center">
  <a href="https://cortex-three-livid.vercel.app">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@cortex/core</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@cortex/core"><img src="https://img.shields.io/npm/v/@cortex/core?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app"><img src="https://img.shields.io/badge/docs-cortex--three--livid.vercel.app-0562ef" alt="Documentation" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency contracts, runtime orchestrator, conflict detection, resilience helpers, redaction, and trace statistics for the **Cortex** observable memory framework.

**Docs:** [cortex-three-livid.vercel.app](https://cortex-three-livid.vercel.app) · **API Reference:** [/docs/reference](https://cortex-three-livid.vercel.app/docs/reference) · **Repo:** [github.com/abhilov23/Cortex](https://github.com/abhilov23/Cortex)

```text
  Your Agent / App
         │
         ▼
  ┌─────────────────────────┐
  │  @cortex/core  (0 deps) │ ◄── Cortex runtime, contracts, hooks, traces
  └─────────────────────────┘
         ▲            ▲
   ┌─────┴────┐ ┌─────┴────────────┐
   │ @cortex/ │ │ @cortex/memory   │  (@cortex/mcp, @cortex/studio,
   │ storage  │ │ & adapters       │   @cortex/adapter-*)
   └──────────┘ └──────────────────┘
```

## Install

```bash
pnpm add @cortex/core
# or: npm install @cortex/core
```

## Subpath Exports

| Import Path | Contents |
|---|---|
| `@cortex/core` | Full public API barrel |
| `@cortex/core/runtime` | `Cortex`, `CortexOptions`, `RememberResult`, `RecallResult` (`remember`, `recall`, `forget`, `memory.history`, `memory.at`, `defineMemory`, `consolidate`, `forgetStale`, `selectContext`, `evals.compare`, `optimize`) |
| `@cortex/core/representation` | `Memory`, `MemoryScope` (`organizationId`, `applicationId`, `namespace`, `userId`, `agentId`, `sessionId`), `MemoryType`, `MemoryStatus` (8 explicit states), `MemoryProvenance`, `MemoryHistoryEntry` |
| `@cortex/core/formation` | `MemoryFormer`, `MemoryCandidate`, `FormationTrace`, `detectPotentialConflict` |
| `@cortex/core/storage` | `MemoryStore`, `VectorStore`, `TraceStore`, `MemoryQuery` |
| `@cortex/core/retrieval` | `Retriever`, `RetrievalQuery` (incl. `scopes[]`), `RetrievalResult`, `RetrievalTrace`, `RetrievalCandidateTrace` (incl. `rerankScore`, `strategy`), `RetrievalStrategy` |
| `@cortex/core/context` | `ContextBuilder`, `ContextEngineTrace`, `ContextItem` |
| `@cortex/core/providers` | `LLMProvider`, `EmbeddingProvider`, `withTimeout`, `withRetry`, `CortexProviderError` |
| `@cortex/core/observability` | `TraceRecord`, `TraceConfigurationSnapshot`, `TraceSink`, `TraceFilter`, `aggregateTraceStats`, `redactSensitiveText` |
| `@cortex/core/strategies` | `SearchStrategy` (`Searcher`), `RankingStrategy` (`Ranker`), `SelectionStrategy`, `DeduplicationStrategy`, `ConsolidationStrategy` (`Consolidator`), `ConflictResolverStrategy` (`ConflictResolver`), `ForgettingStrategy` (`DecayStrategy`), `ContextSelectionStrategy` (`ContextSelector`), `EvaluatorStrategy` (`Evaluator`), `Tracer`, `MemoryHooks`, `TypedMemoryDefinition`, `EvalCompare*`, `Optimize*`, `StrategyStageTrace` |

## Usage

```ts
import { Cortex, redactSensitiveText } from "@cortex/core";
import { InMemoryStore, InMemoryTraceStore } from "@cortex/storage";
import { BasicMemoryFormer, HybridRetriever, LocalHashEmbedder } from "@cortex/memory";

const store = new InMemoryStore();
const traceStore = new InMemoryTraceStore();
const embedder = new LocalHashEmbedder(128);

const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store, embedder }),
  embedder,
  traceStore,
  redactor: redactSensitiveText,
});

const saved = await cortex.remember({
  content: "I prefer TypeScript and pnpm for backend services.",
  scope: { namespace: "app", userId: "user_1" },
  correlationId: "req_01",
});

const recalled = await cortex.recall({
  query: "server programming stack",
  scope: { namespace: "app", userId: "user_1" },
  strategy: "hybrid",
  limit: 5,
});

console.log(saved.trace, recalled.trace);
await cortex.forget(saved.memories[0]!.id);
```

## License

MIT
