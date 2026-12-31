# `@cortex/adapter-providers`

Zero-dependency LLM and embedding provider adapters for **Cortex** — supporting **OpenAI**, **Ollama** (or any OpenAI-compatible server), and **Anthropic**.

## Install

```bash
pnpm add @cortex/core @cortex/adapter-providers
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
} from "@cortex/adapter-providers";

// Local Ollama or OpenAI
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

// Or Anthropic
const claude = new AnthropicLLMProvider({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  model: "claude-sonnet-4-20250514",
});
```

## License

MIT
