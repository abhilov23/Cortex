# Cortex Memory Plugin for Antigravity

Bundles the 12-tool `cortex-memory` MCP server, skill, and grounding rule so Antigravity can store, recall, explain, time-travel, replay, benchmark, auto-tune, budget, and diagnose observable memories.

## Install

Copy this folder into either:
- Global: `%USERPROFILE%\.gemini\config\plugins\cortex-memory` (Windows) or `~/.gemini/config/plugins/cortex-memory` (macOS/Linux)
- Workspace: `<workspace>/.agents/plugins/cortex-memory`

Replace `${CORTEX_REPO_ROOT}` and `${CORTEX_DATA_PATH}` in `mcp_config.json` with your absolute paths (for example, `d:/Programs/Github/Cortex` and a persistent `.cortex-memory.json` path). Set `CORTEX_TRACE_PATH` to the same `.cortex-traces.json` used by **Cortex Studio** (`npx cortex studio`) to view MCP tool traces live in the local waterfall UI, or set `CORTEX_SQLITE_PATH` for SQLite WAL persistence (Node >= 22.5). Uses `npx tsx` to run the TypeScript MCP entrypoint directly.

## Tools Included (12)

`cortex_remember`, `cortex_recall`, `cortex_forget`, `cortex_build_context`, `cortex_list_memories`, `cortex_diagnose`, `cortex_get_traces`, `cortex_memory_history`, `cortex_memory_at`, `cortex_replay`, `cortex_eval_compare`, `cortex_optimize`.
