import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Cortex Portal & Platform — Cortex Documentation",
  description:
    "Launch the Cortex Portal and explore debugging, failure diagnosis, context engine, privacy governance, evals, and experiments.",
};

const RUN_ALL = `# Launch Cortex Studio (local-first DevTools at http://127.0.0.1:4400)
npx cortex studio --seed
# Or with SQLite WAL live SSE persistence (Node >= 22.5):
npx cortex studio --sqlite ./cortex.db
# Or directly inside this monorepo:
pnpm --filter @cortex/studio studio -- --seed

# Start the Cortex Portal (set port 3002 if 3000 is busy)
pnpm --filter web exec next dev --port 3002

# Start the documentation site on http://localhost:3001
pnpm --filter docs dev

# Typecheck, build all 15 workspaces & run all 84 tests
pnpm check-types
pnpm build
pnpm test`;

export default function PlaygroundPage() {
  return (
    <DocsShell
      title="Cortex Portal & Platform"
      lead="Debug memory, retrieval, context composition, lifecycle transitions, experiments, and regressions in one unified developer portal."
    >
      <section className="docs-section" id="run">
        <h2>Running locally</h2>
        <CodeBlock filename="terminal" code={RUN_ALL} />
      </section>

      <section className="docs-section" id="studio">
        <h2>Cortex Studio (local-first DevTools)</h2>
        <p>
          <code>@cortex/studio</code> ships a zero-account, local-only web
          interface bound to <code>127.0.0.1:4400</code> backed by{" "}
          <code>JsonFileMemoryStore</code> and{" "}
          <code>JsonFileTraceStore</code> (<code>.cortex-memory.json</code>{" "}
          and <code>.cortex-traces.json</code>). Sensitive memories never
          leave your machine.
        </p>
        <ul>
          <li>
            <strong>Memory Explorer, Details, Relationships &amp; Time Travel:</strong> search
            and filter by scope, status (<code>candidate</code>,{" "}
            <code>active</code>, <code>reinforced</code>,{" "}
            <code>consolidated</code>, <code>decayed</code>,{" "}
            <code>superseded</code>, <code>archived</code>,{" "}
            <code>expired</code>), type, source, and conflicts; click directly
            between linked <code>supersedes</code>, <code>supersededBy</code>,{" "}
            <code>mergedFrom</code>, and <code>conflictsWith</code> records;
            inspect provenance, <code>fromStatus &rarr; toStatus</code> badges,
            diffs, and scrub memory state at any ISO timestamp via{" "}
            <code>GET /api/memories/:id/at</code>.
          </li>
          <li>
            <strong>Formation Inspector:</strong> run <code>remember()</code>{" "}
            and inspect store/skip decisions, duplicate reinforcement, conflict
            links, confidence, and importance.
          </li>
          <li>
            <strong>Retrieval Explainability &amp; Context Inspectors:</strong>{" "}
            click any selected or rejected memory inside Retrieval Explorer to
            open the <em>&ldquo;Why did Cortex retrieve/reject this?&rdquo;</em>{" "}
            drawer with semantic/lexical/importance/recency/rerank scores and
            responsible strategy; trace{" "}
            <code>available &rarr; retrieved &rarr; selected &rarr; compressed &rarr; injected</code>{" "}
            plus exact token usage and dropped reasons.
          </li>
          <li>
            <strong>Request Traces &amp; Compare Runs:</strong> click through a
            proportional span waterfall across correlated pipeline stages (
            <code>Formation &rarr; Storage &rarr; Lifecycle &rarr; Retrieval &amp; Ranking &rarr; Context &rarr; Model</code>
            ), filter by <code>correlationId</code> or errors, compare any two
            runs side-by-side with latency deltas, or browse raw logs.
          </li>
          <li>
            <strong>Diagnostics, Evals &amp; Experiments:</strong> diagnose
            which of the 7 stages failed, run 14 regression cases, compare
            strategies with MRR regression gates (supports custom JSON{" "}
            <code>ExperimentSample[]</code> datasets), and inspect run history
            via <code>GET /api/runs</code>.
          </li>
          <li>
            <strong>Connectors &amp; Import/Export:</strong> check config status
            and live reachability/latency pings for <code>local</code>,{" "}
            <code>supermemory</code>, <code>mem0</code>, <code>openai</code>,
            and <code>anthropic</code> without exposing API keys, plus one-click
            JSON export and duplicate-safe JSON import.
          </li>
          <li>
            <strong>Live SSE updates:</strong> automatically refreshes views
            when MCP or your app writes to JSON stores or SQLite{" "}
            <code>-wal</code> / <code>-shm</code> sidecars.
          </li>
          <li>
            <strong>Strategy Lab (<code>9</code>) — 3 Tabs:</strong>
            <ul>
              <li>
                <em>Custom Pipeline:</em> mix and match <code>BM25</code> /{" "}
                <code>Vector</code> / <code>Hybrid</code>, <code>RRF</code> /{" "}
                <code>Cosine</code> / <code>Weighted Fusion</code>,{" "}
                <code>MMR</code> / <code>Threshold</code> / <code>Top-K</code>,
                dedup, consolidation, forgetting, and context selection, tune{" "}
                <code>semanticWeight</code> / <code>MMR &lambda;</code>, and
                inspect every <code>StrategyStageTrace</code>.
              </li>
              <li>
                <em>Replay Debugger:</em> rerun any query over a frozen
                non-mutating snapshot comparing Original vs Replay pipelines
                side-by-side with rank shifts, added/dropped items, latency,
                tokens, and Recall@K/MRR deltas (<code>POST /api/replay</code>).
              </li>
              <li>
                <em>Benchmark &amp; Auto-Tune:</em> benchmark named pipelines (
                <code>bm25</code>, <code>vector</code>, <code>hybrid</code>,{" "}
                <code>hybrid-mmr</code>) via <code>POST /api/evals/compare</code>,
                run the 16-combo optimizer via <code>POST /api/optimize</code>,
                and click <strong>Load into Strategy Lab</strong> to preview
                the recommended pipeline before adopting it.
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <section className="docs-section" id="panels">
        <h2>Seven views in the Portal</h2>
        <ul>
          <li>
            <strong>Overview:</strong> live trace counts, error count, avg/p95
            latency, token usage, estimated cost USD, and embedder cache hit
            rate.
          </li>
          <li>
            <strong>Lab &amp; Context:</strong> form memories (with PII
            redaction and TTL), inspect <code>HybridRetriever</code> pre/post
            rerank deltas, and assemble multi-source prompts with{" "}
            <code>ContextEngine</code> (system, agent state, memories, RAG, tool
            results).
          </li>
          <li>
            <strong>Memories:</strong> filter by namespace, user, source, type,
            status (<code>active</code>, <code>superseded</code>,{" "}
            <code>archived</code>, <code>expired</code>), and conflicts. View
            lifecycle timelines, update, archive, supersede, forget, export
            JSON, and purge scope.
          </li>
          <li>
            <strong>Debugger:</strong> run &ldquo;Why wasn&apos;t it
            retrieved?&rdquo; failure diagnosis across all 7 stages (formation,
            storage, lifecycle, retrieval, ranking, context, model), resolve
            conflicts, preview/apply consolidation, and preview/apply decay.
          </li>
          <li>
            <strong>Traces:</strong> correlated log across all 8 trace kinds
            including <code>model_call</code>, filterable by{" "}
            <code>correlationId</code>.
          </li>
          <li>
            <strong>Evals &amp; Experiments:</strong> run 14 regression checks
            and benchmark Lexical vs Semantic vs Hybrid+Rerank+Compress on
            Precision@K, Recall@K, MRR, Context Recall, tokens, cost, and
            regression gates.
          </li>
          <li>
            <strong>Config:</strong> toggle PII redaction, default TTL, scope
            fields, and inspect/clear the embedding cache.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="roadmap">
        <h2>Production adapters ready to plug in</h2>
        <p>
          All provider seams are defined in <code>@cortex/core</code> so teams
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
                <td>
                  <code>MemoryStore</code>
                </td>
                <td>
                  <code>InMemoryStore</code>
                </td>
                <td>Postgres, SQLite, Redis</td>
              </tr>
              <tr>
                <td>
                  <code>VectorStore</code>
                </td>
                <td>
                  <code>InMemoryVectorStore</code>
                </td>
                <td>pgvector, Qdrant, Pinecone</td>
              </tr>
              <tr>
                <td>
                  <code>EmbeddingProvider</code>
                </td>
                <td>
                  <code>LocalHashEmbedder</code> + <code>CachedEmbedder</code>
                </td>
                <td>OpenAI, Voyage, local ONNX</td>
              </tr>
              <tr>
                <td>
                  <code>LLMProvider</code>
                </td>
                <td>Contract + resilience helpers</td>
                <td>Any chat/completion vendor</td>
              </tr>
              <tr>
                <td>
                  <code>TraceSink</code>
                </td>
                <td>
                  <code>InMemoryTraceStore</code> sinks
                </td>
                <td>OpenTelemetry, Langfuse, Datadog</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </DocsShell>
  );
}
