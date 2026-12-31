import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Playground & Roadmap — Cortex Documentation",
  description:
    "Launch the Cortex Inspector playground locally and review what is intentionally deferred to V0.2.",
};

const RUN_PLAYGROUND = `# Start the Cortex Inspector playground on http://localhost:3000
pnpm --filter web dev

# Start this documentation site on http://localhost:3001
pnpm --filter docs dev

# Run all tests and typechecks across the workspace
pnpm --filter @cortex/storage test
pnpm --filter @cortex/memory test
pnpm check-types`;

export default function PlaygroundPage() {
  return (
    <DocsShell
      title="Playground & Roadmap"
      lead="Use the local Inspector app to watch formation, storage, ranking, and forgetting happen live, and check the explicit V0.1 boundary."
    >
      <section className="docs-section" id="run">
        <h2>Running the apps locally</h2>
        <p>
          Both web apps run entirely in the browser against{" "}
          <code>InMemoryStore</code>, <code>BasicMemoryFormer</code>, and{" "}
          <code>BasicRetriever</code> with zero API keys or external databases
          required.
        </p>
        <CodeBlock filename="terminal" code={RUN_PLAYGROUND} />
      </section>

      <section className="docs-section" id="panels">
        <h2>Inside the Inspector</h2>
        <p>
          The playground in <code>apps/playground</code> exposes three focused
          panels wired to a single scoped <code>Cortex</code> instance:
        </p>
        <ul>
          <li>
            <strong>1. Memory Formation:</strong> paste any message (or load 4
            sample interactions), trigger <code>cortex.remember()</code>, and
            inspect every candidate&apos;s <code>store</code>/<code>skip</code>{" "}
            decision, type, importance, confidence, duplicate link, and reason.
          </li>
          <li>
            <strong>2. Stored Memories:</strong> view all memories in the active{" "}
            <code>userId</code> / <code>agentId</code> scope with provenance and
            a Forget button calling <code>cortex.forget(id)</code>.
          </li>
          <li>
            <strong>3. Recall &amp; Trace:</strong> run queries with a
            configurable <code>limit</code> and inspect each candidate&apos;s{" "}
            <code>Relevance</code>, <code>Importance</code>,{" "}
            <code>Recency</code>, <code>Final Score</code>, rank,{" "}
            <code>SELECTED</code> / <code>REJECTED</code> status, and reason.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="roadmap">
        <h2>Intentionally deferred to V0.2</h2>
        <p>
          V0.1 stays deliberately small to prove one clean, observable vertical
          slice. The following capabilities are deferred until real workloads
          require them:
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Area</th>
                <th>Deferred capability</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Formation</td>
                <td>LLM-backed and hybrid extractor adapters</td>
              </tr>
              <tr>
                <td>Storage</td>
                <td>Persistent adapters (SQLite, Postgres, Redis)</td>
              </tr>
              <tr>
                <td>Retrieval</td>
                <td>Embeddings, vector search, stopword-aware BM25, rerankers</td>
              </tr>
              <tr>
                <td>Lifecycle</td>
                <td>
                  Conflict resolution, superseding/versioning, consolidation,
                  memory decay, and automated forgetting policies
                </td>
              </tr>
              <tr>
                <td>DevTools</td>
                <td>
                  Trace event streaming, trace persistence, evaluation suites,
                  and replay/regression testing
                </td>
              </tr>
              <tr>
                <td>Scope</td>
                <td>
                  Graph memory, distributed coordination, and multi-agent
                  orchestration
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </DocsShell>
  );
}
