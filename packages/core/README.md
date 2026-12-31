# `@cortex/core`

Zero-dependency contracts, runtime orchestrator, conflict detection, resilience helpers, redaction, and trace statistics for the **Cortex** observable memory framework.

## Install

```bash
pnpm add @cortex/core
```

## Subpath Exports

| Import Path | Contents |
|---|---|
| `@cortex/core` | Full public API barrel |
| `@cortex/core/runtime` | `Cortex`, `CortexOptions`, `RememberResult`, `RecallResult` |
| `@cortex/core/representation` | `Memory`, `MemoryScope`, `MemoryType`, `MemoryStatus`, `MemoryProvenance`, `MemoryHistoryEntry` |
| `@cortex/core/formation` | `MemoryFormer`, `MemoryCandidate`, `FormationTrace`, `detectPotentialConflict` |
| `@cortex/core/storage` | `MemoryStore`, `VectorStore`, `TraceStore`, `MemoryQuery` |
| `@cortex/core/retrieval` | `Retriever`, `RetrievalQuery`, `RetrievalResult`, `RetrievalTrace`, `RetrievalStrategy` |
| `@cortex/core/context` | `ContextBuilder`, `ContextEngineTrace`, `ContextItem` |
| `@cortex/core/providers` | `LLMProvider`, `EmbeddingProvider`, `withTimeout`, `withRetry`, `CortexProviderError` |
| `@cortex/core/observability` | `TraceRecord`, `TraceSink`, `TraceFilter`, `aggregateTraceStats`, `redactSensitiveText` |
| `@cortex/core/strategies` | `SearchStrategy`, `RankingStrategy`, `SelectionStrategy`, `DeduplicationStrategy`, `ConsolidationStrategy`, `ForgettingStrategy`, `ContextSelectionStrategy`, `StrategyStageTrace` |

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
