# `@cortex/storage`

Built-in in-memory adapters implementing the `MemoryStore`, `TraceStore` (with observer sinks), and `VectorStore` contracts from `@cortex/core`.

## Install

```bash
pnpm add @cortex/core @cortex/storage
```

## Exports

- `InMemoryStore` — hierarchical scope (`organizationId`, `applicationId`, `namespace`, `userId`, `agentId`, `sessionId`), type-, status-, source-, time-, and metadata-filtered CRUD store.
- `InMemoryTraceStore` — structured trace store supporting `addSink(sink)` observers (sink errors never break the runtime).
- `InMemoryVectorStore` — cosine-similarity vector store implementing `upsert`, `query`, and `delete`.

## Usage

```ts
import { InMemoryStore, InMemoryTraceStore, InMemoryVectorStore } from "@cortex/storage";
import { createJsonlTraceSink } from "@cortex/memory";

const store = new InMemoryStore();
const traceStore = new InMemoryTraceStore();
traceStore.addSink(createJsonlTraceSink());

const vectors = new InMemoryVectorStore();
await vectors.upsert("mem_1", [0.1, 0.9, 0.2], { userId: "user_1" });
const hits = await vectors.query([0.1, 0.85, 0.25], 5, { userId: "user_1" });
```

For durable persistence, swap in `@cortex/adapter-sqlite` (WAL SQLite) or `@cortex/adapter-postgres` (`pgvector`).

## License

MIT
