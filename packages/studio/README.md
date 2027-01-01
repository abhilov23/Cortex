<p align="center">
  <a href="https://cortex-three-livid.vercel.app/docs/playground">
    <img src="https://raw.githubusercontent.com/abhilov23/Cortex/main/assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
  </a>
</p>

<h1 align="center">@abhilov/cortex-studio</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@abhilov/cortex-studio"><img src="https://img.shields.io/npm/v/@abhilov/cortex-studio?color=0562ef&label=npm" alt="npm version" /></a>
  <a href="https://cortex-three-livid.vercel.app/docs/playground"><img src="https://img.shields.io/badge/docs-Cortex%20Studio-0562ef" alt="Studio Docs" /></a>
  <a href="https://github.com/abhilov23/Cortex"><img src="https://img.shields.io/badge/license-MIT-0b1b41" alt="MIT License" /></a>
</p>

Local-first, account-free DevTools UI for **Cortex** — inspired by Prisma Studio × LangSmith for agent memory. Bound strictly to `127.0.0.1` with zero external CDN dependencies.

**Interactive UI Preview & Docs:** [cortex-three-livid.vercel.app/docs/playground](https://cortex-three-livid.vercel.app/docs/playground) · **API:** [/docs/api#studio-api](https://cortex-three-livid.vercel.app/docs/api#studio-api)

```text
  Your App / MCP / Playground
               │
               ▼
        Cortex Runtime (@abhilov/cortex-core + @abhilov/cortex-memory)
               │
               ▼
   .cortex-memory.json + .cortex-traces.json   (or SQLite WAL)
               │  (live SSE /api/events)
               ▼
   Cortex Studio UI (http://127.0.0.1:4400)
     ├── Overview (1)        ├── Context (5)
     ├── Playground (P)      ├── Request Traces & Replay (6)
     ├── Memories (2)        ├── Diagnostics (7)
     ├── Formation (3)       ├── Connectors (8)
     └── Retrieval (4)       └── Strategy Lab (9)
```

## Launch

> Note: unscoped `cortex` and the `@cortex` scope belong to other npm accounts — launch with `@abhilov/cortex-studio`.

```bash
# JSON storage with demo dataset
npx @abhilov/cortex-studio studio --seed

# Custom JSON files (shared with @abhilov/cortex-mcp)
npx @abhilov/cortex-studio studio --data .cortex-memory.json --traces .cortex-traces.json

# SQLite WAL storage (Node >= 22.5) with live WAL SSE refresh
npx @abhilov/cortex-studio studio --sqlite ./cortex.db
```

## CLI Flags

| Flag | Description |
|---|---|
| `-p, --port <number>` | Port to bind (default `4400`) |
| `--host <address>` | Host to bind (default `127.0.0.1`) |
| `--data <path>` | JSON memory store path (default `.cortex-memory.json`) |
| `--traces <path>` | JSON trace store path (default `.cortex-traces.json`) |
| `--sqlite <path>` | Use SQLite WAL for both memories & traces (Node >= 22.5) |
| `--seed` | Seed demo memories, conflicts, and a correlated pipeline trace when empty |
| `--no-redact` | Disable automatic PII redaction on `remember()` |

## Screens (Hotkeys `1`–`9`, `P` Playground, `/` search, `Esc` close)

- **Overview (`1`)** — KPIs, status/type distribution, local storage paths, connector state, and recent correlated pipelines.
- **Playground (`P`)** — live `Input → Remember → Inspect → Query → Recall → Trace` loop with registered strategy dropdowns (`GET /api/strategies/registry`), real candidate scores, final context, and jump to Traces / Replay.
- **Memories (`2`)** — search, filter, clickable relationships (`supersedes`, `supersededBy`, `mergedFrom`, `conflictsWith`), lifecycle timeline, consolidate/decay preview & apply, import/export JSON, and ISO **Time Travel** scrubber (`GET /api/memories/:id/at`).
- **Formation (`3`)** — run `remember()` and inspect store/skip/reinforce/conflict decisions.
- **Retrieval (`4`)** — compare `hybrid`, `semantic`, and `lexical` recall with explainability drawer showing semantic, lexical, recency, importance, rerank, and final scores.
- **Context (`5`)** — budget utilization ring, `available → injected` funnel, dropped reasons, and final prompt copy.
- **Request Traces (`6`)** — proportional **span waterfall**, `correlationId` filtering, **Compare Runs**, inline non-mutating **Trace Replay** (`POST /api/traces/:id/replay`, labeled `current_state`), 3-column memory diff (`UNCHANGED` / `NEWLY SELECTED` / `REMOVED`), and **Replay Lineage** tree (`GET /api/traces/:id/lineage`).
- **Diagnostics (`7`)** — 7-stage failure diagnosis, 14-case eval suite, and A/B experiments (supports custom JSON datasets).
- **Connectors (`8`)** — config status and live reachability/latency **Ping** for `local`, `supermemory`, `mem0`, `openai`, and `anthropic` (never exposes API keys).
- **Strategy Lab (`9`)** — 3 tabs: **Custom Pipeline**, **Replay Debugger**, and **Benchmark & Auto-Tune** (16-combo grid search + **Load into Strategy Lab**).

## License

MIT
