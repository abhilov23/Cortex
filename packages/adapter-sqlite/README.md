<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@cortex/adapter-sqlite</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@cortex/adapter-sqlite"><img src="https://img.shields.io/npm/v/@cortex/adapter-sqlite?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former"><img src="https://img.shields.io/badge/docs-Adapters-0562ef" alt="Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency SQLite WAL storage adapter for **Cortex** using Node's built-in `node:sqlite` module (**Node.js >= 22.5**).

**Docs:** [cortex-three-livid.vercel.app/docs/guides/custom-former](https://cortex-three-livid.vercel.app/docs/guides/custom-former)

```text
  @cortex/core ──► SqliteMemoryStore / SqliteTraceStore
                          │
                          ▼
               cortex.db (WAL mode) ──► live SSE in @cortex/studio
```

## Install

```bash
pnpm add @cortex/core @cortex/adapter-sqlite
```

## Exports

- `SqliteMemoryStore` — WAL-mode `MemoryStore` implementation storing full provenance, history, conflicts, 6-level scopes, TTL, and metadata.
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

Pair with `npx @cortex/studio studio --sqlite ./cortex.db` to inspect SQLite memories and traces live (Studio watches `-wal` and `-shm` sidecars for instant SSE updates).

## License

MIT
