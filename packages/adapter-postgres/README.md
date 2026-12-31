# `@cortex/adapter-postgres`

Zero-dependency Postgres + `pgvector` adapter for **Cortex**. Uses a duck-typed `PostgresExecutor` interface so you can pass `pg.Pool`, `pg.Client`, `postgres.js`, or any compatible driver.

## Install

```bash
pnpm add @cortex/core @cortex/adapter-postgres
```

## Exports

- `POSTGRES_SCHEMA_SQL` — DDL creating `cortex_memories` and `cortex_vectors` with `pgvector` HNSW index.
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
} from "@cortex/adapter-postgres";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(POSTGRES_SCHEMA_SQL);

const store = new PostgresMemoryStore(pool);
const vectors = new PostgresVectorStore(pool);
```

## License

MIT
