# Cortex Memory Plugin for Claude (Desktop & Code)

Provides a ready-to-use MCP plugin for **Claude Code** and a config snippet for **Claude Desktop**.

## Claude Code
1. Replace `/ABSOLUTE/PATH/TO/Cortex` and `/ABSOLUTE/PATH/TO/.cortex-memory.json` in `.mcp.json`. Optionally set `CORTEX_TRACE_PATH` to share live traces with **Cortex Studio** (`npx cortex studio`), or `CORTEX_SQLITE_PATH` for SQLite WAL persistence (Node >= 22.5).
2. Load the plugin directory (`plugins/claude`) with Claude Code's plugin loader or copy `.mcp.json` into your project root.

## Claude Desktop
Merge the `mcpServers.cortex-memory` entry from `claude_desktop_config.json` into:
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Restart Claude Desktop to activate all **12 Cortex tools**:
`cortex_remember`, `cortex_recall`, `cortex_forget`, `cortex_build_context`, `cortex_list_memories`, `cortex_diagnose`, `cortex_get_traces`, `cortex_memory_history`, `cortex_memory_at`, `cortex_replay`, `cortex_eval_compare`, and `cortex_optimize`.
