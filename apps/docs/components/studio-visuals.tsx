"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

type StudioViewId =
  | "overview"
  | "playground"
  | "memories"
  | "requests"
  | "context"
  | "strategies";

interface RailItem {
  id: StudioViewId | "formation" | "retrieval" | "diagnostics" | "connectors";
  label: string;
  key: string;
  group: "inspect" | "verify";
  interactive?: boolean;
}

const RAIL_ITEMS: RailItem[] = [
  { id: "overview", label: "Overview", key: "1", group: "inspect", interactive: true },
  { id: "playground", label: "Playground", key: "P", group: "inspect", interactive: true },
  { id: "memories", label: "Memories", key: "2", group: "inspect", interactive: true },
  { id: "formation", label: "Formation", key: "3", group: "inspect" },
  { id: "retrieval", label: "Retrieval", key: "4", group: "inspect" },
  { id: "context", label: "Context", key: "5", group: "inspect", interactive: true },
  { id: "requests", label: "Request Traces", key: "6", group: "verify", interactive: true },
  { id: "diagnostics", label: "Diagnostics", key: "7", group: "verify" },
  { id: "connectors", label: "Connectors", key: "8", group: "verify" },
  { id: "strategies", label: "Strategy Lab", key: "9", group: "verify", interactive: true },
];

const VIEW_CAPTIONS: Record<StudioViewId, { kicker: string; title: string; note: string }> = {
  overview: {
    kicker: "01 · Telemetry",
    title: "Overview",
    note: "Scoped KPIs, status/type distribution, local storage paths, connector state, and recent correlated pipelines.",
  },
  playground: {
    kicker: "P · Interactive Lab",
    title: "Memory Playground",
    note: "Live Input -> Remember -> Inspect -> Query -> Recall -> Trace loop using real registered Cortex strategies.",
  },
  memories: {
    kicker: "02 · Storage",
    title: "Memory Explorer, Relationships & Time Travel",
    note: "Searchable table, provenance details, clickable conflict/supersede links, lifecycle timeline, and ISO snapshot scrubber.",
  },
  requests: {
    kicker: "06 · Waterfall & Replay",
    title: "Request Traces & Trace Replay",
    note: "Proportional Gantt waterfall across correlated spans, inline Replay overrides, 3-column memory diff, and Replay Lineage tree.",
  },
  context: {
    kicker: "05 · Token Budget",
    title: "Context Funnel",
    note: "Inspect available -> retrieved -> selected -> compressed -> injected items with exact token usage and drop reasons.",
  },
  strategies: {
    kicker: "09 · Experimentation",
    title: "Strategy Lab & Optimizer",
    note: "Three tabs: Custom Pipeline, Replay Debugger, and Benchmark & Auto-Tune with one-click Load into Strategy Lab.",
  },
};

export function StudioArchitectureFlow() {
  const nodes = [
    {
      step: "01",
      title: "Your App / MCP / Playground",
      sub: "remember() · recall() · selectContext()",
    },
    {
      step: "02",
      title: "Cortex Runtime",
      sub: "@abhilov/cortex-core + @abhilov/cortex-memory",
    },
    {
      step: "03",
      title: "Local Store & TraceStore",
      sub: "JSON files or SQLite WAL (-wal / -shm)",
    },
    {
      step: "04",
      title: "Local HTTP + SSE Watcher",
      sub: "127.0.0.1:4400 · /api/* · /api/events",
    },
    {
      step: "05",
      title: "Cortex Studio UI",
      sub: "Account-free local DevTools",
    },
  ];

  return (
    <div className="sv-arch blueprint-frame" role="region" aria-label="Cortex Studio decoupled architecture">
      <span className="arch-corner arch-corner--tl" aria-hidden="true" />
      <span className="arch-corner arch-corner--br" aria-hidden="true" />
      <div className="sv-arch-head">
        <span className="sv-kicker">Decoupled runtime &rarr; UI data flow</span>
        <span className="sv-pill sv-pill--green">127.0.0.1 only</span>
      </div>
      <div className="sv-arch-track">
        {nodes.map((node, i) => (
          <div key={node.step} className="sv-arch-item">
            <div className="sv-arch-node">
              <div className="sv-arch-step">{node.step}</div>
              <div className="sv-arch-title">{node.title}</div>
              <div className="sv-arch-sub">{node.sub}</div>
            </div>
            {i < nodes.length - 1 ? (
              <svg
                className="sv-arch-arrow"
                viewBox="0 0 24 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 6H18"
                  className="arch-line arch-line--dashed"
                  vectorEffect="non-scaling-stroke"
                />
                <rect
                  x="18.5"
                  y="3.5"
                  width="5"
                  height="5"
                  transform="rotate(45 21 6)"
                  className="arch-pin"
                />
              </svg>
            ) : null}
          </div>
        ))}
      </div>
      <div className="sv-arch-foot">
        <code>@abhilov/cortex-core</code> never imports Studio. Any app, MCP server, or CLI writing to the same JSON or SQLite WAL file updates Studio live over SSE.
      </div>
    </div>
  );
}

export function StudioVisualTour() {
  const [active, setActive] = useState<StudioViewId>("playground");
  const meta = VIEW_CAPTIONS[active];

  return (
    <div className="sv-wrap">
      <div className="sv-shell blueprint-frame" role="region" aria-label="Interactive Cortex Studio screen preview">
        <span className="arch-corner arch-corner--tl" aria-hidden="true" />
        <span className="arch-corner arch-corner--br" aria-hidden="true" />

        {/* Topbar */}
        <div className="sv-topbar">
          <div className="sv-brand">
            <span className="sv-brand-mark" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M5 9L9 5H19V15L15 19H5V9Z" fill="rgba(5,98,239,0.22)" />
                <path d="M9 12H15M12 9V15" />
              </svg>
            </span>
            <span className="sv-brand-name">Cortex Studio</span>
            <span className="sv-pill sv-pill--blue">LOCAL-FIRST</span>
          </div>
          <div className="sv-topbar-right">
            <span className="sv-scope-chip">ns: demo</span>
            <span className="sv-scope-chip">user: user_1</span>
            <span className="sv-scope-chip sv-scope-chip--accent">SSE live</span>
          </div>
        </div>

        {/* Body: Rail + Active Canvas */}
        <div className="sv-body">
          <nav className="sv-rail" aria-label="Studio screen preview tabs">
            <div className="sv-rail-label">Inspect</div>
            {RAIL_ITEMS.filter((i) => i.group === "inspect").map((item) =>
              item.interactive ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(item.id as StudioViewId)}
                  className={`sv-rail-btn ${active === item.id ? "sv-rail-btn--active" : ""}`}
                  aria-pressed={active === item.id}
                >
                  <span>{item.label}</span>
                  <kbd className="sv-kbd">{item.key}</kbd>
                </button>
              ) : (
                <span key={item.id} className="sv-rail-btn sv-rail-btn--static" title="See screen table below">
                  <span>{item.label}</span>
                  <kbd className="sv-kbd">{item.key}</kbd>
                </span>
              ),
            )}

            <div className="sv-rail-label" style={{ marginTop: 10 }}>Trace &amp; Verify</div>
            {RAIL_ITEMS.filter((i) => i.group === "verify").map((item) =>
              item.interactive ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(item.id as StudioViewId)}
                  className={`sv-rail-btn ${active === item.id ? "sv-rail-btn--active" : ""}`}
                  aria-pressed={active === item.id}
                >
                  <span>{item.label}</span>
                  <kbd className="sv-kbd">{item.key}</kbd>
                </button>
              ) : (
                <span key={item.id} className="sv-rail-btn sv-rail-btn--static" title="See screen table below">
                  <span>{item.label}</span>
                  <kbd className="sv-kbd">{item.key}</kbd>
                </span>
              ),
            )}
          </nav>

          <div className="sv-main">
            <div className="sv-page-head">
              <div>
                <div className="sv-kicker">{meta.kicker}</div>
                <div className="sv-page-title">{meta.title}</div>
                <div className="sv-page-note">{meta.note}</div>
              </div>
              <span className="sv-pill sv-pill--amber">Illustrative schematic</span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {active === "overview" && <OverviewSchematic />}
                {active === "playground" && <PlaygroundSchematic />}
                {active === "memories" && <MemoriesSchematic />}
                {active === "requests" && <RequestsReplaySchematic />}
                {active === "context" && <ContextFunnelSchematic />}
                {active === "strategies" && <StrategyLabSchematic />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <p className="sv-caption">
        Click any highlighted rail tab (<strong>Overview</strong>, <strong>Playground</strong>,{" "}
        <strong>Memories</strong>, <strong>Context</strong>, <strong>Request Traces</strong>,{" "}
        <strong>Strategy Lab</strong>) to preview the actual panel layout. Sample records and scores
        above are illustrative schematics mirroring <code>npx @abhilov/cortex-studio studio --seed</code>.
      </p>
    </div>
  );
}

function OverviewSchematic() {
  const kpis = [
    { label: "Total Memories", val: "6", sub: "1 open conflict" },
    { label: "Traces Recorded", val: "14", sub: "0 errors" },
    { label: "Avg Recall Latency", val: "4.2 ms", sub: "LocalHashEmbedder" },
    { label: "Embedder Cache", val: "68%", sub: "hit rate" },
  ];
  const dist = [
    { label: "active", pct: 66, cls: "sv-bar--green" },
    { label: "reinforced", pct: 17, cls: "sv-bar--blue" },
    { label: "superseded", pct: 17, cls: "sv-bar--amber" },
  ];
  return (
    <div className="sv-stack">
      <div className="sv-kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className="sv-card">
            <div className="sv-muted">{k.label}</div>
            <div className="sv-kpi-val">{k.val}</div>
            <div className="sv-dim">{k.sub}</div>
          </div>
        ))}
      </div>
      <div className="sv-grid-2">
        <div className="sv-card">
          <div className="sv-card-title">Status &amp; Type Distribution</div>
          <div className="sv-bars">
            {dist.map((d) => (
              <div key={d.label} className="sv-bar-row">
                <span className="sv-mono">{d.label}</span>
                <div className="sv-bar-track">
                  <div className={`sv-bar-fill ${d.cls}`} style={{ width: `${d.pct}%` }} />
                </div>
                <span className="sv-mono sv-dim">{d.pct}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="sv-card">
          <div className="sv-card-title">Local Storage &amp; Connectors</div>
          <div className="sv-kv">
            <div><span>mode</span><code>local-first</code></div>
            <div><span>dataPath</span><code>.cortex-memory.json</code></div>
            <div><span>tracePath</span><code>.cortex-traces.json</code></div>
            <div><span>external keys</span><span className="sv-dim">optional (env only)</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlaygroundSchematic() {
  const stages = ["Input", "Extract", "Classify", "Dedup", "Conflict", "Store", "Index"];
  return (
    <div className="sv-stack">
      <div className="sv-grid-2">
        <div className="sv-card">
          <div className="sv-card-head">
            <span className="sv-card-title">Input (Remember)</span>
            <span className="sv-btn sv-btn--primary">Remember</span>
          </div>
          <div className="sv-input-box">
            User prefers PostgreSQL for relational transactional workloads.
          </div>
          <div className="sv-meta-row">
            <span>src: playground</span>
            <span>meta: {`{"tag":"database"}`}</span>
          </div>
        </div>
        <div className="sv-card">
          <div className="sv-card-head">
            <span className="sv-card-title">Extracted Memory</span>
            <span className="sv-pill sv-pill--green">stored</span>
          </div>
          <div className="sv-mem-item sv-mem-item--green">
            <div>&#10003; User prefers PostgreSQL for relational workloads.</div>
            <div className="sv-mono sv-dim">id=mem_01 &middot; conf=0.88 &middot; imp=0.76</div>
          </div>
          <div className="sv-strip">
            {stages.map((s) => (
              <span key={s} className="sv-strip-node">{s}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="sv-card">
        <div className="sv-card-head">
          <span className="sv-card-title">Query &amp; Strategy Bar</span>
          <div className="sv-toolbar">
            <span className="sv-select">hybrid</span>
            <span className="sv-select">top-k (5)</span>
            <span className="sv-select">rrf</span>
            <span className="sv-btn sv-btn--primary">Run Recall</span>
          </div>
        </div>
        <div className="sv-mem-item sv-mem-item--green">
          <div className="sv-row-between">
            <span>User prefers PostgreSQL for relational workloads.</span>
            <span className="sv-pill sv-pill--green">SELECTED</span>
          </div>
          <div className="sv-mono sv-dim">semantic 0.84 &middot; lexical 0.72 &middot; recency 0.96 &middot; imp 0.76 &middot; final 0.82</div>
        </div>
        <div className="sv-mem-item">
          <div className="sv-row-between">
            <span>I prefer pnpm.</span>
            <span className="sv-pill sv-pill--muted">REJECTED</span>
          </div>
          <div className="sv-mono sv-dim">low lexical &amp; semantic overlap with query</div>
        </div>
        <div className="sv-row-between" style={{ marginTop: 8 }}>
          <span className="sv-mono sv-dim">Final context: 28 / 96 tokens</span>
          <div className="sv-toolbar">
            <span className="sv-btn">Open in Traces</span>
            <span className="sv-btn sv-btn--primary">Replay with Changes</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MemoriesSchematic() {
  return (
    <div className="sv-grid-split">
      <div className="sv-card">
        <div className="sv-card-head">
          <span className="sv-card-title">Stored Memories</span>
          <span className="sv-mono sv-dim">/ to search</span>
        </div>
        <div className="sv-table-rows">
          <div className="sv-trow sv-trow--active">
            <span>I prefer pnpm.</span>
            <span className="sv-pill sv-pill--green">active</span>
          </div>
          <div className="sv-trow">
            <span>I prefer npm.</span>
            <span className="sv-pill sv-pill--amber">conflict</span>
          </div>
          <div className="sv-trow">
            <span>TypeScript for backend APIs.</span>
            <span className="sv-pill sv-pill--blue">reinforced</span>
          </div>
        </div>
      </div>

      <div className="sv-card">
        <div className="sv-card-head">
          <span className="sv-card-title">Details &amp; Relationships</span>
          <span className="sv-mono sv-dim">v2</span>
        </div>
        <div className="sv-muted" style={{ marginBottom: 6 }}>Clickable lineage links</div>
        <div className="sv-toolbar" style={{ marginBottom: 10 }}>
          <span className="sv-pill sv-pill--amber">conflictsWith: mem_npm</span>
          <span className="sv-pill sv-pill--blue">supersedes: mem_v1</span>
        </div>
        <div className="sv-muted" style={{ marginBottom: 4 }}>Lifecycle timeline</div>
        <div className="sv-timeline">
          <div><span className="sv-mono sv-dim">T+0s</span> created &rarr; <code>active</code></div>
          <div><span className="sv-mono sv-dim">T+2m</span> reinforced (count=2)</div>
          <div><span className="sv-mono sv-dim">T+9m</span> conflict flagged vs <code>mem_npm</code></div>
        </div>
        <div className="sv-meta-row" style={{ marginTop: 10 }}>
          <span>Time travel: GET /api/memories/:id/at?timestamp=...</span>
        </div>
      </div>
    </div>
  );
}

function RequestsReplaySchematic() {
  const wf = [
    { name: "Formation", left: 0, width: 24, ms: "1.8 ms", cls: "sv-wf--blue" },
    { name: "Storage", left: 24, width: 12, ms: "0.9 ms", cls: "sv-wf--green" },
    { name: "Retrieval & Rank", left: 36, width: 34, ms: "2.6 ms", cls: "sv-wf--amber" },
    { name: "Context", left: 70, width: 18, ms: "1.3 ms", cls: "sv-wf--purple" },
    { name: "Model", left: 88, width: 12, ms: "demo", cls: "sv-wf--muted" },
  ];
  return (
    <div className="sv-stack">
      <div className="sv-card">
        <div className="sv-card-head">
          <span className="sv-card-title">Execution Waterfall &middot; corr_pg_104</span>
          <span className="sv-btn sv-btn--primary">Replay</span>
        </div>
        <div className="sv-wf">
          {wf.map((row) => (
            <div key={row.name} className="sv-wf-row">
              <span className="sv-mono">{row.name}</span>
              <div className="sv-wf-track">
                <div className={`sv-wf-bar ${row.cls}`} style={{ left: `${row.left}%`, width: `${row.width}%` }} />
              </div>
              <span className="sv-mono sv-dim" style={{ textAlign: "right" }}>{row.ms}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="sv-card sv-card--accent">
        <div className="sv-card-head">
          <span className="sv-card-title">Trace Replay Drawer (Non-mutating)</span>
          <span className="sv-pill sv-pill--amber">Replay against current memory state</span>
        </div>
        <div className="sv-toolbar" style={{ marginBottom: 8 }}>
          <span className="sv-select">bm25</span>
          <span className="sv-select">mmr</span>
          <span className="sv-select">weighted</span>
          <span className="sv-select">top-k: 3</span>
          <span className="sv-pill sv-pill--blue">overlap 2/3</span>
        </div>
        <div className="sv-grid-3">
          <div className="sv-diff-box">
            <div className="sv-muted">UNCHANGED (2)</div>
            <div className="sv-mono sv-small">&#10003; PostgreSQL (&Delta; +0.04)</div>
            <div className="sv-mono sv-small">&#10003; TypeScript (&Delta; -0.02)</div>
          </div>
          <div className="sv-diff-box sv-diff-box--green">
            <div className="sv-small" style={{ color: "var(--color-selected-ink)" }}>NEWLY SELECTED (1)</div>
            <div className="sv-mono sv-small">+ Automated tests (0.71)</div>
          </div>
          <div className="sv-diff-box sv-diff-box--red">
            <div className="sv-small" style={{ color: "#ff9b8f" }}>REMOVED (1)</div>
            <div className="sv-mono sv-small">&minus; pnpm pref (0.58)</div>
          </div>
        </div>
        <div className="sv-lineage">
          <div className="sv-mono sv-small">Root Trace <strong>tr_ret_104</strong> &middot; hybrid &rarr; rrf &rarr; top-k(5)</div>
          <div className="sv-mono sv-small sv-lineage-child">&lfloor; Replay <strong>tr_rep_209</strong> &middot; bm25 &rarr; weighted &rarr; mmr(3)</div>
        </div>
      </div>
    </div>
  );
}

function ContextFunnelSchematic() {
  const steps = [
    { label: "Available", count: "24 items", pct: 100, note: "Scoped memory + system + RAG" },
    { label: "Retrieved", count: "8 items", pct: 68, note: "Hybrid top candidates" },
    { label: "Selected", count: "5 items", pct: 50, note: "Post-dedup & priority sort" },
    { label: "Compressed", count: "5 items", pct: 40, note: "Filler trimmed (-18 tokens)" },
    { label: "Injected", count: "4 items", pct: 34, note: "78 / 96 tokens (1 dropped: budget)" },
  ];
  return (
    <div className="sv-card">
      <div className="sv-card-head">
        <span className="sv-card-title">Context Assembly Funnel</span>
        <span className="sv-pill sv-pill--blue">78 / 96 tok</span>
      </div>
      <div className="sv-bars">
        {steps.map((s) => (
          <div key={s.label} className="sv-funnel-row">
            <div>
              <div className="sv-mono">{s.label}</div>
              <div className="sv-dim sv-small">{s.note}</div>
            </div>
            <div className="sv-bar-track">
              <div className="sv-bar-fill sv-bar--blue" style={{ width: `${s.pct}%` }} />
            </div>
            <span className="sv-mono sv-small" style={{ textAlign: "right" }}>{s.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StrategyLabSchematic() {
  const rows = [
    { name: "bm25", recall: "0.71", mrr: "0.68", lat: "12 ms" },
    { name: "vector", recall: "0.84", mrr: "0.79", lat: "21 ms" },
    { name: "hybrid", recall: "0.89", mrr: "0.83", lat: "28 ms" },
    { name: "hybrid-mmr", recall: "0.92", mrr: "0.87", lat: "33 ms" },
  ];
  return (
    <div className="sv-stack">
      <div className="sv-toolbar">
        <span className="sv-tab">Custom Pipeline</span>
        <span className="sv-tab">Replay Debugger</span>
        <span className="sv-tab sv-tab--active">Benchmark &amp; Auto-Tune</span>
      </div>
      <div className="sv-grid-2">
        <div className="sv-card">
          <div className="sv-card-title">Pipeline Benchmark (Illustrative)</div>
          <div className="sv-table-rows">
            <div className="sv-trow sv-trow--head">
              <span>Pipeline</span><span>R@K</span><span>MRR</span><span>Latency</span>
            </div>
            {rows.map((r) => (
              <div key={r.name} className={`sv-trow sv-trow--4 ${r.name === "hybrid-mmr" ? "sv-trow--active" : ""}`}>
                <span className="sv-mono">{r.name}</span>
                <span className="sv-mono">{r.recall}</span>
                <span className="sv-mono">{r.mrr}</span>
                <span className="sv-mono sv-dim">{r.lat}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="sv-card sv-card--accent">
          <div className="sv-card-head">
            <span className="sv-card-title">Auto-Tune Recommendation</span>
            <span className="sv-pill sv-pill--green">16 combos</span>
          </div>
          <div className="sv-kv">
            <div><span>search</span><code>hybrid (0.7 / 0.3)</code></div>
            <div><span>retrieval</span><code>mmr (lambda=0.65)</code></div>
            <div><span>ranking</span><code>reciprocal-rank-fusion</code></div>
          </div>
          <div style={{ marginTop: 10 }}>
            <span className="sv-btn sv-btn--primary">Load into Strategy Lab</span>
          </div>
        </div>
      </div>
    </div>
  );
}
