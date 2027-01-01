<p align="center">
  <a href="https://cortex-three-livid.vercel.app">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-storage</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-storage"><img src="https://img.shields.io/npm/v/@abhilov/cortex-storage?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app"><img src="https://img.shields.io/badge/docs-cortex--three--livid.vercel.app-0562ef" alt="Documentation" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Built-in in-memory adapters implementing the `MemoryStore`, `TraceStore` (with observer sinks), and `VectorStore` contracts from `@abhilov/cortex-core`.

**Docs:** [cortex-three-livid.vercel.app](https://cortex-three-livid.vercel.app) · **Architecture:** [/docs/architecture](https://cortex-three-livid.vercel.app/docs/architecture) · **Repo:** [github.com/abhilov23/Cortex](https://github.com/abhilov23/Cortex)

```text
  @abhilov/cortex-core contracts
         ├── MemoryStore   ──► InMemoryStore       (6-level scope filtering)
         ├── TraceStore    ──► InMemoryTraceStore  (live sink fan-out)
         └── VectorStore   ──► InMemoryVectorStore (cosine similarity)
```

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-storage
# or: npm install @abhilov/cortex-core @abhilov/cortex-storage
```

## Exports

- `InMemoryStore` — hierarchical scope (`organizationId`, `applicationId`, `namespace`, `userId`, `agentId`, `sessionId`), type-, status-, source-, time-, and metadata-filtered CRUD store.
- `InMemoryTraceStore` — structured trace store supporting `addSink(sink)` observers (sink errors never break the runtime).
- `InMemoryVectorStore` — cosine-similarity vector store implementing `upsert`, `query`, and `delete`.

## Usage

```ts
import { InMemoryStore, InMemoryTraceStore, InMemoryVectorStore } from "@abhilov/cortex-storage";
import { createJsonlTraceSink } from "@abhilov/cortex-memory";

const store = new InMemoryStore();
const traceStore = new InMemoryTraceStore();
traceStore.addSink(createJsonlTraceSink());

const vectors = new InMemoryVectorStore();
await vectors.upsert("mem_1", [0.1, 0.9, 0.2], { userId: "user_1" });
const hits = await vectors.query([0.1, 0.85, 0.25], 5, { userId: "user_1" });
```

For durable persistence, swap in `@abhilov/cortex-adapter-sqlite` (WAL SQLite) or `@abhilov/cortex-adapter-postgres` (`pgvector`).

## License

MIT
