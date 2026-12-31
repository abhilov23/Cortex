---
name: cortex-memory
description: Store, recall, budget, inspect, and diagnose persistent user/project memories using the Cortex Memory MCP server.
---

# Cortex Memory for Claude

- Call `cortex_recall` before answering questions about prior user preferences, workflows, or decisions.
- Call `cortex_remember` when the user shares durable preferences or facts; inspect `FormationTrace` for skips, reinforcements, or conflicts.
- Call `cortex_build_context` when assembling prompt context under a token budget.
- Call `cortex_diagnose` when an expected memory fails to surface so you identify the exact failing stage.
- Call `cortex_forget` or `cortex_list_memories` to inspect or remove records explicitly.
