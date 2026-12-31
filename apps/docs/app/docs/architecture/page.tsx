import type { Metadata } from "next";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Architecture — Cortex Documentation",
  description:
    "Package dependency graph, architectural layers, execution flows, and scope boundaries for Cortex V0.1.",
};

const DEPENDENCY_DIAGRAM = `apps/playground (Inspector)    apps/docs (Documentation)
          \\                          /
           \\                        /
            v                      v
        @cortex/memory (BasicMemoryFormer, BasicRetriever, scorers)
              |                    \\
              v                     \\
        @cortex/storage (InMemoryStore)
              |                      |
              v                      v
        @cortex/core (contracts + Cortex runtime)  [zero runtime deps]`;

const PIPELINE_DIAGRAM = `remember(input)
  -> former.form(input)
  -> store.list(input.scope) [exact scope match for deduplication]
  -> skip duplicates (record duplicateOfMemoryId in FormationTrace)
  -> create Memory (id, timestamps, provenance, merged metadata)
  -> store.create(memory)
  -> return { memories, trace: FormationTrace }

recall(query)
  -> retriever.retrieve(query)
  -> store.list(query.scope) [hard scope isolation]
  -> score (lexical * 0.60 + importance * 0.25 + recency * 0.15)
  -> sort descending & slice(0, limit)
  -> return { memories, trace: RetrievalTrace }

forget(memoryId)
  -> store.delete(memoryId)
  -> return boolean`;

export default function ArchitecturePage() {
  return (
    <DocsShell
      title="Architecture"
      lead="Cortex separates its public SDK, core contracts, concrete adapters, and developer tooling so every layer stays replaceable and free of circular dependencies."
    >
      <section className="docs-section" id="packages">
        <h2>Acyclic package graph</h2>
        <p>
          All interfaces live in <code>@cortex/core</code> with zero external or
          workspace dependencies. Both <code>@cortex/storage</code> and{" "}
          <code>@cortex/memory</code> depend strictly downward on those
          contracts.
        </p>
        <pre className="diagram-pre">{DEPENDENCY_DIAGRAM}</pre>
        <p>
          <code>MemoryStore</code> and <code>MemoryQuery</code> are defined in{" "}
          <code>@cortex/core/storage</code> and re-exported by{" "}
          <code>@cortex/storage</code>. This prevents a cycle between the runtime
          and the storage adapter package while preserving existing import paths.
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
                  <code>Cortex</code> class with <code>remember()</code>,{" "}
                  <code>recall()</code>, and <code>forget()</code>.
                </td>
              </tr>
              <tr>
                <td>Internal engine contracts</td>
                <td>
                  <code>packages/core/src/*</code>
                </td>
                <td>
                  Representation, formation, storage, retrieval, and trace
                  interfaces.
                </td>
              </tr>
              <tr>
                <td>Default engine implementations</td>
                <td>
                  <code>packages/memory/src</code>
                </td>
                <td>
                  <code>BasicMemoryFormer</code>, <code>BasicRetriever</code>,{" "}
                  <code>lexicalScore</code>, <code>recencyScore</code>.
                </td>
              </tr>
              <tr>
                <td>Storage adapters</td>
                <td>
                  <code>packages/storage/src</code>
                </td>
                <td>
                  <code>InMemoryStore</code> (and future database stores).
                </td>
              </tr>
              <tr>
                <td>Developer tooling</td>
                <td>
                  <code>apps/playground</code>, <code>apps/docs</code>
                </td>
                <td>Interactive inspector UI and documentation website.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="pipelines">
        <h2>Execution pipelines</h2>
        <p>
          Every public operation maps directly to a deterministic pipeline that
          returns structured data rather than emitting side-effect logs.
        </p>
        <pre className="diagram-pre">{PIPELINE_DIAGRAM}</pre>
      </section>

      <section className="docs-section" id="design-rules">
        <h2>Design guardrails for V0.1</h2>
        <ul>
          <li>
            <strong>No provider lock-in:</strong> the runtime imports only
            interfaces and works without any LLM API key or external database.
          </li>
          <li>
            <strong>Scope enforcement before scoring:</strong> authorization and
            scope filters run during candidate listing, never as optional score
            weights.
          </li>
          <li>
            <strong>Browser and Node compatibility:</strong> all three runtime
            packages avoid Node-only modules, using <code>performance.now()</code>{" "}
            and <code>crypto.randomUUID()</code> (with a monotonic fallback).
          </li>
          <li>
            <strong>Small vertical slice:</strong> graph memory, vector stores,
            consolidation, decay, and multi-agent orchestration are intentionally
            deferred until real usage demands them.
          </li>
        </ul>
      </section>
    </DocsShell>
  );
}
