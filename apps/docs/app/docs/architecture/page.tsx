import type { Metadata } from "next";
import {
  ExecutionPipelinesDiagram,
  PackageGraphDiagram,
} from "../../../components/architecture-diagrams";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Architecture — Cortex Documentation",
  description:
    "Package dependency graph, architectural layers, execution flows, and scope boundaries for Cortex.",
};

export default function ArchitecturePage() {
  return (
    <DocsShell
      title="Architecture"
      lead="Cortex separates its minimal public SDK, core contracts, engines, concrete adapters, MCP tool server, and developer Portal so every layer stays replaceable and observable."
    >
      <section className="docs-section" id="packages">
        <h2>Acyclic package graph</h2>
        <p>
          All interfaces live in <code>@abhilov/cortex-core</code> with zero external or
          workspace dependencies. Every package above depends strictly downward.
        </p>
        <PackageGraphDiagram />
        <p>
          <code>MemoryStore</code>, <code>MemoryQuery</code>,{" "}
          <code>VectorStore</code>, <code>TraceStore</code>,{" "}
          <code>LLMProvider</code>, <code>Reranker</code>, and{" "}
          <code>ContextBuilder</code> live in <code>@abhilov/cortex-core</code>.
          Concrete adapters live in <code>@abhilov/cortex-storage</code>, keeping the
          dependency graph strictly acyclic.
        </p>
      </section>

      <section className="docs-section" id="layers">
        <h2>Conceptual separation</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Layer</th>
                <th>Location</th>
                <th>Contents</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Public SDK</td>
                <td>
                  <code>packages/core/src/runtime</code>
                </td>
                <td>
                  <code>Cortex</code> (<code>remember</code>,{" "}
                  <code>recall</code>, <code>forget</code>),{" "}
                  <code>detectConflicts</code>, resilience helpers.
                </td>
              </tr>
              <tr>
                <td>Core contracts</td>
                <td>
                  <code>packages/core/src/*</code>
                </td>
                <td>
                  Representation, lifecycle, formation, storage, providers,
                  retrieval, context, observability, and pluggable{" "}
                  <code>strategies</code> interfaces.
                </td>
              </tr>
              <tr>
                <td>Engine &amp; strategy plugins</td>
                <td>
                  <code>packages/memory/src</code>
                </td>
                <td>
                  Formation, <code>HybridRetriever</code>, 22+ pluggable
                  strategies, 5 conflict resolvers,{" "}
                  <code>replayRetrieval</code>, <code>benchmarkPipelines</code>,{" "}
                  <code>optimizePipeline</code>, <code>CortexEvaluator</code>,{" "}
                  lifecycle, context, diagnosis, governance, and evals.
                </td>
              </tr>
              <tr>
                <td>Adapters</td>
                <td>
                  <code>packages/storage/src</code>
                </td>
                <td>
                  <code>InMemoryStore</code>, <code>InMemoryTraceStore</code>,{" "}
                  <code>InMemoryVectorStore</code>.
                </td>
              </tr>
              <tr>
                <td>Local DevTools &amp; tool server</td>
                <td>
                  <code>packages/studio</code>, <code>packages/mcp</code>,{" "}
                  <code>plugins/*</code>
                </td>
                <td>
                  Local-first Cortex Studio CLI/UI (<code>JsonFileTraceStore</code>),
                  shared MCP stdio &amp; HTTP/OpenAPI 3.1 server, plus Antigravity,
                  Claude, and ChatGPT plugin bundles.
                </td>
              </tr>
              <tr>
                <td>Developer tooling</td>
                <td>
                  <code>apps/playground</code>, <code>apps/docs</code>
                </td>
                <td>Cortex Portal and documentation website.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="pipelines">
        <h2>Execution pipelines</h2>
        <p>
          Select an operation to trace each step and see which structured events
          are emitted into <code>traceStore</code>.
        </p>
        <ExecutionPipelinesDiagram />
      </section>

      <section className="docs-section" id="design-rules">
        <h2>Design guardrails</h2>
        <ul>
          <li>
            <strong>Minimal public SDK:</strong> keep the happy path to{" "}
            <code>remember</code>, <code>recall</code>, and <code>forget</code>,
            while exposing opt-in platform namespaces (
            <code>memory.history</code>, <code>memory.at</code>,{" "}
            <code>defineMemory</code>, <code>consolidate</code>,{" "}
            <code>forgetStale</code>, <code>selectContext</code>,{" "}
            <code>evals.compare</code>, <code>optimize</code>) on core
            contracts.
          </li>
          <li>
            <strong>Hard scope isolation:</strong>{" "}
            <code>organizationId</code>, <code>applicationId</code>,{" "}
            <code>namespace</code>, <code>userId</code>, <code>agentId</code>,
            and <code>sessionId</code> filters run during storage listing, never
            as ranking weights. Use <code>RetrievalQuery.scopes</code> only to
            explicitly opt into multi-scope retrieval.
          </li>
          <li>
            <strong>History over silent overwrites:</strong> duplicates
            reinforce existing records and conflicts link both memories with
            explicit lineage.
          </li>
          <li>
            <strong>Browser and Node compatibility:</strong> all core runtime
            packages avoid Node-only modules so the Portal and docs run live in
            the browser.
          </li>
        </ul>
      </section>
    </DocsShell>
  );
}
