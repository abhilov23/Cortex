# `@cortex/studio`

Local-first, account-free DevTools UI for **Cortex** — inspired by Prisma Studio. Bound strictly to `127.0.0.1` with zero external CDN dependencies.

## Launch

```bash
# JSON storage with demo dataset
npx cortex studio --seed

# Custom JSON files (shared with @cortex/mcp)
npx cortex studio --data .cortex-memory.json --traces .cortex-traces.json

# SQLite WAL storage (Node >= 22.5) with live WAL SSE refresh
npx cortex studio --sqlite ./cortex.db
```

## CLI Flags

| Flag | Description |
|---|---|
| `-p, --port <number>` | Port to bind (default `4400`) |
| `--host <address>` | Host to bind (default `127.0.0.1`) |
| `--data <path>` | JSON memory store path (default `.cortex-memory.json`) |
| `--traces <path>` | JSON trace store path (default `.cortex-traces.json`) |
| `--sqlite <path>` | Use SQLite WAL for both memories & traces (Node >= 22.5) |
| `--seed` | Seed demo memories, conflicts, and a correlated pipeline trace |
| `--no-redact` | Disable automatic PII redaction on `remember()` |

## Views (Hotkeys `1`–`9`, `/` search)

1. **Overview** — KPIs, SVG status ring, clickable trace-kind filters, and per-request stage timelines.
2. **Memories** — search, filter, edit, archive, supersede, resolve conflicts, consolidate, decay, import/export JSON, inspect `fromStatus → toStatus` transitions, and scrub state with the **Time Travel** ISO picker (`GET /api/memories/:id/at`).
3. **Formation** — run `remember()` and inspect store/skip/reinforce/conflict decisions.
4. **Retrieval** — compare `hybrid`, `semantic`, and `lexical` recall with stacked signal-mix bars, rerank deltas, and the click-to-inspect **“Why did Cortex retrieve/reject this memory?”** explainability drawer.
5. **Context** — budget utilization ring, `available → injected` funnel, dropped reasons, and final prompt copy.
6. **Request Traces** — proportional **span waterfall**, `correlationId` filtering, **Compare Runs** side-by-side latency diff, and raw log view.
7. **Diagnostics** — 7-stage failure diagnosis, 14-case eval suite, and A/B experiments (supports custom JSON `ExperimentSample[]`).
8. **Connectors** — config status and live reachability/latency **Ping** for `local`, `supermemory`, `mem0`, `openai`, and `anthropic` (never exposes API keys).
9. **Strategy Lab** — 3 tabs: **Custom Pipeline** (mix algorithms per stage & inspect `StrategyStageTrace`), **Replay Debugger** (non-mutating side-by-side Original vs Replay diff via `POST /api/replay`), and **Benchmark & Auto-Tune** (`POST /api/evals/compare`, 16-combo `POST /api/optimize` grid search, and **Load into Strategy Lab**).

## License

MIT
