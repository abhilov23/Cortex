---
name: cortex-memory
description: Store, recall, explain, time-travel, replay, benchmark, optimize, budget, inspect, and diagnose persistent agent memories using the 12-tool Cortex Memory MCP server.
---

# Cortex Memory for Claude

- Call `cortex_recall` (passing `organizationId`, `applicationId`, `namespace`, `userId`, `agentId`, `sessionId` as applicable) before answering questions about prior user preferences, workflows, or decisions. Cite trace reasons and surface any conflicts.
- Call `cortex_remember` when the user shares durable preferences or facts; inspect `FormationTrace` for skips, reinforcements, or conflicts.
- Call `cortex_build_context` when assembling prompt context under a token budget.
- Call `cortex_memory_history` or `cortex_memory_at` to inspect version history (`fromStatus -> toStatus`) or reconstruct a memory at an ISO timestamp.
- Call `cortex_replay` to compare Original vs Replay pipelines side-by-side over a frozen snapshot without mutating production memory.
- Call `cortex_eval_compare` (`bm25`, `vector`, `hybrid`, `hybrid-mmr`, `hybrid-threshold`) or `cortex_optimize` to benchmark and recommend tuned strategy configs (recommendation-only).
- Call `cortex_diagnose` when an expected memory fails to surface so you identify the exact failing stage, and `cortex_get_traces` for correlated events.
- Call `cortex_forget` or `cortex_list_memories` (all 8 lifecycle states) to inspect or remove records explicitly.
