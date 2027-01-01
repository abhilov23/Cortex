import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Complete Function Reference — Cortex Documentation",
  description:
    "Exhaustive reference explaining every exported class, method, helper function, error class, strategy plugin (27 built-ins), metric, middleware, MCP tool (12), and adapter across all @abhilov/cortex-* packages.",
};

const CORE_ERROR_EXAMPLE = `import {
  CortexConfigError,
  CortexError,
  CortexProviderError,
  CortexTimeoutError,
  redactSensitiveText,
  safeParseJson,
  withRetry,
  withTimeout,
} from "@abhilov/cortex-core";

const parsed = safeParseJson<{ facts: string[] }>(\`\\\`\\\`\\\`json
{"facts":["User prefers pnpm"]}
\\\`\\\`\\\`\`);
if (!parsed.ok) throw new CortexConfigError(parsed.error);

const clean = redactSensitiveText("Email me at dev@example.com with sk-1234567890abcdef");
// "Email me at [REDACTED_EMAIL] with [REDACTED_KEY]"

const result = await withRetry(
  () => withTimeout(fetchExternalMemory(), 2500, "external-recall"),
  {
    maxRetries: 2,
    backoffMs: 25,
    shouldRetry: (err) => !(err instanceof CortexConfigError),
  },
);`;

const METRICS_EXAMPLE = `import {
  contextRecall,
  contextUtilization,
  formationMetrics,
  mrr,
  precisionAtK,
  recallAtK,
} from "@abhilov/cortex-memory";

const retrieved = ["m2", "m1", "m4", "m3"];
const expected = ["m1", "m5"];

precisionAtK(retrieved, expected, 2); // 0.5  (1 of 2 retrieved in expected)
recallAtK(retrieved, expected, 2);    // 0.5  (1 of 2 expected found in top-2)
mrr(retrieved, expected);             // 0.5  (first hit "m1" is at rank 2 => 1/2)

formationMetrics(8, 2, 1);            // { precision: 0.8, recall: 0.889, f1: 0.842 }
contextRecall("User prefers TypeScript", ["typescript", "pnpm"]); // 0.5
contextUtilization(90, 120);          // 0.75 (clamped to [0, 1])`;

export default function FunctionReferencePage() {
  return (
    <DocsShell
      title="Complete Function Reference"
      lead="Every exported class, method, helper function, error class, strategy plugin (27 built-ins), metric, middleware, MCP tool (12), and adapter across the Cortex monorepo — explained with parameters, return values, defaults, and edge cases."
    >
      <section className="docs-section" id="contents">
        <h2>Jump to package</h2>
        <ul>
          <li><a href="#core"><code>@abhilov/cortex-core</code></a> — <code>Cortex</code>, conflict detector, resilience, errors, redaction &amp; <code>aggregateTraceStats</code></li>
          <li><a href="#storage"><code>@abhilov/cortex-storage</code></a> — <code>InMemoryStore</code>, <code>InMemoryTraceStore</code>, <code>InMemoryVectorStore</code></li>
          <li><a href="#memory-engine"><code>@abhilov/cortex-memory</code> (Engines)</a> — formation, retrieval, scoring, lifecycle, consolidation, decay, governance, context &amp; diagnosis</li>
          <li><a href="#memory-strategies"><code>@abhilov/cortex-memory</code> (27 Built-in Strategies)</a> — search, rank, retrieve, dedup, conflict, consolidation, forgetting, context &amp; runner</li>
          <li><a href="#memory-evals"><code>@abhilov/cortex-memory</code> (Replay, Benchmarking, Optimizer &amp; Metrics)</a> — <code>replayRetrieval</code>, <code>optimizePipeline</code>, IR metrics &amp; CI gates</li>
          <li><a href="#memory-runtime"><code>@abhilov/cortex-memory</code> (Runtime &amp; Sinks)</a> — <code>AsyncMemoryQueue</code>, <code>createCortexTurnRunner</code>, JSONL/Webhook/OTLP sinks</li>
          <li><a href="#mcp-studio"><code>@abhilov/cortex-mcp</code> &amp; <code>@abhilov/cortex-studio</code></a> — 12 MCP/OpenAPI tools, file stores &amp; Studio server</li>
          <li><a href="#adapters">Zero-dep Adapters (5)</a> — SQLite, Postgres+pgvector, LLM/Embedders, Supermemory &amp; Mem0</li>
        </ul>
      </section>

      <section className="docs-section" id="core">
        <h2><code>@abhilov/cortex-core</code> — Runtime, Conflicts, Resilience &amp; Observability</h2>
        <p>
          Zero runtime dependencies; safe in Node.js, edge runtimes, and browsers.
          Subpath exports mirror each folder: <code>/runtime</code>,{" "}
          <code>/representation</code>, <code>/formation</code>,{" "}
          <code>/storage</code>, <code>/providers</code>, <code>/retrieval</code>,{" "}
          <code>/context</code>, <code>/observability</code>, and{" "}
          <code>/strategies</code>.
        </p>

        <h3><code>class Cortex</code></h3>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Method / Property</th>
                <th>Parameters &amp; Behavior</th>
                <th>Returns &amp; Edge Cases</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>new Cortex(options)</code></td>
                <td>Accepts <code>CortexOptions</code>: requires <code>store</code>, <code>former</code>, and either <code>retriever</code> or <code>searcher</code>. Accepts optional <code>ranker</code>, <code>deduplicator</code>, <code>conflictResolver</code>, <code>consolidator</code>, <code>forgetter</code>, <code>contextSelector</code>, <code>evaluator</code>, <code>hooks</code>, <code>embedder</code>, <code>traceStore</code>, <code>redactor</code>, <code>defaultTtlMs</code>, <code>idGenerator</code>, and <code>now</code>.</td>
                <td>Throws <code>CortexConfigError</code> if required deps are missing or if <code>defaultTtlMs</code> is not a positive finite number.</td>
              </tr>
              <tr>
                <td><code>remember(input)</code></td>
                <td>Runs idempotency cache check → <code>hooks.beforeRemember</code> → <code>redactor</code> → <code>former.form()</code> → duplicate check (normalized content or <code>deduplicator.findDuplicate()</code>) → reinforcement or <code>detectConflicts()</code> → optional <code>conflictResolver.resolve()</code> → optional <code>embedder.embed()</code> → <code>store.create()</code> → emits <code>storage</code>, <code>lifecycle</code>, and <code>formation</code> traces → <code>hooks.afterRemember</code>.</td>
                <td><code>Promise&lt;RememberResult&gt;</code> (<code>&#123; memories, trace: FormationTrace &#125;</code>). Exact duplicates return 0 new memories, transition the existing record to <code>reinforced</code>, boost <code>strength</code> by <code>+0.15</code> (max <code>1</code>), and mark the trace candidate <code>skip</code>.</td>
              </tr>
              <tr>
                <td><code>recall(query)</code></td>
                <td>If only a monolithic <code>Retriever</code> is configured (no <code>searcher</code> or <code>ranker</code>), delegates directly to <code>retriever.retrieve(query)</code> and records a <code>retrieval</code> trace. Otherwise runs the modular 3-stage pipeline: scope listing (supports <code>query.scopes[]</code> allow-list) → temporal filtering (<code>validFrom</code>, <code>validUntil</code>, <code>expiresAt</code> vs <code>asOf</code>) → recallable filter (<code>active | reinforced | consolidated</code> unless <code>includeInactive</code>) → Search → Rank → Select with all 6 read hooks.</td>
                <td><code>Promise&lt;RecallResult&gt;</code> (<code>&#123; memories, trace: RetrievalTrace &#125;</code>). Populates <code>trace.pipeline</code> (<code>StrategyStageTrace[]</code>), <code>rerankScore</code>, <code>rerankAdjustment</code>, and <code>strategy</code> on every candidate trace.</td>
              </tr>
              <tr>
                <td><code>forget(memoryId)</code></td>
                <td>Fetches the record (for scope attribution), calls <code>store.delete(memoryId)</code>, and records a <code>storage</code> trace with <code>operation: &quot;delete&quot;</code>.</td>
                <td><code>Promise&lt;boolean&gt;</code> — <code>true</code> if deleted, <code>false</code> if not found. Hard delete; use <code>lifecycle.archive()</code> or <code>supersede()</code> to preserve history.</td>
              </tr>
              <tr>
                <td><code>memory.history(memoryId)</code></td>
                <td>Reads the record from <code>store.get(memoryId)</code> and returns a shallow copy of its ordered <code>MemoryHistoryEntry[]</code> array.</td>
                <td><code>Promise&lt;MemoryHistoryEntry[]&gt;</code> (empty array if missing).</td>
              </tr>
              <tr>
                <td><code>memory.at(&#123; memoryId, timestamp &#125;)</code></td>
                <td>Accepts <code>Date | string</code>. Replays <code>history</code> entries sorted ascending up to <code>timestamp</code>, tracking <code>nextContent</code>, <code>toStatus</code> (or inferred status from <code>event</code>), and <code>version</code>. Falls back to record initial state if created before <code>timestamp</code> with no prior entries.</td>
                <td><code>Promise&lt;&#123; memoryId, timestamp, content, status, version, entry &#125; | null&gt;</code> — <code>null</code> if the memory ID does not exist.</td>
              </tr>
              <tr>
                <td><code>defineMemory(def)</code></td>
                <td>Registers <code>&#123; name, schema, format? &#125;</code> where schema field values are <code>&quot;string&quot; | &quot;number&quot; | &quot;boolean&quot;</code>. Returns <code>&#123; name, schema, validate(data), create(data, scope, options?) &#125;</code>.</td>
                <td><code>validate()</code> and <code>create()</code> throw <code>CortexConfigError</code> on type mismatch. <code>create()</code> stores semantic text plus <code>metadata.memorySchema</code> and <code>metadata.structured</code> via <code>remember()</code>.</td>
              </tr>
              <tr>
                <td><code>consolidate(scope, options?)</code></td>
                <td>Lists scope memories → <code>hooks.beforeConsolidate</code> → <code>consolidator.consolidate()</code> → if <code>options.dryRun === false</code>, updates primary to <code>consolidated</code> and merged records to <code>superseded</code> with <code>validUntil</code> &amp; <code>supersededBy</code> → <code>hooks.afterConsolidate</code> → emits <code>consolidation</code> trace.</td>
                <td><code>Promise&lt;&#123; plan, trace: StrategyStageTrace &#125;&gt;</code>. Defaults to <code>dryRun: true</code>; throws <code>CortexConfigError</code> if no <code>consolidator</code> configured.</td>
              </tr>
              <tr>
                <td><code>forgetStale(scope, options?)</code></td>
                <td>Evaluates scope memories with <code>forgetter.evaluate()</code>. When <code>options.dryRun === false</code>, updates non-<code>keep</code> items to <code>expired</code>, <code>decayed</code>, or <code>archived</code> with history entries and emits a <code>decay</code> trace.</td>
                <td><code>Promise&lt;&#123; decisions, trace: StrategyStageTrace &#125;&gt;</code>. Defaults to <code>dryRun: true</code>; throws <code>CortexConfigError</code> if no <code>forgetter</code> configured.</td>
              </tr>
              <tr>
                <td><code>selectContext(query, memories, tokenBudget, options?)</code></td>
                <td>Wraps <code>memories</code> as <code>RankedHit[]</code> scored by <code>importance</code> and runs <code>contextSelector.select()</code> (or greedy <code>ceil(chars / 4)</code> fallback if no selector configured), emitting a <code>context</code> trace.</td>
                <td><code>Promise&lt;ContextSelectionResult &amp; &#123; trace: StrategyStageTrace &#125;&gt;</code>.</td>
              </tr>
              <tr>
                <td><code>evals.compare(request?)</code></td>
                <td>Delegates <code>&#123; dataset?, pipelines? &#125;</code> to the configured <code>evaluator</code> (e.g., <code>new CortexEvaluator()</code>).</td>
                <td><code>Promise&lt;EvalCompareResult&gt;</code>. Throws <code>CortexConfigError</code> if no <code>evaluator</code> configured.</td>
              </tr>
              <tr>
                <td><code>optimize(request?)</code></td>
                <td>Delegates <code>&#123; dataset?, objective? &#125;</code> to <code>evaluator.optimize()</code>. Never mutates live runtime configuration.</td>
                <td><code>Promise&lt;OptimizeRecommendation&gt;</code>. Throws <code>CortexConfigError</code> if no <code>evaluator</code> configured.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>Conflict detection, errors, resilience &amp; trace stats</h3>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Function / Class</th>
                <th>Signature &amp; Behavior</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>extractClaim(content)</code></td>
                <td><code>(content: string) =&gt; &#123; slot: string; value: string &#125; | null</code></td>
                <td>Matches 6 deterministic patterns (<code>use-for</code>, <code>prefer-for</code>, <code>prefer</code>, <code>name</code>, <code>work-at</code>, <code>live-in</code>) for first- and third-person phrasing (e.g., <code>&quot;I prefer&quot;</code>, <code>&quot;User now prefers&quot;</code>).</td>
              </tr>
              <tr>
                <td><code>detectConflicts(candidateContent, activeMemories)</code></td>
                <td><code>(string, Memory[]) =&gt; DetectedConflict[]</code></td>
                <td>Compares extracted slot/value against <code>active | reinforced | consolidated</code> records; returns pairs where <code>slot</code> matches and normalized <code>value</code> differs.</td>
              </tr>
              <tr>
                <td><code>CortexError</code></td>
                <td><code>new CortexError(message, code, &#123; cause? &#125;)</code></td>
                <td>Base typed error exposing <code>.code</code> and optional <code>.cause</code>.</td>
              </tr>
              <tr>
                <td><code>CortexConfigError</code></td>
                <td><code>new CortexConfigError(message)</code></td>
                <td><code>code = &quot;CORTEX_CONFIG_ERROR&quot;</code>. Thrown on missing deps, invalid TTL, missing strategy, or typed schema mismatch.</td>
              </tr>
              <tr>
                <td><code>CortexTimeoutError</code></td>
                <td><code>new CortexTimeoutError(label, timeoutMs)</code></td>
                <td><code>code = &quot;CORTEX_TIMEOUT&quot;</code>. Thrown when <code>withTimeout()</code> expires.</td>
              </tr>
              <tr>
                <td><code>CortexProviderError</code></td>
                <td><code>new CortexProviderError(provider, message, cause?)</code></td>
                <td><code>code = &quot;CORTEX_PROVIDER_ERROR&quot;</code>. Used by external LLM, embedder, Supermemory, and Mem0 adapters.</td>
              </tr>
              <tr>
                <td><code>withTimeout(promise, timeoutMs, label)</code></td>
                <td><code>Promise&lt;T&gt;</code></td>
                <td>Races <code>promise</code> against a timer and clears the timer on settle. No-op pass-through if <code>timeoutMs &lt;= 0</code> or non-finite.</td>
              </tr>
              <tr>
                <td><code>withRetry(operation, options?)</code></td>
                <td><code>options: &#123; maxRetries = 2, backoffMs = 25, shouldRetry &#125;</code></td>
                <td>Exponential backoff (<code>backoffMs * 2^attempt</code>). Re-throws immediately when <code>shouldRetry(error)</code> returns <code>false</code>.</td>
              </tr>
              <tr>
                <td><code>safeParseJson&lt;T&gt;(raw)</code></td>
                <td><code>&#123; ok: true; value: T &#125; | &#123; ok: false; error: string &#125;</code></td>
                <td>Strips optional Markdown <code>```json ... ```</code> fences emitted by LLMs before parsing; never throws.</td>
              </tr>
              <tr>
                <td><code>redactSensitiveText(text)</code></td>
                <td><code>(text: string) =&gt; string</code></td>
                <td>Replaces API keys (<code>sk-...</code>, <code>ghp_...</code>, <code>AKIA...</code>) with <code>[REDACTED_KEY]</code>, emails with <code>[REDACTED_EMAIL]</code>, and phone numbers with <code>[REDACTED_PHONE]</code>.</td>
              </tr>
              <tr>
                <td><code>aggregateTraceStats(records)</code></td>
                <td><code>(TraceRecord[]) =&gt; TraceStats</code></td>
                <td>Computes <code>totalCount</code>, <code>errorCount</code>, <code>avgDurationMs</code>, <code>p95DurationMs</code>, <code>totalTokens</code> (from <code>model_call</code> &amp; <code>context</code> traces), <code>totalCostUsd</code>, and <code>byKind</code> counts.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <CodeBlock filename="core-helpers.ts" code={CORE_ERROR_EXAMPLE} />
      </section>

      <section className="docs-section" id="storage">
        <h2><code>@abhilov/cortex-storage</code> — Built-in In-Memory Adapters</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Methods</th>
                <th>Behavior &amp; Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>InMemoryStore</code></td>
                <td><code>create(m)</code>, <code>get(id)</code>, <code>update(id, patch)</code>, <code>delete(id)</code>, <code>list(query)</code></td>
                <td>Exact-equality filtering on all 6 scope keys (<code>organizationId</code>, <code>applicationId</code>, <code>namespace</code>, <code>userId</code>, <code>agentId</code>, <code>sessionId</code>), plus <code>type</code>, <code>status</code>, <code>source</code>, <code>createdAfter</code>, <code>createdBefore</code>, and shallow <code>metadata</code> matching.</td>
              </tr>
              <tr>
                <td><code>InMemoryTraceStore</code></td>
                <td><code>record(entry)</code>, <code>list(filter?)</code>, <code>clear()</code>, <code>addSink(sink)</code></td>
                <td>Filters by <code>kind</code>, <code>correlationId</code>, <code>namespace</code>, <code>userId</code>, and <code>limit</code>. Invokes attached <code>TraceSink</code> observers inside try/catch so telemetry errors never break runtime calls.</td>
              </tr>
              <tr>
                <td><code>InMemoryVectorStore</code></td>
                <td><code>upsert(id, vector, metadata?)</code>, <code>query(vector, topK, filter?)</code>, <code>delete(id)</code></td>
                <td>Brute-force cosine similarity search supporting metadata equality filtering and top-K truncation.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="memory-engine">
        <h2><code>@abhilov/cortex-memory</code> — Core Engines &amp; Utilities</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Purpose</th>
                <th>Key Options / Return Fields</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>BasicMemoryFormer</code></td>
                <td>Rule-based deterministic extractor implementing <code>MemoryFormer</code>.</td>
                <td>Splits sentences (preserving decimals/versions), skips greetings, questions, and short noise; accepts <code>minImportance</code> (<code>0.4</code>) and <code>minConfidence</code> (<code>0.5</code>).</td>
              </tr>
              <tr>
                <td><code>lexicalScore(query, content)</code></td>
                <td>Normalized unique token overlap ratio in <code>[0, 1]</code>.</td>
                <td>Lowercases, strips punctuation, counts fraction of unique query tokens appearing in memory content.</td>
              </tr>
              <tr>
                <td><code>recencyScore(createdAt, now?)</code></td>
                <td>Exponential decay freshness score in <code>(0, 1]</code>.</td>
                <td>Formula: <code>exp(-ageDays / 30)</code>.</td>
              </tr>
              <tr>
                <td><code>cosineSimilarity(a, b)</code></td>
                <td>Dot-product cosine similarity for equal-length vectors.</td>
                <td>Returns <code>0</code> on empty or zero-norm vectors.</td>
              </tr>
              <tr>
                <td><code>extractSignificantTokens(text)</code></td>
                <td>Stop-word-filtered normalized token list.</td>
                <td>Shared across lexical scoring, BM25, dedup, and overlap checks.</td>
              </tr>
              <tr>
                <td><code>isTemporallyValid(memory, asOf)</code></td>
                <td>Checks <code>validFrom &lt;= asOf &lt; validUntil</code> and <code>expiresAt &gt; asOf</code>.</td>
                <td>Used by <code>HybridRetriever</code> and temporal recall queries.</td>
              </tr>
              <tr>
                <td><code>BasicRetriever</code></td>
                <td>Simple 3-signal retriever (<code>0.60</code> lexical, <code>0.25</code> importance, <code>0.15</code> recency).</td>
                <td>Excludes superseded/archived memories from selection while keeping them visible in trace candidates.</td>
              </tr>
              <tr>
                <td><code>HybridRetriever</code></td>
                <td>7-signal retriever with temporal bounds &amp; conflict-aware reranking.</td>
                <td>Default weights exported as <code>DEFAULT_HYBRID_WEIGHTS</code>; deducts <code>0.12</code> on unresolved conflicts during reranking. Eligible statuses: <code>active | reinforced | consolidated</code>.</td>
              </tr>
              <tr>
                <td><code>LocalHashEmbedder(dims?)</code></td>
                <td>Deterministic zero-dep local hashing embedder (default <code>128</code> dims).</td>
                <td>No network calls; safe in browsers, CI, and offline Studio sessions.</td>
              </tr>
              <tr>
                <td><code>CachedEmbedder(inner)</code></td>
                <td>Memoizing wrapper around any <code>EmbeddingProvider</code>.</td>
                <td>Exposes <code>getStats()</code> (<code>hits</code>, <code>misses</code>, <code>hitRate</code>, <code>size</code>) and <code>clear()</code>.</td>
              </tr>
              <tr>
                <td><code>MemoryLifecycle</code></td>
                <td><code>update(id, content, reason?)</code>, <code>archive(id, reason?)</code>, <code>supersede(oldId, newId, reason?)</code>, <code>listConflicts(scope)</code>, <code>resolveConflict(keepId, otherId, mode, reason?)</code>.</td>
                <td>Modes: <code>&quot;supersede&quot; | &quot;archive-other&quot; | &quot;keep-both&quot;</code>. Increments <code>version</code>, appends history, emits <code>lifecycle</code> traces.</td>
              </tr>
              <tr>
                <td><code>MemoryConsolidator</code></td>
                <td><code>consolidate(scope, &#123; similarityThreshold?, dryRun? &#125;)</code>.</td>
                <td>Clusters near-duplicates using cosine/token similarity, skips conflicting pairs to avoid erasing contradictions, merges safely when <code>dryRun: false</code>.</td>
              </tr>
              <tr>
                <td><code>MemoryDecayEngine</code></td>
                <td><code>evaluate(scope, policy?)</code> &amp; <code>apply(scope, policy?)</code>.</td>
                <td>Applies half-life decay formula; flags items below <code>archiveThreshold</code> or <code>expireThreshold</code> while respecting <code>minAgeDays</code>.</td>
              </tr>
              <tr>
                <td><code>MemoryGovernance</code></td>
                <td><code>exportMemories(scope)</code>, <code>purgeExpired(scope)</code>, <code>purgeScope(scope)</code>.</td>
                <td>Emits audited <code>storage</code> traces (<code>operation: &quot;export&quot; | &quot;purge&quot;</code>). Enforces all 6 hierarchical scope keys (<code>organizationId</code>, <code>applicationId</code>, <code>namespace</code>, <code>userId</code>, <code>agentId</code>, <code>sessionId</code>).</td>
              </tr>
              <tr>
                <td><code>BasicContextBuilder</code></td>
                <td><code>build(request)</code> assembling prompt text from retrieved memories under <code>tokenBudget</code> &amp; <code>minScore</code>.</td>
                <td>Reports <code>availableCount</code>, <code>retrievedCount</code>, <code>selectedCount</code>, <code>injectedCount</code>, and exact drop reasons.</td>
              </tr>
              <tr>
                <td><code>estimateTokens(text)</code> / <code>compressMemoryText(text)</code></td>
                <td>Token estimator (<code>ceil(chars / 4)</code>) and lightweight whitespace/filler compressor.</td>
                <td>Used by context builders, replay, and Strategy Lab.</td>
              </tr>
              <tr>
                <td><code>ContextEngine</code></td>
                <td><code>assemble(request)</code> combining system prompt, memories, RAG adapters, agent state, and tool outputs.</td>
                <td>Deduplicates, optionally compresses, enforces priority + <code>tokenBudget</code>, emits <code>context</code> trace with <code>tokensSaved</code> and dropped items.</td>
              </tr>
              <tr>
                <td><code>diagnosePipelineFailure(req)</code></td>
                <td>Walks 7 stages: <code>formation</code>, <code>storage</code>, <code>lifecycle</code>, <code>retrieval</code>, <code>ranking</code>, <code>context</code>, <code>model</code>.</td>
                <td>Returns <code>failedStage</code> (or <code>&quot;none&quot;</code>), per-stage checks, evidence, and actionable <code>suggestions[]</code>.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="memory-strategies">
        <h2><code>@abhilov/cortex-memory</code> — All 27 Built-in Strategy Classes</h2>
        <p>
          Every built-in implements the exact public interface exported from{" "}
          <code>@abhilov/cortex-core/strategies</code> (with aliases{" "}
          <code>Searcher</code>, <code>Ranker</code>, <code>Consolidator</code>,{" "}
          <code>ConflictResolver</code>, <code>DecayStrategy</code>,{" "}
          <code>ContextSelector</code>, <code>Evaluator</code>, and{" "}
          <code>Tracer</code>).
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Stage (Count)</th>
                <th>Built-in Classes</th>
                <th>Selection Guidance</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Search (3)</td>
                <td><code>BM25Search</code>, <code>VectorSearch</code>, <code>HybridSearch</code></td>
                <td>Use <code>BM25Search</code> for exact keywords/IDs, <code>VectorSearch</code> for paraphrases, and <code>HybridSearch(&#123; semanticWeight, keywordWeight &#125;)</code> as the general default.</td>
              </tr>
              <tr>
                <td>Ranking (3)</td>
                <td><code>CosineRanking</code>, <code>WeightedFusionRanker</code>, <code>ReciprocalRankFusion</code></td>
                <td><code>ReciprocalRankFusion(&#123; k: 60 &#125;)</code> avoids fragile score scale mismatches across signals.</td>
              </tr>
              <tr>
                <td>Retrieval / Selection (3)</td>
                <td><code>TopKRetriever</code>, <code>ThresholdRetriever</code>, <code>MMRRetriever</code></td>
                <td><code>MMRRetriever(&#123; lambda &#125;)</code> trades relevance vs novelty to prevent near-duplicate prompt clutter.</td>
              </tr>
              <tr>
                <td>Deduplication (3)</td>
                <td><code>ExactHashDeduplicator</code>, <code>CosineDeduplicator</code>, <code>SemanticDeduplicator</code></td>
                <td>Controls when <code>remember()</code> skips creation and reinforces an existing record instead.</td>
              </tr>
              <tr>
                <td>Conflict Resolution (5)</td>
                <td><code>KeepBothResolver</code>, <code>SupersedeOldResolver</code>, <code>PreferRecentResolver</code>, <code>PreferHighConfidenceResolver</code>, <code>CustomConflictResolver</code></td>
                <td>Pass via <code>conflictResolver</code> on <code>CortexOptions</code>; history is preserved under every resolver.</td>
              </tr>
              <tr>
                <td>Consolidation (3)</td>
                <td><code>SimilarityConsolidator</code>, <code>SemanticConsolidator</code>, <code>TimeWindowConsolidator</code></td>
                <td>Plans merge groups returned by <code>cortex.consolidate()</code> without dropping source lineage.</td>
              </tr>
              <tr>
                <td>Forgetting / Decay (4)</td>
                <td><code>TTLForgetter</code>, <code>LRUForgetter</code>, <code>ImportanceDecayForgetter</code>, <code>TemporalDecayForgetter</code></td>
                <td>Evaluates per-memory actions (<code>keep | decay | archive | expire</code>) inside <code>cortex.forgetStale()</code>.</td>
              </tr>
              <tr>
                <td>Context Selection (3)</td>
                <td><code>RelevanceFirstSelector</code>, <code>TokenBudgetGreedySelector</code>, <code>DiversityAwareSelector</code></td>
                <td>Packs ranked memories inside <code>tokenBudget</code> while recording exact dropped reasons.</td>
              </tr>
              <tr>
                <td>Comparison Helper</td>
                <td><code>compareStrategies(presets?, dataset?)</code></td>
                <td>Runs each <code>StrategyPreset</code> over isolated stores and returns <code>winnerId</code> + per-preset <code>Recall@K</code>, <code>Precision@K</code>, <code>MRR</code>, latency, tokens, and context size.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="memory-evals">
        <h2><code>@abhilov/cortex-memory</code> — Replay, Benchmarking, Optimizer &amp; Metrics</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Function / Class</th>
                <th>Behavior &amp; Return Shape</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>buildReplaySpec(params)</code></td>
                <td>Maps string names (<code>search: &quot;bm25&quot;|&quot;vector&quot;|&quot;hybrid&quot;</code>, <code>ranking: &quot;cosine&quot;|&quot;weighted&quot;|&quot;rrf&quot;</code>, <code>retrieval: &quot;topk&quot;|&quot;threshold&quot;|&quot;mmr&quot;</code>, <code>context: &quot;relevance&quot;|&quot;greedy&quot;|&quot;diversity&quot;</code>) plus <code>semanticWeight</code>, <code>lambda</code>, <code>threshold</code> into a <code>ReplayPipelineSpec</code>.</td>
              </tr>
              <tr>
                <td><code>replayRetrieval(params)</code></td>
                <td>Clones <code>memories[]</code> into isolated <code>InMemoryStore</code> instances (<code>mutatedProduction: false</code>), executes <code>original</code> and <code>replay</code> in parallel, and returns <code>rankingChanges</code> (<code>kept | added | dropped | unchanged_rejected</code> with numeric rank delta) and metric <code>deltas</code>.</td>
              </tr>
              <tr>
                <td><code>NAMED_BENCHMARK_PIPELINES</code></td>
                <td>Prebuilt presets: <code>bm25</code>, <code>vector</code>, <code>hybrid</code>, <code>hybrid-mmr</code>, and <code>hybrid-threshold</code>.</td>
              </tr>
              <tr>
                <td><code>benchmarkPipelines(names?, dataset?)</code></td>
                <td>Benchmarks selected named pipelines on <code>dataset</code> (defaults to <code>DEFAULT_STRATEGY_BENCHMARK_DATASET</code>).</td>
              </tr>
              <tr>
                <td><code>optimizePipeline(request?)</code></td>
                <td>Evaluates 16 combinations (4 search × 2 ranker × 2 retriever), filters by <code>objective.latency</code> / <code>objective.contextTokens</code> (parsed numbers like <code>&quot;&lt;50ms&quot;</code>), picks highest Recall@K then MRR then lowest latency, and returns <code>&#123; recommended, metrics, evaluatedCount, explanation, candidates &#125;</code> without mutating config.</td>
              </tr>
              <tr>
                <td><code>CortexEvaluator</code></td>
                <td>Implements <code>EvaluatorStrategy</code> by delegating <code>compare()</code> to <code>benchmarkPipelines()</code> and <code>optimize()</code> to <code>optimizePipeline()</code>.</td>
              </tr>
              <tr>
                <td><code>precisionAtK</code> / <code>recallAtK</code> / <code>mrr</code></td>
                <td>Standard IR ranking quality metrics taking <code>(retrievedIds, expectedIds, k?)</code>.</td>
              </tr>
              <tr>
                <td><code>formationMetrics(tp, fp, fn)</code></td>
                <td>Returns <code>&#123; precision, recall, f1 &#125;</code> (defaults to <code>1</code> when denominator is zero).</td>
              </tr>
              <tr>
                <td><code>contextRecall(text, terms)</code> / <code>contextUtilization(used, budget)</code></td>
                <td>Measures fraction of expected terms present in prompt text and budget utilization clamped to <code>[0, 1]</code>.</td>
              </tr>
              <tr>
                <td><code>runEvalSuite(cases?, config?)</code> / <code>compareEvalSuites(a, b)</code></td>
                <td>Executes the 14 built-in <code>DEFAULT_EVAL_CASES</code> regression checks and diffs two suite runs.</td>
              </tr>
              <tr>
                <td><code>runExperiment(opts?)</code> / <code>checkRegression(base, cand, metric, maxDrop)</code></td>
                <td>Compares retrieval variants over a dataset and returns a CI pass/fail regression gate object.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <CodeBlock filename="ir-metrics.ts" code={METRICS_EXAMPLE} />
      </section>

      <section className="docs-section" id="memory-runtime">
        <h2><code>@abhilov/cortex-memory</code> — Middleware, Queues &amp; Telemetry Sinks</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Function / Class</th>
                <th>Behavior</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>AsyncMemoryQueue</code></td>
                <td><code>enqueue(input)</code> buffers <code>MemoryInput</code> items; <code>size</code> reports queue length; <code>flush()</code> calls <code>cortex.remember()</code> sequentially, isolating failures and returning <code>&#123; processed, succeeded, failed, results, errors &#125;</code>.</td>
              </tr>
              <tr>
                <td><code>createCortexTurnRunner(opts)</code></td>
                <td>Returns <code>beforeTurn(req)</code> (recalls + logs retrieval trace + runs <code>ContextEngine.assemble()</code> under one <code>correlationId</code>) and <code>afterTurn(req)</code> (persists <code>userMessage</code> + logs <code>model_call</code> tokens/latency/cost/error).</td>
              </tr>
              <tr>
                <td><code>createJsonlTraceSink()</code></td>
                <td>Writes one structured JSON line per trace event (stdout by default) with zero dependencies.</td>
              </tr>
              <tr>
                <td><code>createWebhookTraceSink(opts)</code></td>
                <td>POSTs JSON trace batches/events to an arbitrary HTTP collector endpoint.</td>
              </tr>
              <tr>
                <td><code>createOtlpTraceSink(opts)</code></td>
                <td>Zero-dep OpenTelemetry OTLP/HTTP JSON span exporter compatible with Jaeger, Grafana Tempo, Honeycomb, and Langfuse.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="mcp-studio">
        <h2><code>@abhilov/cortex-mcp</code> &amp; <code>@abhilov/cortex-studio</code></h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Package</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>JsonFileMemoryStore</code> / <code>JsonFileTraceStore</code></td>
                <td><code>@abhilov/cortex-mcp</code> (trace store also re-exported by <code>@abhilov/cortex-studio</code>)</td>
                <td>Zero-dep JSON file persistence sharing <code>.cortex-memory.json</code> and <code>.cortex-traces.json</code> between MCP hosts and Studio.</td>
              </tr>
              <tr>
                <td><code>CortexToolService</code> &amp; <code>CORTEX_TOOL_DEFINITIONS</code></td>
                <td><code>@abhilov/cortex-mcp</code></td>
                <td>Dispatches all <strong>12 tools</strong> (<code>cortex_remember</code>, <code>cortex_recall</code>, <code>cortex_forget</code>, <code>cortex_build_context</code>, <code>cortex_list_memories</code>, <code>cortex_diagnose</code>, <code>cortex_get_traces</code>, <code>cortex_memory_history</code>, <code>cortex_memory_at</code>, <code>cortex_replay</code>, <code>cortex_eval_compare</code>, <code>cortex_optimize</code>) with 6-level scopes and all 8 lifecycle states.</td>
              </tr>
              <tr>
                <td><code>handleMcpRequest</code> / <code>startMcpStdioServer</code></td>
                <td><code>@abhilov/cortex-mcp</code></td>
                <td>JSON-RPC 2.0 MCP stdio protocol handler (<code>initialize</code>, <code>ping</code>, <code>tools/list</code>, <code>tools/call</code>).</td>
              </tr>
              <tr>
                <td><code>buildOpenApiSpec(baseUrl)</code> / <code>createCortexHttpServer</code></td>
                <td><code>@abhilov/cortex-mcp</code></td>
                <td>Generates OpenAPI 3.1 schema and serves authenticated <code>/tools/*</code> HTTP routes for ChatGPT Actions and HTTP agents.</td>
              </tr>
              <tr>
                <td><code>StudioService</code>, <code>createStudioServer</code>, <code>startStudioServer</code>, <code>renderStudioHtml</code></td>
                <td><code>@abhilov/cortex-studio</code></td>
                <td>Local-first DevTools API &amp; UI server (default <code>127.0.0.1:4400</code>) with SSE watcher, Time Travel, Explainability, Replay, Benchmark, Auto-Tune, and Connectors ping. See <Link href="/docs/api#studio-api">Studio HTTP API</Link>.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="adapters">
        <h2>All 5 Zero-Dependency Adapters</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Package</th>
                <th>Exports</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>@abhilov/cortex-adapter-sqlite</code></td>
                <td><code>SqliteMemoryStore</code>, <code>SqliteTraceStore</code></td>
                <td>Uses built-in <code>node:sqlite</code> WAL mode (Node &gt;= 22.5). Filters all 6 scope keys (incl. <code>organizationId</code> &amp; <code>applicationId</code>) without breaking existing DB tables.</td>
              </tr>
              <tr>
                <td><code>@abhilov/cortex-adapter-postgres</code></td>
                <td><code>POSTGRES_SCHEMA_SQL</code>, <code>PostgresMemoryStore</code>, <code>PostgresVectorStore</code></td>
                <td>Duck-typed <code>PostgresExecutor</code> matching <code>pg.Pool</code> / <code>pg.Client</code>; includes <code>pgvector</code> HNSW DDL, 6-level scope filtering, and full <code>history[].at</code> Date hydration.</td>
              </tr>
              <tr>
                <td><code>@abhilov/cortex-adapter-providers</code></td>
                <td><code>OpenAICompatibleLLMProvider</code>, <code>AnthropicLLMProvider</code>, <code>OpenAICompatibleEmbedder</code>, <code>LLMMemoryFormer</code></td>
                <td>Works with OpenAI, OpenRouter, Groq, DeepSeek, local Ollama (<code>/v1</code>), and Anthropic. Uses <code>safeParseJson</code>, <code>withRetry</code>, and records <code>model_call</code> cost/token traces.</td>
              </tr>
              <tr>
                <td><code>@abhilov/cortex-adapter-supermemory</code></td>
                <td><code>SupermemoryClient</code>, <code>SupermemoryStore</code>, <code>SupermemoryRetriever</code>, <code>SupermemoryContextSource</code></td>
                <td>Maps Supermemory v5 REST API onto Cortex contracts with <code>withTimeout</code>/<code>withRetry</code> and explicit external-score attribution.</td>
              </tr>
              <tr>
                <td><code>@abhilov/cortex-adapter-mem0</code></td>
                <td><code>Mem0Client</code>, <code>Mem0Store</code>, <code>Mem0Retriever</code></td>
                <td>Maps Mem0 REST API onto <code>MemoryStore</code> &amp; <code>Retriever</code>; credentials stay strictly in server env vars.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Looking for copy-paste integration recipes instead of signatures? Jump
          to <Link href="/docs/api">API Usage Reference</Link> or{" "}
          <Link href="/docs/platform">Platform Guide</Link>.
        </p>
      </section>
    </DocsShell>
  );
}
