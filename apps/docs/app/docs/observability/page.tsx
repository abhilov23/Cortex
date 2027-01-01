import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Observability, Tracing & Debugging — Cortex Documentation",
  description:
    "Understand structured Remember, Recall, and Context traces, interpret every score field, and debug missing or bad retrieval step by step.",
};

const DEBUG_CODE = `import { diagnosePipelineFailure, HybridRetriever } from "@abhilov/cortex-memory";

const report = await diagnosePipelineFailure({
  query: "What database does the user prefer?",
  expectedTerm: "postgresql",
  scope: { organizationId: "org_acme", userId: "user_1" },
  store,
  retriever: new HybridRetriever({ store, embedder }),
  modelOutput: "You use SQLite.", // optional — checks final model stage too
});

console.log(report.failedStage); // formation | storage | lifecycle | retrieval | ranking | context | model | "none"
console.log(report.checks);      // evidence per stage
console.log(report.suggestions); // concrete next actions`;

export default function ObservabilityPage() {
  return (
    <DocsShell
      title="Observability & Tracing"
      lead="Tracing is a core Cortex primitive, not console logging. Every remember(), recall(), lifecycle transition, and context assembly emits structured data so you can answer: Why did the agent retrieve this memory?"
      status="available"
    >
      <section className="docs-section" id="conceptual-trace">
        <h2>Anatomy of a Recall trace</h2>
        <p>
          Every recall trace exposes <code>originalQuery</code>,{" "}
          <code>processedQuery</code>, explicit <code>stages[]</code> with per-stage
          counts and latency, <code>candidates[]</code>, and <code>errors[]</code>:
        </p>
        <div className="trace-card-sample">
          <div className="trace-card-row">
            <span><strong>Recall</strong>: &ldquo;What database does the user prefer?&rdquo;</span>
            <span>processed: &ldquo;database prefer&rdquo;</span>
          </div>
          <div className="trace-card-row"><span>01 Query &amp; 02 Query Processing</span><span>1 &rarr; 1</span></div>
          <div className="trace-card-row"><span>03 Candidate Generation</span><span>42 in scope &rarr; 12 recallable</span></div>
          <div className="trace-card-row"><span>04 Retrieval (hybrid-search)</span><span>12 scored</span></div>
          <div className="trace-card-row"><span>05 Ranking (rrf, k=60)</span><span>12 ranked</span></div>
          <div className="trace-card-row"><span>06 Filtering (mmr, limit=5)</span><span>5 selected / 7 rejected</span></div>
          <div className="trace-card-row"><span>07 Context Assembly</span><span>handoff to ContextEngine</span></div>
        </div>
        <p>
          (Stage counts above are illustrative examples showing the trace layout;
          real timings in your app are recorded in milliseconds via{" "}
          <code>performance.now()</code>.)
        </p>
      </section>

      <section className="docs-section" id="candidate-card">
        <h2>Inspecting an individual candidate</h2>
        <div className="trace-card-sample">
          <div className="trace-card-row">
            <span><strong>Memory</strong>: &ldquo;User prefers PostgreSQL&rdquo;</span>
            <span style={{ color: "var(--color-selected-ink)" }}><strong>SELECTED</strong></span>
          </div>
          <div className="trace-card-row"><span><code>semanticScore</code></span><span>cosine similarity vs query embedding</span></div>
          <div className="trace-card-row"><span><code>relevanceScore</code></span><span>keyword / BM25 overlap score</span></div>
          <div className="trace-card-row"><span><code>recencyScore</code></span><span>exp(-ageDays / 30) freshness</span></div>
          <div className="trace-card-row"><span><code>importanceScore</code></span><span>stored durable weight [0, 1]</span></div>
          <div className="trace-card-row"><span><code>rerankScore</code> / <code>rerankAdjustment</code></span><span>post-rerank score &amp; delta (e.g. -0.12 conflict penalty)</span></div>
          <div className="trace-card-row"><span><code>strategy</code></span><span>responsible pipeline (e.g. hybrid-search &rarr; rrf &rarr; mmr)</span></div>
          <div className="trace-card-row"><span><code>finalScore</code> &amp; <code>reason</code></span><span>decision score + exact select/reject explanation</span></div>
        </div>
      </section>

      <section className="docs-section" id="trace-kinds">
        <h2>All 8 structured trace kinds</h2>
        <p>
          Attach <code>InMemoryTraceStore</code>, <code>JsonFileTraceStore</code>,
          or <code>SqliteTraceStore</code> to persist correlated timelines
          across <code>formation</code>, <code>storage</code>,{" "}
          <code>lifecycle</code>, <code>consolidation</code>, <code>decay</code>,{" "}
          <code>retrieval</code>, <code>context</code>, and{" "}
          <code>model_call</code>. Forward externally with{" "}
          <code>createJsonlTraceSink()</code>,{" "}
          <code>createWebhookTraceSink()</code>, or{" "}
          <code>createOtlpTraceSink()</code>.
        </p>
      </section>

      <section className="docs-section" id="debugging">
        <h2>Debugging bad retrieval</h2>
        <ol>
          <li><strong>Check scope first:</strong> verify all 6 keys (<code>organizationId</code>, <code>applicationId</code>, <code>namespace</code>, <code>userId</code>, <code>agentId</code>, <code>sessionId</code>) match between <code>remember()</code> and <code>recall()</code>.</li>
          <li><strong>Check lifecycle state:</strong> superseded, decayed, archived, and expired records are excluded by default (pass <code>asOf</code> for historical checks).</li>
          <li><strong>Check score vs cutoff:</strong> inspect <code>candidates[]</code> in Retrieval Explorer to see whether a memory ranked below <code>limit</code> or <code>minScore</code>.</li>
          <li><strong>Run 7-stage diagnosis:</strong> pinpoint the exact failing stage programmatically or inside Cortex Studio Diagnostics (<code>7</code>).</li>
        </ol>
        <CodeBlock filename="debug.ts" code={DEBUG_CODE} />
        <p>
          Next step: measure changes objectively in{" "}
          <Link href="/docs/evaluations">Evaluations &amp; Experiments</Link>.
        </p>
      </section>
    </DocsShell>
  );
}
