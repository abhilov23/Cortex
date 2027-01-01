<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/mcp">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-adapter-supermemory</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-adapter-supermemory"><img src="https://img.shields.io/npm/v/@abhilov/cortex-adapter-supermemory?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/mcp"><img src="https://img.shields.io/badge/docs-Connectors-0562ef" alt="Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency REST adapter connecting **Cortex** to **Supermemory v5** using `withTimeout`, `withRetry`, and `CortexProviderError`.

**Docs:** [cortex-three-livid.vercel.app/docs/mcp](https://cortex-three-livid.vercel.app/docs/mcp)

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-memory @abhilov/cortex-adapter-supermemory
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
} from "@abhilov/cortex-adapter-supermemory";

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
