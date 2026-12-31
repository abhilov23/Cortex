# `@cortex/adapter-supermemory`

Zero-dependency REST adapter connecting **Cortex** to **Supermemory v5** using `withTimeout`, `withRetry`, and `CortexProviderError`.

## Install

```bash
pnpm add @cortex/core @cortex/memory @cortex/adapter-supermemory
```

## Exports

- `SupermemoryClient` — thin typed REST wrapper (server-side API key only).
- `SupermemoryStore` — implements `MemoryStore`.
- `SupermemoryRetriever` — implements `Retriever` (explicitly marks external scoring instead of fabricating internal signal breakdowns).
- `SupermemoryContextSource` — RAG `ContextSourceAdapter` for `ContextEngine`.

## Usage

```ts
import {
  SupermemoryClient,
  SupermemoryContextSource,
  SupermemoryRetriever,
  SupermemoryStore,
} from "@cortex/adapter-supermemory";

const client = new SupermemoryClient({
  apiKey: process.env.SUPERMEMORY_API_KEY!,
});

const store = new SupermemoryStore(client);
const retriever = new SupermemoryRetriever(client, "hybrid");
const ragSource = new SupermemoryContextSource(client, 4);
```

Set `SUPERMEMORY_API_KEY` (and optional `SUPERMEMORY_BASE_URL`, `SUPERMEMORY_NAMESPACE`) in your environment to inspect and ping connectivity in Cortex Studio's **Connectors** tab.

## License

MIT
