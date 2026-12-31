# `@cortex/adapter-sqlite`

Zero-dependency SQLite WAL storage adapter for **Cortex** using Node's built-in `node:sqlite` module (**Node.js >= 22.5**).

## Install

```bash
pnpm add @cortex/core @cortex/adapter-sqlite
```

## Exports

- `SqliteMemoryStore` — WAL-mode `MemoryStore` implementation storing full provenance, history, conflicts, TTL, and metadata.
- `SqliteTraceStore` — WAL-mode `TraceStore` implementation with filtering by kind, scope, and `correlationId`.

## Usage

```ts
import { Cortex } from "@cortex/core";
import { BasicMemoryFormer, HybridRetriever, LocalHashEmbedder } from "@cortex/memory";
import { SqliteMemoryStore, SqliteTraceStore } from "@cortex/adapter-sqlite";

const store = new SqliteMemoryStore("./cortex.db");
const traceStore = new SqliteTraceStore("./cortex.db");

const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store, embedder: new LocalHashEmbedder(128) }),
  traceStore,
});
```

Pair with `npx cortex studio --sqlite ./cortex.db` to inspect SQLite memories and traces live (Studio watches `-wal` and `-shm` sidecars for instant SSE updates).

## License

MIT
