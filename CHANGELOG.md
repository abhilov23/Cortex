# Changelog

## 0.1.0 — 2026-12-31

### Added
- **`@abhilov/cortex-core`**: zero-dep contracts, `Cortex` SDK (`remember`, `recall`, `forget`), conflict detection, resilience helpers (`withTimeout`, `withRetry`, `safeParseJson`, `redactSensitiveText`), and `aggregateTraceStats`.
- **`@abhilov/cortex-storage`**: `InMemoryStore`, `InMemoryTraceStore` (with error-isolated `TraceSink` support), and `InMemoryVectorStore`.
- **`@abhilov/cortex-memory`**: `BasicMemoryFormer`, `BasicRetriever`, `HybridRetriever`, `LocalHashEmbedder`, `CachedEmbedder`, `MemoryLifecycle`, `MemoryConsolidator`, `MemoryDecayEngine`, `BasicContextBuilder`, `ContextEngine`, `diagnosePipelineFailure`, `MemoryGovernance`, `AsyncMemoryQueue`, `createCortexTurnRunner`, JSONL/webhook trace sinks, 14-case eval suite, and A/B experiments with regression checks.
- **`@abhilov/cortex-mcp`**: shared MCP stdio (JSON-RPC 2.0) and HTTP/OpenAPI 3.1 server exposing 7 tools (`cortex_remember`, `cortex_recall`, `cortex_forget`, `cortex_build_context`, `cortex_list_memories`, `cortex_diagnose`, `cortex_get_traces`), `JsonFileMemoryStore`, and `JsonFileTraceStore` (live bridge to Studio).
- **`@abhilov/cortex-studio`**: local-first, account-free DevTools UI & CLI (`127.0.0.1:4400`) with Explorer, Details, Timeline, Formation Inspector, Retrieval Playground, Context Inspector, Request Pipelines, Diagnostics/Evals/Experiments, custom eval datasets, and connector status badges.
- **Adapters**: `@abhilov/cortex-adapter-providers` (OpenAI-compatible/Ollama, Anthropic, `LLMMemoryFormer`), `@abhilov/cortex-adapter-sqlite` (`node:sqlite` WAL), `@abhilov/cortex-adapter-postgres` (`pgvector` HNSW DDL), `@abhilov/cortex-adapter-supermemory` (v5 REST), and `@abhilov/cortex-adapter-mem0` (REST).
- **Plugins & CI**: bundles in `plugins/antigravity`, `plugins/claude`, `plugins/chatgpt`, MIT `LICENSE`, and `.github/workflows/ci.yml`.
