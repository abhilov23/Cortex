# Cortex Memory Plugin for Antigravity

Bundles the `cortex-memory` MCP server, skill, and grounding rule so Antigravity can store, recall, budget, and diagnose observable memories.

## Install

Copy this folder into either:
- Global: `%USERPROFILE%\.gemini\config\plugins\cortex-memory` (Windows) or `~/.gemini/config/plugins/cortex-memory` (macOS/Linux)
- Workspace: `<workspace>/.agents/plugins/cortex-memory`

Replace `${CORTEX_REPO_ROOT}` and `${CORTEX_DATA_PATH}` in `mcp_config.json` with your absolute paths (for example, `d:/Programs/Github/Cortex` and a persistent `.cortex-memory.json` path). Uses `npx tsx` to run the TypeScript MCP entrypoint directly.
