import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "API Usage Reference — Cortex Documentation",
  description:
    "Practical integration examples showing how to use Cortex inside AI apps, chat APIs, agent loops, MCP servers, and eval pipelines.",
};

const QUICK_SETUP = `import { Cortex, redactSensitiveText } from "@cortex/core";
import { InMemoryStore, InMemoryTraceStore } from "@cortex/storage";
import {
  BasicMemoryFormer,
  CachedEmbedder,
  HybridRetriever,
  LocalHashEmbedder,
} from "@cortex/memory";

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

const AGENT_ROUTE_USAGE = `import { createCortexTurnRunner } from "@cortex/memory";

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
} from "@cortex/memory";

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

const CONTEXT_USAGE = `import { ContextEngine } from "@cortex/memory";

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
} from "@cortex/memory";
import { aggregateTraceStats } from "@cortex/core";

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
} from "@cortex/memory";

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
import { SqliteMemoryStore, SqliteTraceStore } from "@cortex/adapter-sqlite";
const store = new SqliteMemoryStore("./cortex.db");
const traceStore = new SqliteTraceStore("./cortex.db");

// Or plug in Postgres + pgvector (pass any pg Pool/Client)
import { PostgresMemoryStore, PostgresVectorStore } from "@cortex/adapter-postgres";
const pgStore = new PostgresMemoryStore(pool);
const pgVec = new PostgresVectorStore(pool);

// Or plug in OpenAI, Ollama, Anthropic, Supermemory, or Mem0
import { LLMMemoryFormer, OpenAICompatibleLLMProvider } from "@cortex/adapter-providers";
const llm = new OpenAICompatibleLLMProvider({
  baseUrl: "http://localhost:11434/v1", // Ollama or OpenAI
  model: "llama3.2",
});
const former = new LLMMemoryFormer({ llm, traceStore });`;

const STRATEGY_PIPELINE = `import { Cortex } from "@cortex/core";
import {
  BasicMemoryFormer,
  DiversityAwareSelector,
  HybridSearch,
  ImportanceDecayForgetter,
  MMRRetriever,
  ReciprocalRankFusion,
  SemanticConsolidator,
  SemanticDeduplicator,
} from "@cortex/memory";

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

export default function ApiReferencePage() {
  return (
    <DocsShell
      title="API Usage Reference"
      lead="Copy-paste examples showing how apps, API routes, agent loops, and CI pipelines actually integrate Cortex."
    >
      <section className="docs-section" id="cortex">
        <h2>1. Wire up Cortex in your app</h2>
        <p>
          Create one shared store, optional <code>traceStore</code>, and{" "}
          <code>Cortex</code> instance. Turn on <code>redactor</code> to scrub
          emails, phone numbers, and API keys before storage.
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
                <td><code>query</code>, <code>scope</code>, <code>strategy</code>, <code>limit</code>, <code>asOf</code></td>
                <td><code>memories[]</code> + <code>RetrievalTrace</code></td>
              </tr>
              <tr>
                <td><code>cortex.forget(id)</code></td>
                <td><code>memoryId</code></td>
                <td><code>boolean</code> + emits storage trace</td>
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
          See <a href="/docs/mcp">MCP &amp; External Adapters</a> for
          Supermemory and Mem0 setup.
        </p>
        <CodeBlock filename="lib/adapters.ts" code={REAL_ADAPTERS} />
      </section>

      <section className="docs-section" id="strategies">
        <h2>9. Pluggable strategy pipeline</h2>
        <p>
          Swap search, ranking, retrieval, deduplication, consolidation,
          forgetting, and context-selection algorithms independently using
          stable interfaces from <code>@cortex/core/strategies</code>. Built-in
          implementations live in <code>@cortex/memory</code> and can be
          benchmarked side-by-side inside Cortex Studio&apos;s{" "}
          <strong>Strategy Lab</strong> (<code>9</code>).
        </p>
        <CodeBlock filename="lib/strategies.ts" code={STRATEGY_PIPELINE} />
      </section>
    </DocsShell>
  );
}
