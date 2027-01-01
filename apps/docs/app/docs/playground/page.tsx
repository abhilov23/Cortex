import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";
import {
  StudioArchitectureFlow,
  StudioVisualTour,
} from "../../../components/studio-visuals";

export const metadata: Metadata = {
  title: "Cortex Studio & Portal — Cortex Documentation",
  description:
    "Local-first DevTools for AI memory and context: interactive screen previews, Memory Playground, Trace Replay / Time Travel, CLI flags, and workflows.",
};

const RUN_ALL = `# Launch Cortex Studio (local-first DevTools at http://127.0.0.1:4400)
npx @abhilov/cortex-studio studio --seed

# Or persist memories & traces in SQLite WAL with live SSE updates (Node >= 22.5)
npx @abhilov/cortex-studio studio --sqlite ./cortex.db

# Or run inside this monorepo directly
pnpm --filter @abhilov/cortex-studio studio -- --seed

# Start the Cortex Portal (use port 3002 if 3000 is busy)
pnpm --filter web exec next dev --port 3002

# Start the documentation site on http://localhost:3001
pnpm --filter docs dev`;

const PLAYGROUND_TRACE_WORKFLOW = `# 1. Start Studio against a clean file with seeded examples
npx @abhilov/cortex-studio studio --seed --data ./dev-memory.json --traces ./dev-traces.json

# 2. Press P to open Playground
#    - Remember: "User prefers PostgreSQL for relational transactional workloads."
#    - Optional JSON metadata: {"tag":"database"}
#    - Click [ Remember ] -> emits a real FormationTrace into Request Traces

# 3. Query in the same screen
#    - Search: hybrid  |  Retrieval: top-k  |  Ranking: rrf  |  Top K: 5
#    - Click [ Run Recall ] -> inspects real scores + final context budget

# 4. Click [ Replay with Changes ]
#    - Switch to bm25 / mmr / weighted / Top K: 3
#    - Click [ Run Replay ] -> non-mutating comparison, diff & Replay Lineage`;

const CLI_FLAGS = [
  { flag: "-p, --port <number>", def: "4400", desc: "HTTP port to bind." },
  { flag: "--host <address>", def: "127.0.0.1", desc: "Bind address (loopback only by default)." },
  { flag: "--data <path>", def: ".cortex-memory.json", desc: "JSON file path for JsonFileMemoryStore." },
  { flag: "--traces <path>", def: ".cortex-traces.json", desc: "JSON file path for JsonFileTraceStore." },
  { flag: "--sqlite <path>", def: "none", desc: "Use SQLite WAL for both memories and traces (Node >= 22.5)." },
  { flag: "--seed", def: "false", desc: "Auto-seed demo memories & a correlated pipeline when the memory store is empty." },
  { flag: "--no-redact", def: "redact on", desc: "Disable automatic PII redaction during remember()." },
  { flag: "-h, --help", def: "—", desc: "Print CLI usage and exit." },
];

const SCREENS = [
  { key: "1", name: "Overview", purpose: "KPIs, status/type distribution bars, local storage paths, connector status, and recent correlated pipelines." },
  { key: "P", name: "Playground", purpose: "Interactive Input -> Remember -> Inspect -> Query -> Recall -> Trace loop backed by /api/strategies/registry." },
  { key: "2", name: "Memories", purpose: "Searchable table, clickable relationships (supersedes, supersededBy, mergedFrom, conflictsWith), lifecycle timeline, dry/apply consolidate & decay, and ISO time travel." },
  { key: "3", name: "Formation", purpose: "Run remember() and inspect extracted candidates, store/skip reasons, reinforcement, conflicts, confidence, and importance." },
  { key: "4", name: "Retrieval", purpose: "Manual recall queries with explainability drawer showing semantic, lexical, recency, importance, rerank, and final scores." },
  { key: "5", name: "Context", purpose: "Trace available -> retrieved -> selected -> compressed -> injected tokens and explicit drop reasons across prompt sources." },
  { key: "6", name: "Request Traces", purpose: "Proportional Gantt waterfall across correlated spans, side-by-side run diff, inline Replay drawer, 3-column memory diff, and Replay Lineage tree." },
  { key: "7", name: "Diagnostics", purpose: "7-stage failure diagnosis (\"Why wasn't it retrieved?\"), 14-case eval suite, and A/B experiments." },
  { key: "8", name: "Connectors", purpose: "Safe env-var status checks and reachability/latency pings for local, supermemory, mem0, openai, and anthropic (never exposes keys)." },
  { key: "9", name: "Strategy Lab", purpose: "3 tabs: Custom Pipeline, Replay Debugger, and Benchmark & Auto-Tune (16-combo optimizer with Load into Strategy Lab)." },
];

export default function PlaygroundPage() {
  return (
    <DocsShell
      title="Cortex Studio & Portal"
      lead="Inspect memories, run live remember/recall experiments, trace correlated pipelines, replay traces with modified strategies, and benchmark configurations locally without sending data to a cloud service."
      status="available"
    >
      <section className="docs-section" id="run">
        <h2>Launching Cortex Studio</h2>
        <p>
          <code>@abhilov/cortex-studio</code> is a local-first, account-free DevTools
          server bound to <code>127.0.0.1:4400</code>. Your app, MCP server, and
          Studio can share the same JSON files or SQLite WAL database while SSE
          pushes updates automatically.
        </p>
        <CodeBlock filename="terminal" code={RUN_ALL} />

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table className="api-table">
            <thead>
              <tr>
                <th>Flag</th>
                <th>Default</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {CLI_FLAGS.map((row) => (
                <tr key={row.flag}>
                  <td><code>{row.flag}</code></td>
                  <td><code>{row.def}</code></td>
                  <td>{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="visual-tour">
        <h2>Inside Cortex Studio — interactive preview</h2>
        <p>
          Every screen below mirrors the real navigation rail, panels, and
          hotkeys shipped by <code>packages/studio/src/ui-template.ts</code>.
          Switch tabs in the preview rail to explore how each workflow is laid
          out before launching locally.
        </p>
        <StudioVisualTour />
      </section>

      <section className="docs-section" id="architecture">
        <h2>How Studio stays decoupled</h2>
        <p>
          Cortex Runtime emits structured <code>TraceRecord</code>s into any{" "}
          <code>TraceStore</code>; Studio reads and visualizes those records
          over local HTTP and SSE without coupling core packages to any UI.
        </p>
        <StudioArchitectureFlow />
      </section>

      <section className="docs-section" id="screens">
        <h2>All 10 screens &amp; keyboard shortcuts</h2>
        <p>
          Press <code>/</code> to focus Memory Explorer search, <code>P</code>{" "}
          to jump to Playground, <code>1</code>–<code>9</code> to switch tabs,
          and <code>Esc</code> to close the detail pane.
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Screen</th>
                <th>What you can inspect or run</th>
              </tr>
            </thead>
            <tbody>
              {SCREENS.map((s) => (
                <tr key={s.name}>
                  <td><code>{s.key}</code></td>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="playground-replay">
        <h2>Memory Playground &amp; Trace Replay workflow</h2>
        <p>
          The Playground and Trace Replay drawer form a single debugging loop —
          nothing is mocked, and Playground calls write the exact same{" "}
          <code>TraceRecord</code> schema as normal runtime operations.
        </p>
        <ul>
          <li>
            <strong>Registered strategy dropdowns:</strong> populated dynamically
            from <code>GET /api/strategies/registry</code> (<code>hybrid</code>,{" "}
            <code>bm25</code>, <code>vector</code>; <code>top-k</code>,{" "}
            <code>mmr</code>, <code>threshold</code>; <code>rrf</code>,{" "}
            <code>weighted</code>, <code>cosine</code>;{" "}
            <code>relevance</code>, <code>greedy</code>, <code>diversity</code>).
          </li>
          <li>
            <strong>Non-mutating Replay:</strong> clicking{" "}
            <strong>Replay</strong> on any <code>retrieval</code> or{" "}
            <code>formation</code> span inside <strong>Request Traces</strong>{" "}
            runs without modifying production memories or the original trace.
            Remember Replay executes inside an isolated{" "}
            <code>InMemoryStore</code>.
          </li>
          <li>
            <strong>Honest time-travel labeling:</strong> Recall Replay runs
            against current stored memories and tags each replay trace with{" "}
            <code>replayMode: &quot;current_state&quot;</code>,{" "}
            <code>parentTraceId</code>, <code>replayOf</code>, and a secret-free{" "}
            <code>configurationSnapshot</code>. True historical point-in-time DB
            snapshot replay is listed on the{" "}
            <Link href="/docs/roadmap">Roadmap</Link>.
          </li>
          <li>
            <strong>Diff &amp; Lineage:</strong> side-by-side table reports
            search/ranking/retrieval/Top K/candidates/selected/latency and{" "}
            <code>overlap X/Y</code>, paired with <code>UNCHANGED</code> (plus{" "}
            <code>&Delta;</code> score), <code>NEWLY SELECTED (+)</code>,{" "}
            <code>REMOVED (&minus;)</code>, and the linked root-to-replay tree
            from <code>GET /api/traces/:id/lineage</code>.
          </li>
        </ul>
        <CodeBlock filename="workflow.sh" code={PLAYGROUND_TRACE_WORKFLOW} />
      </section>

      <section className="docs-section" id="defaults">
        <h2>Local defaults &amp; honest caveats</h2>
        <p>
          Out of the box, Studio runs zero external API calls so you can debug
          memory pipelines offline:
        </p>
        <ul>
          <li>
            <strong>Embeddings:</strong>{" "}
            <code>CachedEmbedder(new LocalHashEmbedder(128))</code> —
            deterministic local hashing vectors, not neural embeddings.
          </li>
          <li>
            <strong>Formation:</strong> rule-based{" "}
            <code>BasicMemoryFormer</code> (no LLM call required).
          </li>
          <li>
            <strong>Seed behavior:</strong> <code>--seed</code> only auto-seeds
            when <code>existing.count === 0</code>. If your memory file already
            has records and your trace file is empty, run a Remember/Recall in{" "}
            <strong>Playground</strong> or trigger <code>POST /api/seed</code>{" "}
            to populate traces.
          </li>
          <li>
            <strong>Synthetic model span:</strong> the <code>model_call</code>{" "}
            span emitted by <code>--seed</code> uses{" "}
            <code>provider: &quot;local-demo&quot;</code>; live model calls appear
            when your app writes traces via <code>createCortexTurnRunner</code>{" "}
            or an adapter.
          </li>
          <li>
            <strong>API reference:</strong> all local Studio HTTP and SSE routes
            are documented in{" "}
            <Link href="/docs/api#studio-api">API Usage Reference §11</Link>.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="panels">
        <h2>Cortex Portal (<code>apps/playground</code>)</h2>
        <p>
          Alongside the zero-dependency Studio CLI, the Next.js Portal offers a
          separate 7-view demo workspace covering <strong>Overview</strong>,{" "}
          <strong>Lab &amp; Context</strong>, <strong>Memories</strong>,{" "}
          <strong>Debugger</strong>, <strong>Traces</strong>,{" "}
          <strong>Evals &amp; Experiments</strong>, and <strong>Config</strong>.
        </p>
      </section>

      <section className="docs-section" id="adapters">
        <h2>Production adapters ready to plug in</h2>
        <p>
          All provider seams are defined in <code>@abhilov/cortex-core</code> so teams
          can swap in infrastructure without touching runtime internals:
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Contract</th>
                <th>Built-in default</th>
                <th>Plug in later</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>MemoryStore</code></td>
                <td><code>InMemoryStore</code></td>
                <td>Postgres, SQLite, Redis</td>
              </tr>
              <tr>
                <td><code>VectorStore</code></td>
                <td><code>InMemoryVectorStore</code></td>
                <td>pgvector, Qdrant, Pinecone</td>
              </tr>
              <tr>
                <td><code>EmbeddingProvider</code></td>
                <td><code>LocalHashEmbedder</code> + <code>CachedEmbedder</code></td>
                <td>OpenAI, Voyage, local ONNX</td>
              </tr>
              <tr>
                <td><code>LLMProvider</code></td>
                <td>Contract + resilience helpers</td>
                <td>Any chat/completion vendor</td>
              </tr>
              <tr>
                <td><code>TraceSink</code></td>
                <td><code>InMemoryTraceStore</code> sinks</td>
                <td>OpenTelemetry, Langfuse, Datadog</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </DocsShell>
  );
}
