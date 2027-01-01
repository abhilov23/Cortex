import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Platform Guide — Cortex Documentation",
  description:
    "In-depth developer guide for explainability, lifecycle states, conflict resolvers, time travel, hierarchical scopes, typed memories, hooks, non-mutating replay, benchmarking, and auto-tuning.",
};

const EXPLAINABILITY_CODE = `const result = await cortex.recall({
  query: "What language does the user use for backend APIs?",
  scope: { organizationId: "org_acme", applicationId: "app_web", userId: "u_1" },
  limit: 3,
});

for (const c of result.trace.candidates) {
  console.log({
    id: c.memoryId,
    rank: c.rank,
    status: c.status,
    strategy: c.strategy, // e.g. "hybrid-search -> rrf -> mmr"
    relevanceScore: c.relevanceScore,
    semanticScore: c.semanticScore,
    importanceScore: c.importanceScore,
    recencyScore: c.recencyScore,
    rerankScore: c.rerankScore,
    rerankAdjustment: c.rerankAdjustment,
    finalScore: c.finalScore,
    selected: c.selected,
    reason: c.reason,
  });
}`;

const CONFLICTS_CODE = `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import {
  BasicMemoryFormer,
  BasicRetriever,
  CustomConflictResolver,
  KeepBothResolver,
  PreferHighConfidenceResolver,
  PreferRecentResolver,
  SupersedeOldResolver,
} from "@abhilov/cortex-memory";

// Pick one built-in resolver strategy (or pass a custom function)
const resolver = new SupersedeOldResolver();
// Alternatives:
//   new KeepBothResolver()
//   new PreferRecentResolver()
//   new PreferHighConfidenceResolver()
//   new CustomConflictResolver((incoming, existing, slot, ctx) => ({
//     strategy: "custom",
//     winner: incoming.confidence > 0.85 ? "incoming" : "existing",
//     reason: \`Threshold gate on slot "\${slot}".\`,
//   }))

const store = new InMemoryStore();
const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new BasicRetriever(store),
  conflictResolver: resolver,
  traceStore: new InMemoryTraceStore(),
});

const scope = { userId: "u_1" };
await cortex.remember({ content: "User prefers Python.", scope });
await cortex.remember({ content: "User now prefers TypeScript.", scope });

// History is preserved: old record is marked "superseded" with validUntil & supersededBy.
// It is excluded from default active recall but still readable via cortex.memory.history().`;

const TIME_TRAVEL_CODE = `// 1. Inspect every lifecycle transition for one memory
const history = await cortex.memory.history(memoryId);
for (const entry of history) {
  console.log(
    entry.version,
    \`\${entry.fromStatus ?? "?"} -> \${entry.toStatus ?? entry.event}\`,
    entry.strategy,
    entry.reason,
  );
}

// 2. Reconstruct content, status, and version at any historical point
const snapshot = await cortex.memory.at({
  memoryId,
  timestamp: "2027-01-01T00:00:00.000Z", // accepts Date or ISO string
});

if (snapshot) {
  console.log(snapshot.content, snapshot.status, snapshot.version, snapshot.entry);
}`;

const SCOPES_CODE = `// Hierarchy: organizationId -> applicationId -> namespace -> userId -> agentId -> sessionId
const userScope = {
  organizationId: "org_acme",
  applicationId: "app_support",
  namespace: "prod",
  userId: "user_42",
  agentId: "agent_billing",
  sessionId: "sess_1",
};

await cortex.remember({
  content: "Customer prefers invoice PDFs sent on Mondays.",
  scope: userScope,
});

// Exact scope isolation prevents accidental cross-user or cross-agent leakage
const otherUser = await cortex.recall({
  query: "invoice format",
  scope: { ...userScope, userId: "user_99" },
});
// otherUser.memories.length === 0

// Explicitly opt into multi-scope retrieval with RetrievalQuery.scopes allow-list
const multi = await cortex.recall({
  query: "invoice format",
  scope: userScope,
  scopes: [
    { organizationId: "org_acme", applicationId: "app_support", namespace: "prod", userId: "user_42", agentId: "agent_billing" },
    { organizationId: "org_acme", applicationId: "app_support", namespace: "prod", userId: "user_42", agentId: "agent_shared" },
  ],
});`;

const TYPED_MEMORY_CODE = `const PreferenceMemory = cortex.defineMemory({
  name: "preference",
  schema: {
    subject: "string",
    preference: "string",
    confidence: "number",
    pinned: "boolean",
  },
  // Optional formatter controls the semantic text stored for vector/lexical search
  format: (data) =>
    \`User prefers \${String(data.preference)} for \${String(data.subject)}.\`,
});

// Runtime validation throws CortexConfigError on mismatched field types
PreferenceMemory.validate({
  subject: "backend",
  preference: "TypeScript",
  confidence: 0.95,
  pinned: true,
});

// Writes both semantic content and metadata: { memorySchema: "preference", structured: { ... } }
const saved = await PreferenceMemory.create(
  { subject: "backend", preference: "TypeScript", confidence: 0.95, pinned: true },
  { userId: "user_42" },
  { source: "onboarding", correlationId: "req_onboarding_1" },
);`;

const HOOKS_CODE = `const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
  ranker: new ReciprocalRankFusion({ k: 60 }),
  retriever: new MMRRetriever({ lambda: 0.6 }),
  consolidator: new SemanticConsolidator(),
  hooks: {
    // Rewrite, redact, or enrich raw observations before formation
    beforeRemember: async (input) => ({
      ...input,
      content: input.content.replace(/sk-[a-zA-Z0-9]+/g, "[REDACTED_KEY]"),
    }),
    afterRemember: async ({ memories, scope }) => {
      metrics.increment("cortex.remember", memories.length, scope);
    },

    // Filter candidate pools (e.g., tenant authorization / ACL checks)
    beforeSearch: async ({ memories, scope }) =>
      memories.filter((m) => m.metadata?.clearance !== "restricted" || scope.agentId === "admin"),
    afterSearch: async ({ hits }) => hits,

    // Apply domain-specific ranking boosts or custom policy gates
    beforeRank: async ({ hits }) => hits,
    afterRank: async ({ hits }) =>
      hits.map((h) => ({
        ...h,
        score: h.memory.metadata?.pinned ? h.score + 0.1 : h.score,
      })),

    beforeRetrieve: async ({ hits }) => hits,
    afterRetrieve: async ({ query, selected, rejected }) => {
      auditLog.write({ query, selectedIds: selected.map((s) => s.memory.id), rejectedCount: rejected.length });
    },

    beforeConsolidate: async ({ memories }) => memories,
    afterConsolidate: async ({ plan }) => {
      console.log("Consolidation groups:", plan.groups.length);
    },
  },
});`;

const REPLAY_CODE = `import { buildReplaySpec, replayRetrieval } from "@abhilov/cortex-memory";

// Frozen snapshot of production memories (read-only)
const snapshotMemories = await store.list({ userId: "user_42" });

const diff = await replayRetrieval({
  memories: snapshotMemories, // cloned into an isolated InMemoryStore
  query: "backend API language",
  scope: { userId: "user_42" },
  limit: 4,
  tokenBudget: 96,
  expectedTerms: ["typescript"],
  original: buildReplaySpec({
    label: "Original (Hybrid + RRF + Top-K)",
    search: "hybrid",
    ranking: "rrf",
    retrieval: "topk",
    semanticWeight: 0.7,
  }),
  replay: buildReplaySpec({
    label: "Replay (BM25 + Weighted + MMR)",
    search: "bm25",
    ranking: "weighted",
    retrieval: "mmr",
    lambda: 0.6,
  }),
});

console.log(diff.mutatedProduction); // always false
console.log(diff.deltas);            // latencyMs, tokensUsed, contextSize, recallAtK, precisionAtK, mrr
console.log(diff.rankingChanges);    // kept | added | dropped | unchanged_rejected with rank delta`;

const BENCHMARK_AND_OPTIMIZE_CODE = `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import {
  BasicMemoryFormer,
  BasicRetriever,
  CortexEvaluator,
  benchmarkPipelines,
  optimizePipeline,
} from "@abhilov/cortex-memory";

const store = new InMemoryStore();
const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new BasicRetriever(store),
  evaluator: new CortexEvaluator(),
});

// 1. Compare named pipelines ("bm25", "vector", "hybrid", "hybrid-mmr", "hybrid-threshold")
const bench = await cortex.evals.compare({
  pipelines: ["bm25", "vector", "hybrid", "hybrid-mmr"],
  // optional custom dataset: StrategyComparisonSample[]
});
console.table(
  bench.rows.map((r) => ({
    pipeline: r.label,
    recallAtK: r.recallAtK.toFixed(2),
    mrr: r.mrr.toFixed(2),
    latencyMs: r.avgLatencyMs.toFixed(2),
    tokens: r.avgTokensUsed,
  })),
);

// 2. Grid-search 16 combinations against latency & token objectives
//    Never mutates production config — returns a recommendation to inspect & apply.
const rec = await cortex.optimize({
  objective: {
    recall: "maximize",
    latency: "<50ms",
    contextTokens: "<3000",
  },
});
console.log(rec.recommended, rec.metrics, rec.explanation);

// Direct standalone helpers are also exported from @abhilov/cortex-memory:
//   await benchmarkPipelines(["bm25", "hybrid-mmr"])
//   await optimizePipeline({ objective: { latency: "<20ms" } })`;

const STUDIO_HTTP_SNIPPET = `# Time travel a single memory at an ISO timestamp
curl "http://127.0.0.1:4400/api/memories/mem_123/at?timestamp=2027-01-01T00:00:00.000Z"

# Non-mutating side-by-side replay
curl -X POST http://127.0.0.1:4400/api/replay \\
  -H "content-type: application/json" \\
  -d '{
    "query": "backend stack",
    "scope": { "namespace": "demo", "userId": "user_1" },
    "limit": 4,
    "original": { "search": "hybrid", "ranking": "rrf", "retrieval": "topk" },
    "replay": { "search": "bm25", "ranking": "weighted", "retrieval": "mmr", "lambda": 0.6 }
  }'

# Benchmark pipelines & run auto-tuner recommendation
curl -X POST http://127.0.0.1:4400/api/evals/compare \\
  -H "content-type: application/json" \\
  -d '{ "pipelines": ["bm25", "vector", "hybrid", "hybrid-mmr"] }'

curl -X POST http://127.0.0.1:4400/api/optimize \\
  -H "content-type: application/json" \\
  -d '{ "objective": { "recall": "maximize", "latency": "<50ms", "contextTokens": "<3000" } }'`;

export default function PlatformGuidePage() {
  return (
    <DocsShell
      title="Platform Guide"
      lead="Complete developer handbook for observable memory infrastructure: Store → Retrieve → Explain → Trace → Replay → Evaluate → Compare → Tune."
    >
      <section className="docs-section" id="overview">
        <h2>End-to-end debugging workflow</h2>
        <p>
          Every platform capability is exposed through zero-dependency contracts in{" "}
          <code>@abhilov/cortex-core</code> and built-in implementations in{" "}
          <code>@abhilov/cortex-memory</code>. Built-in strategies implement the exact
          same interfaces open to third-party plugins.
        </p>
        <div className="formula-box">
          Agent wrong &rarr; Open trace &rarr; Explainability drawer &rarr; Find ranking/lifecycle gap &rarr; Replay side-by-side &rarr; Eval compare &rarr; Optimize &rarr; Apply config
        </div>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Core Interface</th>
                <th>Alias</th>
                <th>Package Implementations</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>MemoryStore</code></td>
                <td><code>MemoryStore</code></td>
                <td><code>InMemoryStore</code>, <code>JsonFileMemoryStore</code>, <code>SqliteMemoryStore</code>, <code>PostgresMemoryStore</code>, <code>SupermemoryStore</code>, <code>Mem0Store</code></td>
              </tr>
              <tr>
                <td><code>SearchStrategy</code></td>
                <td><code>Searcher</code></td>
                <td><code>BM25Search</code>, <code>VectorSearch</code>, <code>HybridSearch</code></td>
              </tr>
              <tr>
                <td><code>SelectionStrategy</code></td>
                <td><code>Retriever</code> / <code>SelectionStrategy</code></td>
                <td><code>TopKRetriever</code>, <code>ThresholdRetriever</code>, <code>MMRRetriever</code> (+ full <code>BasicRetriever</code>, <code>HybridRetriever</code>)</td>
              </tr>
              <tr>
                <td><code>RankingStrategy</code></td>
                <td><code>Ranker</code></td>
                <td><code>CosineRanking</code>, <code>WeightedFusionRanker</code>, <code>ReciprocalRankFusion</code></td>
              </tr>
              <tr>
                <td><code>ConsolidationStrategy</code></td>
                <td><code>Consolidator</code></td>
                <td><code>SimilarityConsolidator</code>, <code>SemanticConsolidator</code>, <code>TimeWindowConsolidator</code></td>
              </tr>
              <tr>
                <td><code>ConflictResolverStrategy</code></td>
                <td><code>ConflictResolver</code></td>
                <td><code>KeepBothResolver</code>, <code>SupersedeOldResolver</code>, <code>PreferRecentResolver</code>, <code>PreferHighConfidenceResolver</code>, <code>CustomConflictResolver</code></td>
              </tr>
              <tr>
                <td><code>ForgettingStrategy</code></td>
                <td><code>DecayStrategy</code></td>
                <td><code>TTLForgetter</code>, <code>LRUForgetter</code>, <code>ImportanceDecayForgetter</code>, <code>TemporalDecayForgetter</code></td>
              </tr>
              <tr>
                <td><code>ContextSelectionStrategy</code></td>
                <td><code>ContextSelector</code></td>
                <td><code>RelevanceFirstSelector</code>, <code>TokenBudgetGreedySelector</code>, <code>DiversityAwareSelector</code></td>
              </tr>
              <tr>
                <td><code>EvaluatorStrategy</code></td>
                <td><code>Evaluator</code></td>
                <td><code>CortexEvaluator</code></td>
              </tr>
              <tr>
                <td><code>TraceStore</code></td>
                <td><code>Tracer</code></td>
                <td><code>InMemoryTraceStore</code>, <code>JsonFileTraceStore</code>, <code>SqliteTraceStore</code></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="explainability">
        <h2>1. Memory explainability</h2>
        <p>
          Every candidate evaluated during <code>cortex.recall()</code> emits a{" "}
          <code>RetrievalCandidateTrace</code> carrying per-signal scores,
          pre/post rerank deltas, the responsible strategy chain, selection
          outcome, and human-readable exclusion reason.
        </p>
        <CodeBlock filename="explain.ts" code={EXPLAINABILITY_CODE} />
        <div className="callout">
          <strong>Studio UI:</strong> Open <strong>Retrieval Explorer</strong>{" "}
          and click any selected or rejected card to expand the{" "}
          <em>&ldquo;Why did Cortex retrieve/reject this memory?&rdquo;</em>{" "}
          explainability drawer with exact signal bars and strategy attribution.
        </div>
      </section>

      <section className="docs-section" id="lifecycle">
        <h2>2. Explicit memory lifecycle state machine</h2>
        <p>
          Memories move through explicit states recorded on every{" "}
          <code>MemoryHistoryEntry</code> with <code>fromStatus</code>,{" "}
          <code>toStatus</code>, <code>version</code>, and the responsible{" "}
          <code>strategy</code>.
        </p>
        <div className="formula-box">
          candidate &rarr; active &rarr; reinforced &rarr; consolidated &rarr; decayed &rarr; archived (or superseded / expired)
        </div>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Recallable by default?</th>
                <th>Triggered by</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>candidate</code></td>
                <td>No (transient)</td>
                <td>Extracted inside <code>MemoryFormer</code> before acceptance.</td>
              </tr>
              <tr>
                <td><code>active</code></td>
                <td>Yes</td>
                <td><code>remember()</code> accepted and stored candidate v1.</td>
              </tr>
              <tr>
                <td><code>reinforced</code></td>
                <td>Yes</td>
                <td>Duplicate match in exact scope via normalized hash or <code>deduplicator</code>; boosts <code>strength</code> by <code>+0.15</code> (capped at <code>1</code>).</td>
              </tr>
              <tr>
                <td><code>consolidated</code></td>
                <td>Yes</td>
                <td><code>cortex.consolidate(scope, &#123; dryRun: false &#125;)</code> primary merged record.</td>
              </tr>
              <tr>
                <td><code>decayed</code></td>
                <td>No</td>
                <td><code>cortex.forgetStale(scope, &#123; dryRun: false &#125;)</code> with action <code>&quot;decay&quot;</code>.</td>
              </tr>
              <tr>
                <td><code>superseded</code></td>
                <td>No</td>
                <td>Conflict resolver picks incoming claim or consolidation merges secondary memory; sets <code>validUntil</code> &amp; <code>supersededBy</code>.</td>
              </tr>
              <tr>
                <td><code>archived</code></td>
                <td>No</td>
                <td>Conflict resolver keeps existing claim or explicit <code>lifecycle.archive()</code> / forgetting action <code>&quot;archive&quot;</code>.</td>
              </tr>
              <tr>
                <td><code>expired</code></td>
                <td>No</td>
                <td>TTL elapsed or forgetting action <code>&quot;expire&quot;</code>.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="conflicts">
        <h2>3. Conflict detection &amp; resolution</h2>
        <p>
          <code>detectConflicts()</code> checks both first-person and
          third-person statements (e.g., <code>&quot;User prefers Python.&quot;</code>{" "}
          vs <code>&quot;User now prefers TypeScript.&quot;</code>) against all
          recallable memories (<code>active</code>, <code>reinforced</code>,{" "}
          <code>consolidated</code>) in the exact same scope. Historical
          information is never silently overwritten.
        </p>
        <CodeBlock filename="conflicts.ts" code={CONFLICTS_CODE} />
      </section>

      <section className="docs-section" id="time-travel">
        <h2>4. Memory versioning &amp; time travel</h2>
        <p>
          Every creation, reinforcement, conflict resolution, consolidation,
          decay, archival, or expiry appends a <code>MemoryHistoryEntry</code>.
          Use <code>cortex.memory.history(id)</code> for the full audit trail
          and <code>cortex.memory.at(&#123; memoryId, timestamp &#125;)</code> to
          inspect state at any point in time.
        </p>
        <CodeBlock filename="time-travel.ts" code={TIME_TRAVEL_CODE} />
      </section>

      <section className="docs-section" id="scopes">
        <h2>5. Hierarchical &amp; multi-scope isolation</h2>
        <p>
          <code>MemoryScope</code> supports six hierarchical isolation keys:{" "}
          <code>organizationId</code>, <code>applicationId</code>,{" "}
          <code>namespace</code>, <code>userId</code>, <code>agentId</code>, and{" "}
          <code>sessionId</code>. Filtering runs at storage listing time — never
          as ranking penalties — so cross-tenant or cross-agent leakage cannot
          happen by accident. Pass <code>scopes: MemoryScope[]</code> on{" "}
          <code>recall()</code> when an agent must intentionally search multiple
          authorized scopes.
        </p>
        <CodeBlock filename="scopes.ts" code={SCOPES_CODE} />
      </section>

      <section className="docs-section" id="typed-memories">
        <h2>6. Typed memories with runtime validation</h2>
        <p>
          <code>cortex.defineMemory()</code> registers a schema of{" "}
          <code>&quot;string&quot; | &quot;number&quot; | &quot;boolean&quot;</code>{" "}
          fields. Calling <code>.create(data, scope, options)</code> validates
          every field at runtime (throwing <code>CortexConfigError</code> on
          mismatch), persists structured fields under{" "}
          <code>metadata.structured</code>, and generates searchable text via
          your optional <code>format</code> function.
        </p>
        <CodeBlock filename="typed-memory.ts" code={TYPED_MEMORY_CODE} />
      </section>

      <section className="docs-section" id="hooks">
        <h2>7. Lifecycle hooks &amp; middleware</h2>
        <p>
          Intercept any stage of the pipeline without forking Cortex internals.
          All ten hooks are optional and accept sync or async handlers. Hooks
          returning a modified value replace the stage&apos;s working payload;
          returning <code>undefined</code> passes data through unchanged.
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Hook</th>
                <th>Runs when</th>
                <th>Common uses</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>beforeRemember</code> / <code>afterRemember</code></td>
                <td>Around formation &amp; storage in <code>remember()</code></td>
                <td>PII redaction, schema guards, metrics, webhooks</td>
              </tr>
              <tr>
                <td><code>beforeSearch</code> / <code>afterSearch</code></td>
                <td>Around <code>searcher.search()</code> in pipeline <code>recall()</code></td>
                <td>ACL/clearance filtering, score logging, cache lookups</td>
              </tr>
              <tr>
                <td><code>beforeRank</code> / <code>afterRank</code></td>
                <td>Around <code>ranker.rank()</code> in pipeline <code>recall()</code></td>
                <td>Custom domain boosts, pinning, penalty policies</td>
              </tr>
              <tr>
                <td><code>beforeRetrieve</code> / <code>afterRetrieve</code></td>
                <td>Around selection strategy in pipeline <code>recall()</code></td>
                <td>Diversity guards, audit logging, budget shaping</td>
              </tr>
              <tr>
                <td><code>beforeConsolidate</code> / <code>afterConsolidate</code></td>
                <td>Around <code>cortex.consolidate()</code></td>
                <td>Excluding pinned facts, notifying operators</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="callout">
          <strong>Important:</strong> <code>beforeSearch</code>,{" "}
          <code>afterSearch</code>, <code>beforeRank</code>,{" "}
          <code>afterRank</code>, <code>beforeRetrieve</code>, and{" "}
          <code>afterRetrieve</code> execute when Cortex runs the modular
          strategy pipeline (<code>searcher</code> or <code>ranker</code>{" "}
          configured). When only a monolithic <code>Retriever</code> is passed,{" "}
          <code>recall()</code> delegates directly to{" "}
          <code>retriever.retrieve()</code>.
        </div>
        <CodeBlock filename="hooks.ts" code={HOOKS_CODE} />
      </section>

      <section className="docs-section" id="replay">
        <h2>8. Non-mutating replay debugger</h2>
        <p>
          <code>replayRetrieval()</code> clones a frozen snapshot of memories
          into an isolated <code>InMemoryStore</code>, runs your original and
          candidate pipelines side-by-side, and returns exact rank shifts,
          added/dropped items, final context strings, and metric deltas.{" "}
          <code>mutatedProduction</code> is statically typed as{" "}
          <code>false</code>.
        </p>
        <CodeBlock filename="replay.ts" code={REPLAY_CODE} />
      </section>

      <section className="docs-section" id="benchmarking">
        <h2>9. Algorithm benchmarking (<code>evals.compare</code>)</h2>
        <p>
          Attach <code>new CortexEvaluator()</code> to enable{" "}
          <code>cortex.evals.compare()</code> with five named built-in presets:{" "}
          <code>bm25</code>, <code>vector</code>, <code>hybrid</code>,{" "}
          <code>hybrid-mmr</code>, and <code>hybrid-threshold</code>. Supply
          your own <code>StrategyComparisonSample[]</code> dataset or omit it to
          run against <code>DEFAULT_STRATEGY_BENCHMARK_DATASET</code>.
        </p>
      </section>

      <section className="docs-section" id="optimize">
        <h2>10. Strategy recommendation &amp; auto-tuning</h2>
        <p>
          <code>cortex.optimize()</code> evaluates a 16-combination grid across
          search strategies (<code>bm25</code>, <code>vector</code>,{" "}
          <code>hybrid 0.5/0.5</code>, <code>hybrid 0.72/0.28</code>), rankers
          (<code>weighted</code>, <code>rrf</code>), and retrievers (
          <code>top-k</code>, <code>mmr 0.64</code>), filters candidates by your{" "}
          <code>latency</code> and <code>contextTokens</code> objectives, and
          returns a ranked recommendation without ever mutating runtime config.
        </p>
        <CodeBlock filename="benchmark-and-optimize.ts" code={BENCHMARK_AND_OPTIMIZE_CODE} />
      </section>

      <section className="docs-section" id="studio-http">
        <h2>Using platform APIs from Cortex Studio HTTP</h2>
        <p>
          All platform workflows are also exposed over local HTTP when{" "}
          <code>npx @abhilov/cortex-studio studio</code> is running at{" "}
          <code>127.0.0.1:4400</code>. See{" "}
          <Link href="/docs/playground#studio">Studio &amp; Portal</Link> for
          the interactive UI tabs and <Link href="/docs/api#studio-api">API Reference</Link>{" "}
          for the complete endpoint list.
        </p>
        <CodeBlock filename="terminal" code={STUDIO_HTTP_SNIPPET} />
      </section>
    </DocsShell>
  );
}
