import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "API Usage Reference — Cortex Documentation",
  description:
    "Complete TypeScript API reference, CortexOptions, strategy interfaces, integration recipes, and Cortex Studio local HTTP/SSE endpoints.",
};

const QUICK_SETUP = `import { Cortex, redactSensitiveText } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import {
  BasicMemoryFormer,
  CachedEmbedder,
  HybridRetriever,
  LocalHashEmbedder,
} from "@abhilov/cortex-memory";

const store = new InMemoryStore();
const traceStore = new InMemoryTraceStore();
const embedder = new CachedEmbedder(new LocalHashEmbedder(128));

const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store, embedder }),
  embedder,
  traceStore,
  redactor: redactSensitiveText,
});`;

const REMEMBER_RECALL_FORGET = `const scope = { namespace: "acme", userId: "user_42" };

// 1. Store observations (dedups duplicates, flags conflicts, emits traces)
const saved = await cortex.remember({
  content: "I prefer TypeScript and pnpm for backend services.",
  scope,
  source: "chat",
  correlationId: "req_101",
  idempotencyKey: "msg_881",
  ttlMs: 1000 * 60 * 60 * 24 * 30,
});
console.log(saved.memories[0]?.id, saved.trace.skippedCount);

// 2. Recall with hybrid scoring + point-in-time asOf filter
const recalled = await cortex.recall({
  query: "server programming stack",
  scope,
  strategy: "hybrid",
  limit: 5,
});
console.log(recalled.trace.candidates[0]?.finalScore);

// 3. Delete a memory explicitly
await cortex.forget(saved.memories[0]!.id);`;

const AGENT_ROUTE_USAGE = `import { createCortexTurnRunner } from "@abhilov/cortex-memory";

const runner = createCortexTurnRunner({ cortex, traceStore });

export async function handleChatTurn(userId: string, userMessage: string) {
  const scope = { namespace: "support-bot", userId };

  // Recall relevant memories and fit them into your prompt budget
  const pre = await runner.beforeTurn({
    query: userMessage,
    scope,
    systemPrompt: "Answer concisely using verified user context.",
    tokenBudget: 240,
  });

  // Pass pre.prompt to OpenAI, Anthropic, Vercel AI SDK, or Ollama
  const reply = await callYourModel(pre.prompt, userMessage);

  // Persist new facts + log model_call trace under the same correlationId
  await runner.afterTurn({
    correlationId: pre.correlationId,
    scope,
    userMessage,
    provider: "openai",
    model: "gpt-4o-mini",
    promptTokens: pre.context.trace.tokensUsed,
    completionTokens: reply.outputTokens,
    latencyMs: reply.latencyMs,
  });

  return { reply: reply.text, correlationId: pre.correlationId };
}`;

const LIFECYCLE_USAGE = `import {
  MemoryConsolidator,
  MemoryDecayEngine,
  MemoryLifecycle,
} from "@abhilov/cortex-memory";

const lifecycle = new MemoryLifecycle({ store, traceStore });
const conflicts = await lifecycle.listConflicts(scope);
if (conflicts[0]) {
  await lifecycle.resolveConflict(
    conflicts[0].memoryB.id,
    conflicts[0].memoryA.id,
    "supersede",
  );
}

// Preview merging near-duplicates without mutating storage
const consolidator = new MemoryConsolidator({ store, embedder, traceStore });
const preview = await consolidator.consolidate(scope, { dryRun: true });

// Evaluate half-life decay policies before applying
const decay = new MemoryDecayEngine({ store, traceStore });
const stale = await decay.evaluate(scope, { halfLifeDays: 30 });`;

const CONTEXT_USAGE = `import { ContextEngine } from "@abhilov/cortex-memory";

const engine = new ContextEngine({ embedder, traceStore });

const ctx = await engine.assemble({
  query: "backend stack",
  scope,
  tokenBudget: 160,
  deduplicate: true,
  compress: true,
  staticItems: [
    {
      id: "sys",
      sourceKind: "system",
      label: "System",
      content: "You are a senior TypeScript engineer.",
      priority: 100,
    },
    ...recalled.memories.map((m) => ({
      id: m.id,
      sourceKind: "memory" as const,
      label: m.type,
      content: m.content,
      priority: 80,
    })),
  ],
});

// Send ctx.prompt to the model; inspect ctx.trace.items for drops
console.log(ctx.trace.includedCount, ctx.trace.tokensSaved);`;

const DIAGNOSE_AND_SINKS = `import {
  createJsonlTraceSink,
  createOtlpTraceSink,
  createWebhookTraceSink,
  diagnosePipelineFailure,
  MemoryGovernance,
} from "@abhilov/cortex-memory";
import { aggregateTraceStats } from "@abhilov/cortex-core";

// Forward traces to stdout JSONL, a webhook, or any OTLP/HTTP collector
traceStore.addSink(createJsonlTraceSink());
traceStore.addSink(
  createWebhookTraceSink({ url: "https://collector.example/traces" }),
);
traceStore.addSink(
  createOtlpTraceSink({
    endpoint: "http://localhost:4318/v1/traces",
    serviceName: "my-agent",
  }),
);

// Diagnose which of the 7 stages dropped an expected fact
const report = await diagnosePipelineFailure({
  query: "server programming stack",
  expectedTerm: "typescript",
  scope,
  store,
  retriever: new HybridRetriever({ store, embedder }),
  modelOutput: "You use Python.",
});
console.log(report.failedStage, report.suggestions);

// Latency, error, token, and cost rollups + GDPR export/purge
const stats = aggregateTraceStats(await traceStore.list({ limit: 200 }));
const governance = new MemoryGovernance({ store, traceStore });
const bundle = await governance.exportMemories(scope);`;

const EVALS_USAGE = `import {
  checkRegression,
  DEFAULT_EVAL_CASES,
  runEvalSuite,
  runExperiment,
} from "@abhilov/cortex-memory";

// Run the 14 built-in regression checks in CI
const evals = await runEvalSuite(DEFAULT_EVAL_CASES, {
  label: "Hybrid + Rerank",
  strategy: "hybrid",
  enableReranking: true,
  deduplicate: true,
  compress: true,
});
console.log(evals.passed, "/", evals.total);

// Benchmark Lexical vs Semantic vs Hybrid and gate MRR regressions
const exp = await runExperiment({ name: "Retrieval A/B" });
const base = exp.variants[0]!;
const best = exp.variants[exp.variants.length - 1]!;
const gate = checkRegression(base.mrr, best.mrr, "MRR", 0.05);`;

const REAL_ADAPTERS = `// Swap local SQLite WAL persistence (Node >= 22.5)
import { SqliteMemoryStore, SqliteTraceStore } from "@abhilov/cortex-adapter-sqlite";
const store = new SqliteMemoryStore("./cortex.db");
const traceStore = new SqliteTraceStore("./cortex.db");

// Or plug in Postgres + pgvector (pass any pg Pool/Client)
import { PostgresMemoryStore, PostgresVectorStore } from "@abhilov/cortex-adapter-postgres";
const pgStore = new PostgresMemoryStore(pool);
const pgVec = new PostgresVectorStore(pool);

// Or plug in OpenAI, Ollama, Anthropic, Supermemory, or Mem0
import { LLMMemoryFormer, OpenAICompatibleLLMProvider } from "@abhilov/cortex-adapter-providers";
const llm = new OpenAICompatibleLLMProvider({
  baseUrl: "http://localhost:11434/v1", // Ollama or OpenAI
  model: "llama3.2",
});
const former = new LLMMemoryFormer({ llm, traceStore });`;

const STRATEGY_PIPELINE = `import { Cortex } from "@abhilov/cortex-core";
import {
  BasicMemoryFormer,
  DiversityAwareSelector,
  HybridSearch,
  ImportanceDecayForgetter,
  MMRRetriever,
  ReciprocalRankFusion,
  SemanticConsolidator,
  SemanticDeduplicator,
} from "@abhilov/cortex-memory";

const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
  retriever: new MMRRetriever({ lambda: 0.6 }),
  ranker: new ReciprocalRankFusion({ k: 60 }),
  deduplicator: new SemanticDeduplicator({ threshold: 0.8 }),
  consolidator: new SemanticConsolidator(),
  forgetter: new ImportanceDecayForgetter(),
  contextSelector: new DiversityAwareSelector(),
  embedder,
  traceStore,
});

// Each call emits StrategyStageTrace with strategy name, config, scores & latency
const recalled = await cortex.recall({ query: "backend stack", scope, limit: 4 });
console.log(recalled.trace.pipeline);`;

const PLATFORM_RECIPES = `import {
  CortexEvaluator,
  SupersedeOldResolver,
  buildReplaySpec,
  replayRetrieval,
} from "@abhilov/cortex-memory";

// Attach conflictResolver, hooks, and evaluator on CortexOptions
const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  searcher: new HybridSearch({ semanticWeight: 0.7, keywordWeight: 0.3 }),
  ranker: new ReciprocalRankFusion({ k: 60 }),
  retriever: new MMRRetriever({ lambda: 0.6 }),
  conflictResolver: new SupersedeOldResolver(),
  evaluator: new CortexEvaluator(),
  hooks: {
    beforeRemember: async (input) => input,
    afterRank: async ({ hits }) => hits,
  },
  embedder,
  traceStore,
});

// Hierarchical scope + controlled multi-scope read
const scope = { organizationId: "org_1", applicationId: "app_1", userId: "u_1" };
const saved = await cortex.remember({ content: "User prefers Python.", scope });
const memId = saved.memories[0]!.id;

// Time travel & typed schema registration
const history = await cortex.memory.history(memId);
const atPoint = await cortex.memory.at({ memoryId: memId, timestamp: new Date() });

const Pref = cortex.defineMemory({
  name: "preference",
  schema: { subject: "string", preference: "string", confidence: "number" },
});
await Pref.create({ subject: "runtime", preference: "Node 22+", confidence: 0.95 }, scope);

// Non-mutating replay, benchmarking & auto-tuning (never mutates production config)
const replay = await replayRetrieval({
  memories: await store.list(scope),
  query: "runtime preference",
  scope,
  original: buildReplaySpec({ search: "hybrid", ranking: "rrf", retrieval: "topk" }),
  replay: buildReplaySpec({ search: "bm25", ranking: "weighted", retrieval: "mmr", lambda: 0.6 }),
});
const bench = await cortex.evals.compare({ pipelines: ["bm25", "vector", "hybrid", "hybrid-mmr"] });
const rec = await cortex.optimize({ objective: { recall: "maximize", latency: "<50ms", contextTokens: "<3000" } });`;

export default function ApiReferencePage() {
  return (
    <DocsShell
      title="API Usage Reference"
      lead="Copy-paste examples showing how apps, API routes, agent loops, and CI pipelines actually integrate Cortex. For every individual function signature and edge case, see the Complete Function Reference."
    >
      <section className="docs-section" id="cortex">
        <h2>1. Wire up Cortex in your app</h2>
        <p>
          Create one shared store, optional <code>traceStore</code>, and{" "}
          <code>Cortex</code> instance. Turn on <code>redactor</code> to scrub
          emails, phone numbers, and API keys before storage. Need every
          individual parameter, return type, error code, and helper? Open the{" "}
          <Link href="/docs/reference">Complete Function Reference</Link>.
        </p>
        <CodeBlock filename="lib/memory.ts" code={QUICK_SETUP} />
      </section>

      <section className="docs-section" id="core-calls">
        <h2>2. Store, recall, and forget</h2>
        <p>
          The public SDK stays three methods: <code>remember()</code>,{" "}
          <code>recall()</code>, and <code>forget()</code>. Every call returns
          structured trace data alongside memories.
        </p>
        <CodeBlock filename="app/chat.ts" code={REMEMBER_RECALL_FORGET} />
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Key options</th>
                <th>Returns</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>cortex.remember(input)</code></td>
                <td><code>content</code>, <code>scope</code>, <code>ttlMs</code>, <code>idempotencyKey</code>, <code>correlationId</code></td>
                <td><code>memories[]</code> + <code>FormationTrace</code></td>
              </tr>
              <tr>
                <td><code>cortex.recall(query)</code></td>
                <td><code>query</code>, <code>scope</code>, <code>scopes[]</code>, <code>strategy</code>, <code>limit</code>, <code>asOf</code>, <code>includeInactive</code></td>
                <td><code>memories[]</code> + <code>RetrievalTrace</code></td>
              </tr>
              <tr>
                <td><code>cortex.forget(id)</code></td>
                <td><code>memoryId</code></td>
                <td><code>boolean</code> + emits storage trace</td>
              </tr>
              <tr>
                <td><code>cortex.memory.history(id)</code></td>
                <td><code>memoryId</code></td>
                <td><code>MemoryHistoryEntry[]</code></td>
              </tr>
              <tr>
                <td><code>cortex.memory.at(params)</code></td>
                <td><code>memoryId</code>, <code>timestamp</code> (<code>Date | string</code>)</td>
                <td>Point-in-time <code>content</code>, <code>status</code>, <code>version</code>, <code>entry</code></td>
              </tr>
              <tr>
                <td><code>cortex.defineMemory(def)</code></td>
                <td><code>name</code>, <code>schema</code> (<code>string|number|boolean</code>), optional <code>format()</code></td>
                <td><code>&#123; validate(), create() &#125;</code></td>
              </tr>
              <tr>
                <td><code>cortex.consolidate(scope, opts?)</code></td>
                <td><code>dryRun</code> (default <code>true</code>), <code>correlationId</code></td>
                <td><code>plan</code> + <code>StrategyStageTrace</code></td>
              </tr>
              <tr>
                <td><code>cortex.forgetStale(scope, opts?)</code></td>
                <td><code>dryRun</code> (default <code>true</code>), <code>correlationId</code></td>
                <td><code>decisions[]</code> + <code>StrategyStageTrace</code></td>
              </tr>
              <tr>
                <td><code>cortex.selectContext(q, mems, budget)</code></td>
                <td><code>query</code>, <code>memories[]</code>, <code>tokenBudget</code>, <code>scope</code></td>
                <td><code>selected[]</code>, <code>dropped[]</code>, <code>tokensUsed</code>, <code>trace</code></td>
              </tr>
              <tr>
                <td><code>cortex.evals.compare(req?)</code></td>
                <td><code>dataset?</code>, <code>pipelines?: string[]</code></td>
                <td><code>EvalCompareResult</code> (<code>winnerId</code>, <code>rows[]</code>)</td>
              </tr>
              <tr>
                <td><code>cortex.optimize(req?)</code></td>
                <td><code>dataset?</code>, <code>objective: &#123; recall, latency, contextTokens &#125;</code></td>
                <td><code>OptimizeRecommendation</code> (non-mutating)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3>CortexOptions configuration</h3>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Option</th>
                <th>Required</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>store</code></td>
                <td>Yes</td>
                <td><code>MemoryStore</code> persistence adapter.</td>
              </tr>
              <tr>
                <td><code>former</code></td>
                <td>Yes</td>
                <td><code>MemoryFormer</code> candidate extractor (e.g., <code>BasicMemoryFormer</code> or <code>LLMMemoryFormer</code>).</td>
              </tr>
              <tr>
                <td><code>retriever</code> / <code>searcher</code></td>
                <td>One required</td>
                <td>Monolithic <code>Retriever</code>, pluggable <code>SelectionStrategy</code>, or <code>SearchStrategy</code>.</td>
              </tr>
              <tr>
                <td><code>ranker</code></td>
                <td>Optional</td>
                <td><code>RankingStrategy</code> (<code>CosineRanking</code>, <code>WeightedFusionRanker</code>, <code>ReciprocalRankFusion</code>).</td>
              </tr>
              <tr>
                <td><code>deduplicator</code></td>
                <td>Optional</td>
                <td><code>DeduplicationStrategy</code> used during <code>remember()</code> before reinforcement.</td>
              </tr>
              <tr>
                <td><code>conflictResolver</code></td>
                <td>Optional</td>
                <td><code>ConflictResolverStrategy</code> (<code>keep_both</code>, <code>supersede_old</code>, <code>prefer_recent</code>, <code>prefer_high_confidence</code>, <code>custom</code>).</td>
              </tr>
              <tr>
                <td><code>consolidator</code></td>
                <td>Optional</td>
                <td><code>ConsolidationStrategy</code> invoked by <code>cortex.consolidate()</code>.</td>
              </tr>
              <tr>
                <td><code>forgetter</code></td>
                <td>Optional</td>
                <td><code>ForgettingStrategy</code> invoked by <code>cortex.forgetStale()</code>.</td>
              </tr>
              <tr>
                <td><code>contextSelector</code></td>
                <td>Optional</td>
                <td><code>ContextSelectionStrategy</code> invoked by <code>cortex.selectContext()</code>.</td>
              </tr>
              <tr>
                <td><code>evaluator</code></td>
                <td>Optional</td>
                <td><code>EvaluatorStrategy</code> backing <code>evals.compare()</code> and <code>optimize()</code>.</td>
              </tr>
              <tr>
                <td><code>hooks</code></td>
                <td>Optional</td>
                <td><code>MemoryHooks</code> (all 10 <code>before/after</code> pipeline middleware hooks).</td>
              </tr>
              <tr>
                <td><code>embedder</code> / <code>traceStore</code></td>
                <td>Optional</td>
                <td><code>EmbeddingProvider</code> and <code>TraceStore</code> for vectors and structured event capture.</td>
              </tr>
              <tr>
                <td><code>redactor</code> / <code>defaultTtlMs</code></td>
                <td>Optional</td>
                <td>Pre-storage PII scrubbing function and default expiry TTL in ms.</td>
              </tr>
              <tr>
                <td><code>idGenerator</code> / <code>now</code></td>
                <td>Optional</td>
                <td>Deterministic ID and clock overrides for unit tests.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="agent-route">
        <h2>3. Drop-in chat / agent turn wrapper</h2>
        <p>
          Use <code>createCortexTurnRunner</code> inside any Next.js route,
          Express handler, LangGraph node, or Vercel AI SDK loop so every turn
          produces one correlated pipeline in Cortex Studio. Ready-to-copy
          starters live in <code>examples/nextjs-route-handler</code> and{" "}
          <code>examples/vercel-ai-sdk</code>.
        </p>
        <CodeBlock filename="app/api/chat/route.ts" code={AGENT_ROUTE_USAGE} />
      </section>

      <section className="docs-section" id="lifecycle">
        <h2>4. Lifecycle, conflicts, consolidation, and decay</h2>
        <p>
          Inspect opposing facts, resolve conflicts safely without losing
          history, preview duplicate merges, and evaluate half-life decay.
        </p>
        <CodeBlock filename="jobs/maintenance.ts" code={LIFECYCLE_USAGE} />
      </section>

      <section className="docs-section" id="context">
        <h2>5. Multi-source ContextEngine</h2>
        <p>
          Combine system prompts, memories, RAG chunks, and tool outputs within
          one token budget while keeping dropped reasons explicit.
        </p>
        <CodeBlock filename="lib/context.ts" code={CONTEXT_USAGE} />
      </section>

      <section className="docs-section" id="diagnosis">
        <h2>6. Failure diagnosis, OTLP sinks, and privacy</h2>
        <p>
          Stream traces to JSONL, webhooks, or zero-dep OpenTelemetry
          OTLP/HTTP collectors (Jaeger, Grafana Tempo, Honeycomb, Langfuse),
          pinpoint the exact failing stage when an answer misses a fact, and
          export/purge scoped user records.
        </p>
        <CodeBlock filename="lib/observability.ts" code={DIAGNOSE_AND_SINKS} />
      </section>

      <section className="docs-section" id="evals">
        <h2>7. Evals &amp; A/B experiments in CI</h2>
        <p>
          Catch retrieval regressions before merging by running the 14 built-in
          eval cases or benchmarking strategies with an MRR gate.
        </p>
        <CodeBlock filename="tests/memory-eval.ts" code={EVALS_USAGE} />
      </section>

      <section className="docs-section" id="memory-package">
        <h2>8. Swap in SQLite, Postgres, or LLM adapters</h2>
        <p>
          Switch persistence or models without changing application call sites.
          See <Link href="/docs/mcp">MCP &amp; External Adapters</Link> for
          Supermemory and Mem0 setup.
        </p>
        <CodeBlock filename="lib/adapters.ts" code={REAL_ADAPTERS} />
      </section>

      <section className="docs-section" id="strategies">
        <h2>9. Pluggable strategy pipeline</h2>
        <p>
          Swap search, ranking, retrieval, deduplication, consolidation,
          forgetting, and context-selection algorithms independently using
          stable interfaces from <code>@abhilov/cortex-core/strategies</code>. Built-in
          implementations live in <code>@abhilov/cortex-memory</code> and can be
          benchmarked side-by-side inside Cortex Studio&apos;s{" "}
          <strong>Strategy Lab</strong> (<code>9</code>).
        </p>
        <CodeBlock filename="lib/strategies.ts" code={STRATEGY_PIPELINE} />
      </section>

      <section className="docs-section" id="platform">
        <h2>10. Platform: conflicts, time travel, typed memories, hooks, replay &amp; auto-tune</h2>
        <p>
          Deep dives on every platform contract and edge case live in the{" "}
          <Link href="/docs/platform">Platform Guide</Link>.
        </p>
        <CodeBlock filename="lib/platform.ts" code={PLATFORM_RECIPES} />
      </section>

      <section className="docs-section" id="studio-api">
        <h2>11. Cortex Studio local HTTP &amp; SSE API</h2>
        <p>
          When running <code>npx @abhilov/cortex-studio studio</code> (default{" "}
          <code>http://127.0.0.1:4400</code>), every Studio UI panel is backed
          by these local JSON endpoints:
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Method &amp; Route</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><code>GET /api/events</code></td><td>Server-Sent Events live watcher (JSON + SQLite <code>-wal</code>/<code>-shm</code>).</td></tr>
              <tr><td><code>GET /api/health</code> &amp; <code>GET /api/overview</code></td><td>Server mode/paths and scoped metrics rollup.</td></tr>
              <tr><td><code>GET /api/memories</code> &amp; <code>POST /api/memories</code></td><td>Filter/search stored memories or run <code>remember()</code>.</td></tr>
              <tr><td><code>GET|PATCH|DELETE /api/memories/:id</code></td><td>Inspect details/history, update or archive, or forget by ID.</td></tr>
              <tr><td><code>GET /api/memories/:id/at?timestamp=...</code></td><td>Time-travel snapshot reconstructing state at an ISO timestamp.</td></tr>
              <tr><td><code>POST /api/lifecycle/supersede</code> &amp; <code>resolve-conflict</code></td><td>Explicit superseding and conflict resolution (<code>supersede | archive-other | keep-both</code>).</td></tr>
              <tr><td><code>POST /api/lifecycle/consolidate</code> &amp; <code>decay</code></td><td>Dry-run preview or apply consolidation / half-life decay policies.</td></tr>
              <tr><td><code>POST /api/recall</code> &amp; <code>POST /api/context</code></td><td>Execute scoped retrieval or multi-source prompt context assembly.</td></tr>
              <tr><td><code>GET|DELETE /api/traces</code> &amp; <code>GET /api/requests</code></td><td>Query/clear structured traces or list correlated request pipelines.</td></tr>
              <tr><td><code>POST /api/diagnose</code> &amp; <code>POST /api/evals</code> &amp; <code>/api/experiments</code></td><td>7-stage failure diagnosis, 14-case eval suite, and A/B experiments.</td></tr>
              <tr><td><code>POST /api/strategies/run</code> &amp; <code>/api/strategies/compare</code></td><td>Run a custom Strategy Lab pipeline or compare built-in presets.</td></tr>
              <tr><td><code>GET /api/strategies/registry</code></td><td>Registered <code>search</code>, <code>retrieval</code>, <code>ranking</code>, <code>context</code>, and <code>embedder</code> options used by Playground and Replay.</td></tr>
              <tr><td><code>POST /api/playground/remember</code> &amp; <code>/api/playground/recall</code></td><td>Run live Remember/Recall with snapshot-enriched <code>TraceRecord</code>s and context budget output.</td></tr>
              <tr><td><code>POST /api/traces/:id/replay</code></td><td>Non-mutating Recall Replay (with strategy/Top K overrides) or Remember Replay (isolated store), returning <code>replayMode: &quot;current_state&quot;</code>, diff, and overlap.</td></tr>
              <tr><td><code>GET /api/traces/:id/lineage</code></td><td>Return <code>{`{ root, replays }`}</code> linking replay traces back to their root trace.</td></tr>
              <tr><td><code>POST /api/replay</code></td><td>Non-mutating side-by-side replay comparing Original vs Replay pipelines.</td></tr>
              <tr><td><code>POST /api/evals/compare</code></td><td>Benchmark named pipelines (<code>bm25</code>, <code>vector</code>, <code>hybrid</code>, <code>hybrid-mmr</code>).</td></tr>
              <tr><td><code>POST /api/optimize</code></td><td>Run 16-combo grid search against latency/token objectives (recommendation only).</td></tr>
              <tr><td><code>GET /api/connectors</code> &amp; <code>POST /api/connectors/ping</code></td><td>Safe credential status checks and live reachability/latency pings.</td></tr>
              <tr><td><code>GET /api/export</code> &amp; <code>POST /api/import</code> &amp; <code>POST /api/seed</code></td><td>Backup/import JSON memories and seed demo data.</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </DocsShell>
  );
}
