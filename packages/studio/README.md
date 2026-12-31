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

## Views (Hotkeys `1`–`8`, `/` search)

1. **Overview** — KPIs, SVG status ring, clickable trace-kind filters, and per-request stage timelines.
2. **Memories** — search, filter, edit, archive, supersede, resolve conflicts, consolidate, decay, import/export JSON, and view provenance timelines.
3. **Formation** — run `remember()` and inspect store/skip/reinforce/conflict decisions.
4. **Retrieval** — compare `hybrid`, `semantic`, and `lexical` recall with stacked signal-mix bars and rerank deltas.
5. **Context** — budget utilization ring, `available → injected` funnel, dropped reasons, and final prompt copy.
6. **Request Traces** — proportional **span waterfall**, `correlationId` filtering, **Compare Runs** side-by-side latency diff, and raw log view.
7. **Diagnostics** — 7-stage failure diagnosis, 14-case eval suite, and A/B experiments (supports custom JSON `ExperimentSample[]`).
8. **Connectors** — config status and live reachability/latency **Ping** for `local`, `supermemory`, `mem0`, `openai`, and `anthropic` (never exposes API keys).
9. **Strategy Lab** — pick custom algorithms per stage, inspect every `StrategyStageTrace`, and compare strategy presets side-by-side (`Recall@K`, `Precision@K`, `MRR`, latency, tokens, context size).

## License

MIT
