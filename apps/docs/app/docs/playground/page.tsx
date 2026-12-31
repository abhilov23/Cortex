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
# or directly inside this monorepo:
pnpm --filter @cortex/studio studio -- --seed

# Start the Cortex Portal (set port 3002 if 3000 is busy)
pnpm --filter web exec next dev --port 3002

# Start the documentation site on http://localhost:3001
pnpm --filter docs dev

# Run all unit, integration, reliability, diagnostic, studio, and eval tests
pnpm --filter @cortex/storage test
pnpm --filter @cortex/memory test
pnpm --filter @cortex/mcp test
pnpm --filter @cortex/studio test
pnpm check-types`;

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
            <strong>Memory Explorer, Details &amp; Timeline:</strong> search and
            filter by scope, status, type, source, and conflicts; inspect
            provenance, diffs, related traces; update, archive, supersede,
            resolve conflicts, consolidate, decay, or forget records inline.
          </li>
          <li>
            <strong>Formation Inspector:</strong> run <code>remember()</code>{" "}
            and inspect store/skip decisions, duplicate reinforcement, conflict
            links, confidence, and importance.
          </li>
          <li>
            <strong>Retrieval &amp; Context Inspectors:</strong> compare{" "}
            <code>hybrid</code>, <code>semantic</code>, and <code>lexical</code>{" "}
            scores with pre/post rerank deltas, and trace{" "}
            <code>available &rarr; retrieved &rarr; selected &rarr; compressed &rarr; injected</code>{" "}
            plus exact token usage and dropped reasons.
          </li>
          <li>
            <strong>Request Traces:</strong> click through correlated pipeline
            stages (<code>Formation &rarr; Storage &rarr; Lifecycle &rarr; Retrieval &amp; Ranking &rarr; Context &rarr; Model</code>)
            or browse the raw filterable trace log.
          </li>
          <li>
            <strong>Diagnostics, Evals &amp; Experiments:</strong> diagnose
            which of the 7 stages failed, run 14 regression cases, and compare
            strategies with MRR regression gates.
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
