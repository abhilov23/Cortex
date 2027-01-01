<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-adapter-providers</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-adapter-providers"><img src="https://img.shields.io/npm/v/@abhilov/cortex-adapter-providers?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/guides/custom-former"><img src="https://img.shields.io/badge/docs-Adapters-0562ef" alt="Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Zero-dependency LLM and embedding provider adapters for **Cortex** — supporting **OpenAI**, **Ollama** (or any OpenAI-compatible server), and **Anthropic**.

**Docs:** [cortex-three-livid.vercel.app/docs/guides/custom-former](https://cortex-three-livid.vercel.app/docs/guides/custom-former)

```text
  Cortex Runtime
     ├── LLMProvider       ──► OpenAI / Ollama / vLLM / Groq / Anthropic
     ├── EmbeddingProvider ──► OpenAICompatibleEmbedder
     └── MemoryFormer      ──► LLMMemoryFormer (emits model_call traces)
```

## Install

```bash
pnpm add @abhilov/cortex-core @abhilov/cortex-adapter-providers
```

## Exports

- `OpenAICompatibleLLMProvider` (works with OpenAI, Ollama, vLLM, Groq, OpenRouter, etc.)
- `OpenAICompatibleEmbedder` (exposes configurable `readonly dimensions`, default `1536`)
- `AnthropicLLMProvider`
- `LLMMemoryFormer` — replaces heuristic formation with LLM-driven extraction and emits `model_call` traces when `traceStore` is supplied.

## Usage

```ts
import {
  AnthropicLLMProvider,
  LLMMemoryFormer,
  OpenAICompatibleEmbedder,
  OpenAICompatibleLLMProvider,
} from "@abhilov/cortex-adapter-providers";

const llm = new OpenAICompatibleLLMProvider({
  baseUrl: "http://localhost:11434/v1",
  model: "llama3.2",
});

const embedder = new OpenAICompatibleEmbedder({
  apiKey: process.env.OPENAI_API_KEY,
  model: "text-embedding-3-small",
  dimensions: 1536,
});

const former = new LLMMemoryFormer({ llm, traceStore });

const claude = new AnthropicLLMProvider({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  model: "claude-sonnet-4-20250514",
});
```

## License

MIT
