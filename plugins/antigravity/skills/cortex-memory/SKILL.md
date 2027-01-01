---
name: cortex-memory
description: Store, recall, explain, time-travel, replay, benchmark, optimize, budget, inspect, and diagnose persistent agent memories using the 12-tool Cortex Memory MCP server. Use when the user states durable preferences, asks what you remember or how a memory evolved, compares retrieval pipelines, wants token-budgeted context, or debugs missing/wrong memories.
---

# Cortex Memory Skill

Use the `cortex-memory` MCP tools whenever persistent, observable memory helps the task:

1. **Before answering preference/history questions:** call `cortex_recall` with the relevant hierarchical scope (`organizationId`, `applicationId`, `namespace`, `userId`, `agentId`, `sessionId`) and inspect the returned `trace` (signal scores, `rerankScore`, `strategy`, status, and exclusion reasons).
2. **When the user shares durable preferences, workflows, decisions, or facts:** call `cortex_remember` and surface any skipped items, duplicate reinforcements (`active -> reinforced`), or detected conflicts from `FormationTrace`.
3. **When assembling tight prompts:** call `cortex_build_context` with `tokenBudget`, `deduplicate`, and `compress` so you know what was injected vs dropped.
4. **When inspecting evolution or auditing a past state:** call `cortex_memory_history` for the full `fromStatus -> toStatus` version trail, or `cortex_memory_at` with an ISO timestamp for time-travel reconstruction.
5. **When debugging missing or stale recall:** call `cortex_diagnose` with `query` and `expectedTerm` to pinpoint the failing stage (`formation`, `storage`, `lifecycle`, `retrieval`, `ranking`, `context`, or `model`), and `cortex_get_traces` to inspect correlated events.
6. **When comparing or tuning retrieval algorithms:** call `cortex_replay` (non-mutating side-by-side diff over a frozen snapshot), `cortex_eval_compare` (`bm25`, `vector`, `hybrid`, `hybrid-mmr`, `hybrid-threshold`), or `cortex_optimize` (recommendation-only grid search against `latency` / `contextTokens` objectives).
7. **When asked to forget or browse memories:** call `cortex_forget` or `cortex_list_memories` (supports all 8 lifecycle states: `candidate`, `active`, `reinforced`, `consolidated`, `decayed`, `superseded`, `archived`, `expired`).

Never fabricate memories, historical snapshots, or sub-scores; cite the trace reason when a candidate was skipped, superseded, decayed, archived, expired, or excluded by budget.
