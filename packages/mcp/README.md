<p align="center">
  <a href="https://cortex-three-livid.vercel.app">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-mcp</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-mcp"><img src="https://img.shields.io/npm/v/@abhilov/cortex-mcp?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/mcp"><img src="https://img.shields.io/badge/docs-MCP%20%26%20Plugins-0562ef" alt="MCP Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Shared **Model Context Protocol (MCP)** stdio and HTTP / OpenAPI 3.1 server for **Cortex**, plus persistent `JsonFileMemoryStore` and `JsonFileTraceStore`.

Backs the `plugins/antigravity`, `plugins/claude`, and `plugins/chatgpt` integrations and streams live traces into `@abhilov/cortex-studio`.

**Docs:** [cortex-three-livid.vercel.app/docs/mcp](https://cortex-three-livid.vercel.app/docs/mcp) · **Repo:** [github.com/abhilov23/Cortex](https://github.com/abhilov23/Cortex)

```text
  Antigravity / Claude / ChatGPT
                │  (stdio or HTTP / OpenAPI 3.1)
                ▼
         ┌─────────────┐
         │ @abhilov/cortex-mcp │  12 tools
         └──────┬──────┘
                ▼
    .cortex-memory.json + .cortex-traces.json  (or SQLite WAL)
                │
                ▼  (live SSE)
         @abhilov/cortex-studio (127.0.0.1:4400)
```

## Install & Run

```bash
pnpm add @abhilov/cortex-mcp
# or run directly:
CORTEX_DATA_PATH=.cortex-memory.json \
CORTEX_TRACE_PATH=.cortex-traces.json \
npx -p @abhilov/cortex-mcp cortex-mcp-stdio

# HTTP + OpenAPI 3.1 server (default port 3333)
CORTEX_API_KEY=optional-secret \
npx -p @abhilov/cortex-mcp cortex-mcp-http
```

Pass `CORTEX_SQLITE_PATH=./cortex.db` (Node >= 22.5) to back MCP directly with `@abhilov/cortex-adapter-sqlite`.

## Tools Exposed (12)

- `cortex_remember` — form, deduplicate, flag conflicts, redact PII, and store (6-level hierarchical scope).
- `cortex_recall` — hybrid semantic/lexical recall returning full `RetrievalTrace` & explainability signals.
- `cortex_forget` — remove a memory by ID.
- `cortex_build_context` — assemble a token-budgeted context funnel.
- `cortex_list_memories` — list memories filtered by hierarchical scope, type, and all 8 lifecycle states.
- `cortex_diagnose` — run 7-stage failure diagnosis.
- `cortex_get_traces` — inspect persisted structured traces by kind or `correlationId`.
- `cortex_memory_history` — return the versioned `fromStatus → toStatus` history trail for a memory.
- `cortex_memory_at` — time-travel query reconstructing content, status, and version at an ISO timestamp.
- `cortex_replay` — non-mutating side-by-side Original vs Replay comparison over a frozen snapshot.
- `cortex_eval_compare` — benchmark named pipelines (`bm25`, `vector`, `hybrid`, `hybrid-mmr`, `hybrid-threshold`).
- `cortex_optimize` — 16-combo grid search returning a recommendation-only configuration.

## Environment Variables

| Variable | Purpose |
|---|---|
| `CORTEX_DATA_PATH` | Path to JSON memory file (default `.cortex-memory.json`) |
| `CORTEX_TRACE_PATH` | Path to JSON trace file shared with Studio (default `.cortex-traces.json`) |
| `CORTEX_SQLITE_PATH` | Optional SQLite WAL database path (Node >= 22.5) |
| `CORTEX_API_KEY` | Optional bearer token for the HTTP/OpenAPI server |

## License

MIT
