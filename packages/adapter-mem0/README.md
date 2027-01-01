<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/mcp">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-adapter-mem0</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-adapter-mem0"><img src="https://img.shields.io/npm/v/@abhilov/cortex-adapter-mem0?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/mcp"><img src="https://img.shields.io/badge/docs-Connectors-0562ef" alt="Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency REST adapter connecting **Cortex** to **Mem0** using `withTimeout`, `withRetry`, and `CortexProviderError`.

**Docs:** [cortex-three-livid.vercel.app/docs/mcp](https://cortex-three-livid.vercel.app/docs/mcp)

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-adapter-mem0
```

## Exports

- `Mem0Client` — thin typed REST client (server-side API key only).
- `Mem0Store` — implements `MemoryStore`.
- `Mem0Retriever` — implements `Retriever` (explicitly labels scores as externally computed).

## Usage

```ts
import { Mem0Client, Mem0Retriever, Mem0Store } from "@abhilov/cortex-adapter-mem0";

const client = new Mem0Client({
  apiKey: process.env.MEM0_API_KEY!,
});

const store = new Mem0Store(client);
const retriever = new Mem0Retriever(client);
```

Set `MEM0_API_KEY` (and optional `MEM0_BASE_URL`) in your environment to inspect and ping connectivity in Cortex Studio's **Connectors** tab.

## License

MIT
