---
name: cortex-memory
description: Store, recall, budget, inspect, and diagnose persistent user/project memories using the Cortex Memory MCP server. Use when the user states durable preferences, asks what you remember, wants token-budgeted context, or debugs missing/wrong memories.
---

# Cortex Memory Skill

Use the `cortex-memory` MCP tools whenever persistent, observable memory helps the task:

1. **Before answering preference/history questions:** call `cortex_recall` with the relevant `userId`/`namespace` scope and inspect the returned `trace` (scores, status, and rejection reasons).
2. **When the user shares durable preferences, workflows, decisions, or facts:** call `cortex_remember` and surface any skipped items, duplicate reinforcements, or detected conflicts from `FormationTrace`.
3. **When assembling tight prompts:** call `cortex_build_context` with `tokenBudget`, `deduplicate`, and `compress` so you know what was injected vs dropped.
4. **When an expected memory is missing or stale:** call `cortex_diagnose` with `query` and `expectedTerm` to identify the exact failing stage (`formation`, `storage`, `lifecycle`, `retrieval`, `ranking`, `context`, or `model`).
5. **When asked to forget or inspect memories:** call `cortex_forget` or `cortex_list_memories`.

Never fabricate memories or hide conflicts; cite the trace reason when a candidate was skipped, superseded, archived, or excluded by budget.
