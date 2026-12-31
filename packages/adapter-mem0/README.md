# `@cortex/adapter-mem0`

Zero-dependency REST adapter connecting **Cortex** to **Mem0** using `withTimeout`, `withRetry`, and `CortexProviderError`.

## Install

```bash
pnpm add @cortex/core @cortex/adapter-mem0
```

## Exports

- `Mem0Client` — thin typed REST client (server-side API key only).
- `Mem0Store` — implements `MemoryStore`.
- `Mem0Retriever` — implements `Retriever` (explicitly labels scores as externally computed).

## Usage

```ts
import { Mem0Client, Mem0Retriever, Mem0Store } from "@cortex/adapter-mem0";

const client = new Mem0Client({
  apiKey: process.env.MEM0_API_KEY!,
});

const store = new Mem0Store(client);
const retriever = new Mem0Retriever(client);
```

Set `MEM0_API_KEY` (and optional `MEM0_BASE_URL`) in your environment to inspect and ping connectivity in Cortex Studio's **Connectors** tab.

## License

MIT
