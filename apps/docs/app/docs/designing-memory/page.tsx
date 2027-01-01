import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell, StatusBadge } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Designing Memory — Cortex Documentation",
  description:
    "Design your agent's memory architecture with Cortex's implemented search, retrieval, ranking, temporal, and filtering strategies.",
};

const DECLARATIVE_EXAMPLE = `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "@abhilov/cortex-memory";

// Declarative config works directly with zero deps from @abhilov/cortex-core
const cortex = new Cortex({
  store: new InMemoryStore(),
  former: new BasicMemoryFormer(),
  search: { strategy: "hybrid", semanticWeight: 0.7, keywordWeight: 0.3 },
  retrieval: { strategy: "mmr", lambda: 0.65 },
  ranking: { strategy: "rrf", k: 60 },
  traceStore: new InMemoryTraceStore(),
});`;

const CLASS_STRATEGIES_EXAMPLE = `import { Cortex } from "@abhilov/cortex-core";
import {
  BasicMemoryFormer,
  DiversityAwareSelector,
  HybridSearch,
  ImportanceDecayForgetter,
  LocalHashEmbedder,
  MMRRetriever,
  ReciprocalRankFusion,
  SemanticConsolidator,
  SemanticDeduplicator,
  SupersedeOldResolver,
} from "@abhilov/cortex-memory";
import { InMemoryStore } from "@abhilov/cortex-storage";

const cortex = new Cortex({
  store: new InMemoryStore(),
  former: new BasicMemoryFormer(),
  searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
  ranker: new ReciprocalRankFusion({ k: 60 }),
  retriever: new MMRRetriever({ lambda: 0.64 }),
  deduplicator: new SemanticDeduplicator({ threshold: 0.8 }),
  conflictResolver: new SupersedeOldResolver(),
  consolidator: new SemanticConsolidator(),
  forgetter: new ImportanceDecayForgetter(),
  contextSelector: new DiversityAwareSelector({ maxSimilarity: 0.85 }),
  embedder: new LocalHashEmbedder(128),
});`;

const TEMPORAL_FILTER_EXAMPLE = `// Temporal point-in-time query (asOf)
const janFact = await cortex.recall({
  query: "package manager preference",
  scope: { organizationId: "org_acme", userId: "user_1" },
  asOf: new Date("2026-01-20T00:00:00Z"),
});

// Metadata + status + type filtering directly at storage listing
const prodEntities = await store.list({
  organizationId: "org_acme",
  applicationId: "app_web",
  namespace: "prod",
  userId: "user_1",
  type: "semantic",
  status: "active",
  metadata: { env: "prod" },
});`;

export default function DesigningMemoryPage() {
  return (
    <DocsShell
      title="Designing Memory"
      lead="Instead of calling a black-box store, Cortex lets you explicitly design your search, retrieval, ranking, filtering, and lifecycle pipeline — then swap and measure every decision."
      status="available"
    >
      <section className="docs-section" id="declarative-vs-class">
        <h2>Two ways to configure a pipeline</h2>
        <p>
          Start fast with <strong>declarative config</strong> directly in{" "}
          <code>@abhilov/cortex-core</code> <StatusBadge status="experimental" />, or
          inject <strong>class-based strategies</strong> from{" "}
          <code>@abhilov/cortex-memory</code> <StatusBadge status="available" /> (or your
          own custom implementations of the same public interfaces).
        </p>
        <CodeBlock filename="declarative.ts" code={DECLARATIVE_EXAMPLE} />
        <CodeBlock filename="strategies.ts" code={CLASS_STRATEGIES_EXAMPLE} />
      </section>

      <section className="docs-section" id="search">
        <h2>Search strategies</h2>

        <h3>Keyword Search (<code>BM25Search</code> / <code>strategy: &quot;bm25&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> ranks candidates by normalized term frequency and inverse document frequency.</li>
          <li><strong>When to use it:</strong> exact identifiers, error codes, repo names, package names, and version numbers.</li>
          <li><strong>Advantages:</strong> ultra-fast, zero embeddings needed, predictable exact matches.</li>
          <li><strong>Limitations:</strong> misses paraphrases with zero token overlap (e.g., <em>&ldquo;server language&rdquo;</em> vs <em>&ldquo;backend TypeScript&rdquo;</em>).</li>
        </ul>

        <h3>Semantic / Vector Search (<code>VectorSearch</code> / <code>strategy: &quot;vector&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> embeds query and memories and scores candidates by cosine similarity.</li>
          <li><strong>When to use it:</strong> natural-language questions, paraphrases, and conceptual recall.</li>
          <li><strong>Advantages:</strong> bridges vocabulary gaps across phrasing styles.</li>
          <li><strong>Limitations:</strong> can retrieve outdated or opposite claims if paired without lifecycle/temporal filtering; quality depends on your <code>EmbeddingProvider</code> (default <code>LocalHashEmbedder</code> is offline/deterministic, not a neural model).</li>
        </ul>

        <h3>Hybrid Search (<code>HybridSearch</code> / <code>strategy: &quot;hybrid&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> combines semantic cosine similarity and keyword/BM25 overlap with configurable <code>semanticWeight</code> and <code>keywordWeight</code>.</li>
          <li><strong>When to use it:</strong> default starting point for production AI agents mixing factual names and conversational queries.</li>
          <li><strong>Advantages:</strong> retains exact-match precision while capturing paraphrases.</li>
          <li><strong>Limitations:</strong> requires balancing two weights — test via <Link href="/docs/evaluations">Evaluations</Link> rather than guessing.</li>
        </ul>
      </section>

      <section className="docs-section" id="ranking">
        <h2>Ranking strategies</h2>

        <h3>Weighted Fusion (<code>WeightedFusionRanker</code> / <code>strategy: &quot;weighted&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> blends search relevance, importance, recency decay, and confidence using linear weights.</li>
          <li><strong>When to use it:</strong> when you want direct, transparent knobs over recency vs relevance.</li>
          <li><strong>Limitations:</strong> sensitive to score scale differences when swapping embedders or search algorithms.</li>
        </ul>

        <h3>Reciprocal Rank Fusion (<code>ReciprocalRankFusion</code> / <code>strategy: &quot;rrf&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> fuses rankings by position using <code>1 / (k + rank)</code> (default <code>k = 60</code>).</li>
          <li><strong>When to use it:</strong> combining lexical and semantic lists without calibrating raw score magnitudes.</li>
          <li><strong>Advantages:</strong> scale-invariant, stable across datasets, boosts candidates agreed on by multiple signals.</li>
          <li><strong>Limitations:</strong> discards raw score gap magnitude (a huge margin and a tiny tie break look similar once converted to ranks).</li>
        </ul>

        <h3>Cosine Ranking (<code>CosineRanking</code> / <code>strategy: &quot;cosine&quot;</code>)</h3>
        <ul>
          <li><strong>What it is:</strong> orders strictly by semantic cosine similarity.</li>
          <li><strong>When to use it:</strong> pure embedding similarity baselines and A/B experiments.</li>
        </ul>
      </section>

      <section className="docs-section" id="retrieval">
        <h2>Retrieval &amp; filtering strategies</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Strategy</th>
                <th>Behavior</th>
                <th>Best for</th>
                <th>Limitation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>TopKRetriever</code> (<code>&quot;topk&quot;</code>)</td>
                <td>Takes the top <code>limit</code> ranked items.</td>
                <td>Simple predictable prompt counts.</td>
                <td>Can return near-duplicate memories or low-score noise.</td>
              </tr>
              <tr>
                <td><code>ThresholdRetriever</code> (<code>&quot;threshold&quot;</code>)</td>
                <td>Drops items below <code>minScore</code> before capping at <code>limit</code>.</td>
                <td>Preventing context pollution when nothing matches.</td>
                <td>Wrong threshold can drop everything (recall = 0).</td>
              </tr>
              <tr>
                <td><code>MMRRetriever</code> (<code>&quot;mmr&quot;</code>)</td>
                <td>Maximal Marginal Relevance trading relevance vs diversity via <code>lambda</code>.</td>
                <td>Rich multi-fact contexts with tight token budgets.</td>
                <td>Slightly higher CPU cost comparing pairwise similarity.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>Temporal retrieval &amp; metadata filtering</h3>
        <p>
          Pass <code>asOf</code> to <code>cortex.recall()</code> to inspect
          facts valid at a historical timestamp (<code>validFrom &lt;= asOf &lt; validUntil</code>).
          Hard tenant/metadata filtering runs directly in <code>store.list()</code>{" "}
          across all 6 scope keys (<code>organizationId</code>,{" "}
          <code>applicationId</code>, <code>namespace</code>, <code>userId</code>,{" "}
          <code>agentId</code>, <code>sessionId</code>), <code>type</code>,{" "}
          <code>status</code>, <code>source</code>, and shallow{" "}
          <code>metadata</code> equality — never as soft ranking penalties.
        </p>
        <CodeBlock filename="temporal-and-metadata.ts" code={TEMPORAL_FILTER_EXAMPLE} />
        <p>
          Next step: inspect how your chosen design behaves in{" "}
          <Link href="/docs/observability">Tracing &amp; Debugging</Link>.
        </p>
      </section>
    </DocsShell>
  );
}
