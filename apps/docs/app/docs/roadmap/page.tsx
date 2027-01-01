import type { Metadata } from "next";
import Link from "next/link";
import { DocsShell, StatusBadge } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Roadmap — Cortex Documentation",
  description:
    "Clear status distinguishing what is Available today, Experimental, and Planned in Cortex.",
};

export default function RoadmapPage() {
  return (
    <DocsShell
      title="Roadmap & Feature Status"
      lead="Cortex labels every capability honestly so you never mistake planned direction for production-ready functionality."
    >
      <section className="docs-section" id="available">
        <h2><StatusBadge status="available" /> Available today</h2>
        <ul>
          <li>Normalized provider-independent <code>Memory</code> model with provenance, version history, and 8 explicit lifecycle states.</li>
          <li>Explicit 7-stage <strong>Remember</strong> and <strong>Recall</strong> pipelines with structured <code>FormationTrace</code> &amp; <code>RetrievalTrace</code> (<code>originalQuery</code>, <code>processedQuery</code>, per-stage counts/timings, <code>errors[]</code>).</li>
          <li>27 built-in strategy classes across search, ranking, retrieval/selection, deduplication, conflict resolution (5 resolvers), consolidation, forgetting/decay, and context selection.</li>
          <li>Hierarchical 6-level scope isolation (<code>organizationId</code> &rarr; <code>applicationId</code> &rarr; <code>namespace</code> &rarr; <code>userId</code> &rarr; <code>agentId</code> &rarr; <code>sessionId</code>) + explicit <code>query.scopes[]</code> allow-list.</li>
          <li>Memory versioning &amp; time travel (<code>cortex.memory.history()</code>, <code>cortex.memory.at()</code>), typed schemas (<code>defineMemory()</code>), and all 10 lifecycle hooks.</li>
          <li>Non-mutating Replay Debugger (<code>replayRetrieval()</code>) and benchmarking (<code>cortex.evals.compare()</code>, <code>cortex.eval()</code>, <code>ndcgAtK</code>, <code>duplicateRate</code>, <code>contradictionRate</code>, <code>contextPollution</code>, <code>tokenEfficiency</code>).</li>
          <li>5 zero-dependency adapters: SQLite (WAL + idempotent migrations), Postgres + <code>pgvector</code>, OpenAI-compatible/Anthropic/Ollama, Supermemory, and Mem0.</li>
          <li><code>@abhilov/cortex-mcp</code> (12 tools over stdio &amp; HTTP/OpenAPI 3.1), Antigravity/Claude/ChatGPT plugins, and local-first <strong>Cortex Studio</strong> (<code>npx @abhilov/cortex-studio studio</code>) with Relationships, Time Travel, Explainability, Span Waterfall, Replay, Benchmark, and <code>GET /api/runs</code>.</li>
        </ul>
      </section>

      <section className="docs-section" id="experimental">
        <h2><StatusBadge status="experimental" /> Experimental</h2>
        <ul>
          <li><strong>Declarative config resolver in <code>@abhilov/cortex-core</code>:</strong> <code>new Cortex(&#123; search, retrieval, ranking &#125;)</code> uses lightweight zero-dep built-in implementations; pair with explicit <code>@abhilov/cortex-memory</code> strategies and real embeddings for production quality.</li>
          <li><strong><code>cortex.optimize()</code> auto-tuner:</strong> evaluates a fixed 16-combo grid search and returns recommendations without mutating runtime config.</li>
          <li><strong><code>LocalHashEmbedder</code>:</strong> deterministic offline vector hashing ideal for tests, CI, and Studio demos — swap in <code>OpenAICompatibleEmbedder</code> or another neural embedding model for production semantic recall.</li>
          <li><strong>Deterministic conflict detector:</strong> regex slot extraction covering 6 patterns (<code>use-for</code>, <code>prefer-for</code>, <code>prefer</code>, <code>name</code>, <code>work-at</code>, <code>live-in</code>). Custom LLM-backed detectors can be injected via hooks/strategies.</li>
        </ul>
      </section>

      <section className="docs-section" id="planned">
        <h2><StatusBadge status="planned" /> Planned (not yet implemented)</h2>
        <ul>
          <li><strong>Cache-aware prompt layout in <code>ContextEngine</code>:</strong> pin immutable system/tool prefixes at token zero and isolate volatile recalled memories at the tail to protect Anthropic/OpenAI prompt caching.</li>
          <li><strong>True bitemporal queries:</strong> separate <em>valid time</em> (<code>validAt</code>) and <em>system ingestion time</em> (<code>ingestedAt</code>) query axes for late-arriving facts.</li>
          <li><strong>Tool-result clearing &amp; external pointer storage:</strong> store oversized JSON/CSV/log outputs outside the active window and inject compact summaries + fetch IDs to mitigate context rot.</li>
          <li><strong>Out-of-band &ldquo;dreaming&rdquo; consolidation workers:</strong> background batch distillation turning session transcripts into updated semantic profiles and runbooks while agents are idle.</li>
          <li><strong>Standardized benchmark loaders:</strong> native loaders for <code>LongMemEval</code> and <code>LoCoMo</code> datasets alongside custom <code>memory-eval.json</code> files.</li>
          <li><strong>Subagent context isolation presets:</strong> templates keeping noisy intermediate logs in ephemeral scopes while promoting only verified conclusions to shared memory.</li>
          <li><strong>Additional adapters &amp; publishing:</strong> Zep adapter, Qdrant/Pinecone vector adapters, JSON file-backed eval run persistence across Studio restarts, and public npm release of <code>@abhilov/cortex-*</code> packages (currently <code>private: true</code>).</li>
        </ul>
        <p>
          Want to contribute one of these? Start with{" "}
          <Link href="/docs/architecture">Architecture</Link> to see where each
          extension belongs.
        </p>
      </section>
    </DocsShell>
  );
}
