# Cortex Memory Action for ChatGPT

Connects **ChatGPT Custom GPT Actions** (and any OpenAI HTTP agent) to the shared 12-action Cortex HTTP + OpenAPI 3.1 server in `packages/mcp`.

## Setup

1. Start the Cortex HTTP server:
   ```bash
   PORT=3333 CORTEX_API_KEY=your-secret-token CORTEX_DATA_PATH=.cortex-memory.json CORTEX_TRACE_PATH=.cortex-traces.json npx tsx packages/mcp/src/bin/http.ts
   ```
   (Or pass `CORTEX_SQLITE_PATH=./cortex.db` on Node >= 22.5 for SQLite WAL persistence shared with Cortex Studio.)
2. Expose it over HTTPS (for example via a deployed host or tunnel) and update `servers[0].url` in `openapi.json` (or point ChatGPT directly to `<YOUR_HTTPS_URL>/openapi.json`).
3. In ChatGPT → **Create a GPT** → **Configure** → **Actions** → import `openapi.json`.
4. Set Authentication to **API Key / Bearer** matching `CORTEX_API_KEY`.
5. Paste `instructions.md` into the GPT's **Instructions** box.

## Actions Included (12)

`cortex_remember`, `cortex_recall`, `cortex_forget`, `cortex_build_context`, `cortex_list_memories`, `cortex_diagnose`, `cortex_get_traces`, `cortex_memory_history`, `cortex_memory_at`, `cortex_replay`, `cortex_eval_compare`, and `cortex_optimize`.
