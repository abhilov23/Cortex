<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-adapter-postgres</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-adapter-postgres"><img src="https://img.shields.io/npm/v/@abhilov/cortex-adapter-postgres?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former"><img src="https://img.shields.io/badge/docs-Adapters-0562ef" alt="Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency Postgres + `pgvector` adapter for **Cortex**. Uses a duck-typed `PostgresExecutor` interface so you can pass `pg.Pool`, `pg.Client`, `postgres.js`, or any compatible driver.

**Docs:** [cortex-three-livid.vercel.app/docs/guides/custom-former](https://cortex-three-livid.vercel.app/docs/guides/custom-former)

```text
  @abhilov/cortex-core ──► PostgresMemoryStore / PostgresVectorStore
                          │
                          ▼
            PostgreSQL + pgvector (HNSW index)
```

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-adapter-postgres
```

## Exports

- `POSTGRES_SCHEMA_SQL` — DDL creating `cortex_memories` and `cortex_vectors` with `pgvector` HNSW index (incl. 6-level scope columns and idempotent migrations).
- `PostgresMemoryStore` — implements `MemoryStore` over any `PostgresExecutor`.
- `PostgresVectorStore` — implements `VectorStore` (`upsert`, `query`, `delete`) using cosine distance.
- `PostgresExecutor` — minimal `{ query(sql, params?) }` interface.

## Usage

```ts
import { Pool } from "pg";
import {
  POSTGRES_SCHEMA_SQL,
  PostgresMemoryStore,
  PostgresVectorStore,
} from "@abhilov/cortex-adapter-postgres";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(POSTGRES_SCHEMA_SQL);

const store = new PostgresMemoryStore(pool);
const vectors = new PostgresVectorStore(pool);
```

## License

MIT
