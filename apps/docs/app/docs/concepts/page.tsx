import type { Metadata } from "next";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Core Concepts — Cortex Documentation",
  description:
    "How Cortex models memory lifecycle, detects conflicts, reinforces duplicates, builds model context, scores retrieval, and records traces.",
};

export default function ConceptsPage() {
  return (
    <DocsShell
      title="Core Concepts"
      lead="Understand representation, formation heuristics, lifecycle tracking, context engineering, retrieval scoring, and structured observability."
    >
      <section className="docs-section" id="representation">
        <h2>Memory representation and lifecycle state</h2>
        <p>
          Each <code>Memory</code> stores content, type, scope, importance,
          confidence, provenance, timestamps, and optional lifecycle fields:
        </p>
        <ul>
          <li>
            <code>status</code>: <code>&quot;active&quot;</code>,{" "}
            <code>&quot;superseded&quot;</code>, or{" "}
            <code>&quot;archived&quot;</code> (omitted defaults to{" "}
            <code>&quot;active&quot;</code>).
          </li>
          <li>
            <code>version</code>: integer starting at <code>1</code>,
            incremented on every update, reinforcement, conflict, archive, or
            supersede.
          </li>
          <li>
            <code>reinforcementCount</code> and <code>lastReinforcedAt</code>:
            tracks repeated observations of matching knowledge in the same
            scope.
          </li>
          <li>
            <code>conflictsWith</code>, <code>supersedes</code>, and{" "}
            <code>supersededBy</code>: explicit lineage and conflict links.
          </li>
          <li>
            <code>history</code>: ordered list of{" "}
            <code>MemoryHistoryEntry</code> events (<code>created</code>,{" "}
            <code>updated</code>, <code>reinforced</code>,{" "}
            <code>conflicted</code>, <code>superseded</code>,{" "}
            <code>archived</code>, <code>deleted</code>) preserving reasons and
            before/after content.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="formation">
        <h2>Formation heuristics</h2>
        <p>
          <code>BasicMemoryFormer</code> splits raw input by newlines and
          sentence punctuation (preserving version numbers like <code>v0.1</code>{" "}
          and decimals). Each candidate statement is evaluated in order:
        </p>
        <ol>
          <li>
            <strong>Skip greetings and filler:</strong> phrases like &ldquo;hi
            there&rdquo;, &ldquo;thanks&rdquo;, &ldquo;okay&rdquo;, or
            &ldquo;good morning&rdquo;.
          </li>
          <li>
            <strong>Skip questions:</strong> statements ending with{" "}
            <code>?</code>.
          </li>
          <li>
            <strong>Skip short noise:</strong> statements shorter than 8
            characters or fewer than 3 words.
          </li>
          <li>
            <strong>Classify memory type:</strong> procedural, episodic, entity,
            or semantic.
          </li>
          <li>
            <strong>Score importance and confidence:</strong> clamped to{" "}
            <code>[0, 1]</code> and checked against configurable{" "}
            <code>minImportance</code> (<code>0.4</code>) and{" "}
            <code>minConfidence</code> (<code>0.5</code>).
          </li>
        </ol>
      </section>

      <section className="docs-section" id="lifecycle">
        <h2>Reinforcement, conflicts, and superseding</h2>
        <p>
          During <code>Cortex.remember()</code>, normalized content is compared
          against active memories in the exact same scope (<code>userId</code>,{" "}
          <code>agentId</code>, <code>sessionId</code>):
        </p>
        <ul>
          <li>
            <strong>Exact duplicate:</strong> skipped for creation (
            <code>decision: &quot;skip&quot;</code>,{" "}
            <code>duplicateOfMemoryId</code>), while incrementing{" "}
            <code>reinforcementCount</code> and recording a{" "}
            <code>reinforced</code> history entry and trace.
          </li>
          <li>
            <strong>Conflict detection:</strong> deterministic slot matching (
            <code>use-for</code>, <code>prefer-for</code>, <code>prefer</code>,{" "}
            <code>name</code>, <code>work-at</code>, <code>live-in</code>)
            flags opposing active claims with mutual <code>conflictsWith</code>{" "}
            links and <code>conflicted</code> history entries.
          </li>
          <li>
            <strong>Explicit lifecycle actions:</strong>{" "}
            <code>MemoryLifecycle</code> provides <code>update()</code>,{" "}
            <code>archive()</code>, and <code>supersede(oldId, newId)</code>.
            Superseding marks the old memory <code>superseded</code>, sets{" "}
            <code>supersedes</code>/<code>supersededBy</code>, and clears the
            resolved conflict link.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="context">
        <h2>Context engineering funnel</h2>
        <p>
          <code>BasicContextBuilder</code> makes the gap between stored memory
          and prompt injection explicit across four stages:
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Trace field</th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Available</td>
                <td>
                  <code>availableCount</code>
                </td>
                <td>All memories stored in scope (including archived/superseded).</td>
              </tr>
              <tr>
                <td>Retrieved</td>
                <td>
                  <code>retrievedCount</code>
                </td>
                <td>Candidates evaluated and scored by the retriever.</td>
              </tr>
              <tr>
                <td>Selected</td>
                <td>
                  <code>selectedCount</code>
                </td>
                <td>Active candidates chosen within <code>maxMemories</code>.</td>
              </tr>
              <tr className="is-highlighted">
                <td>Injected</td>
                <td>
                  <code>injectedCount</code>
                </td>
                <td>
                  Selected memories that pass <code>minScore</code> and fit{" "}
                  <code>tokenBudget</code> (<code>ceil(chars / 4)</code>).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Every excluded item keeps its exact reason — status exclusion,
          retrieval limit, below <code>minScore</code>, or insufficient
          remaining token budget.
        </p>
      </section>

      <section className="docs-section" id="scoring">
        <h2>Scoring and ranking</h2>
        <p>
          <code>BasicRetriever</code> scores candidates across three normalized
          signals in <code>[0, 1]</code>:
        </p>
        <div className="formula-box">
          finalScore = (relevance * 0.60) + (importance * 0.25) + (recency * 0.15)
        </div>
        <ul>
          <li>
            <strong>Relevance (<code>lexicalScore</code>):</strong> fraction of
            unique normalized query tokens present in the memory content.
          </li>
          <li>
            <strong>Importance:</strong> stored <code>importance</code> clamped
            to <code>[0, 1]</code>.
          </li>
          <li>
            <strong>Recency (<code>recencyScore</code>):</strong>{" "}
            <code>exp(-ageDays / 30)</code> from <code>createdAt</code>.
          </li>
        </ul>
        <p>
          Non-active records (<code>superseded</code>, <code>archived</code>)
          are never selected, but remain visible in <code>RetrievalTrace</code>{" "}
          so developers can see why an outdated memory did not surface.
        </p>
      </section>

      <section className="docs-section" id="tracing">
        <h2>Observability, TraceStore, and sinks</h2>
        <p>
          Every trace is structured JSON-serializable data, never console logs.
          Pass a <code>TraceStore</code> (<code>InMemoryTraceStore</code>,{" "}
          <code>JsonFileTraceStore</code>, or <code>SqliteTraceStore</code>)
          into <code>Cortex</code>, <code>MemoryLifecycle</code>,{" "}
          <code>BasicContextBuilder</code>, <code>ContextEngine</code>, or{" "}
          <code>createCortexTurnRunner</code> to capture correlated timelines
          across all 8 trace kinds: <code>formation</code>,{" "}
          <code>storage</code>, <code>lifecycle</code>,{" "}
          <code>consolidation</code>, <code>decay</code>,{" "}
          <code>retrieval</code>, <code>context</code>, and{" "}
          <code>model_call</code>. Attach <code>createJsonlTraceSink</code> or{" "}
          <code>createWebhookTraceSink</code> to stream events to stdout or
          external collectors without coupling core contracts.
        </p>
      </section>

      <section className="docs-section" id="v3-intelligence">
        <h2>Hybrid retrieval, consolidation, decay, and diagnosis</h2>
        <ul>
          <li>
            <strong>Hybrid retrieval &amp; reranking:</strong>{" "}
            <code>HybridRetriever</code> combines embeddings (
            <code>LocalHashEmbedder</code> / <code>CachedEmbedder</code> or{" "}
            <code>OpenAICompatibleEmbedder</code>), lexical overlap,
            importance, recency, confidence, reinforcement, and strength, plus
            temporal <code>asOf</code> bounds and explainable reranking (with{" "}
            <code>-0.12</code> penalty on unresolved conflicts).
          </li>
          <li>
            <strong>Consolidation &amp; decay:</strong>{" "}
            <code>MemoryConsolidator</code> safely merges near-duplicates with
            dry-run preview (skipping conflicts), and{" "}
            <code>MemoryDecayEngine</code> evaluates/applies half-life retention
            policies.
          </li>
          <li>
            <strong>7-stage failure diagnosis:</strong>{" "}
            <code>diagnosePipelineFailure</code> walks formation, storage/scope,
            lifecycle, retrieval, ranking, context, and model output to return
            the exact <code>failedStage</code>, evidence, and suggestions.
          </li>
          <li>
            <strong>Privacy &amp; resilience:</strong> supports{" "}
            <code>namespace</code> tenant isolation, PII redaction, TTL{" "}
            <code>expiresAt</code>, <code>idempotencyKey</code>,{" "}
            <code>MemoryGovernance</code> export/purge,{" "}
            <code>withTimeout</code>, <code>withRetry</code>, and{" "}
            <code>safeParseJson</code>.
          </li>
          <li>
            <strong>External &amp; persistent adapters:</strong> plug in{" "}
            <code>@cortex/adapter-sqlite</code>,{" "}
            <code>@cortex/adapter-postgres</code> (<code>pgvector</code> HNSW),{" "}
            <code>@cortex/adapter-providers</code> (OpenAI-compatible /
            Ollama / Anthropic), <code>@cortex/adapter-supermemory</code>, or{" "}
            <code>@cortex/adapter-mem0</code> without touching core internals.
          </li>
        </ul>
      </section>

      <section className="docs-section" id="strategies">
        <h2>Pluggable strategy pipeline</h2>
        <p>
          Rather than locking applications to one algorithm,{" "}
          <code>@cortex/core/strategies</code> defines stable interfaces for
          every pipeline stage. Built-in implementations in{" "}
          <code>@cortex/memory</code> implement the exact same public contracts
          available to custom plugins:
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Interface</th>
                <th>Built-in strategies</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Search</td>
                <td><code>SearchStrategy</code></td>
                <td><code>BM25Search</code>, <code>VectorSearch</code>, <code>HybridSearch</code></td>
              </tr>
              <tr>
                <td>Ranking</td>
                <td><code>RankingStrategy</code></td>
                <td><code>CosineRanking</code>, <code>WeightedFusionRanker</code>, <code>ReciprocalRankFusion</code></td>
              </tr>
              <tr>
                <td>Retrieval</td>
                <td><code>SelectionStrategy</code></td>
                <td><code>TopKRetriever</code>, <code>ThresholdRetriever</code>, <code>MMRRetriever</code></td>
              </tr>
              <tr>
                <td>Deduplication</td>
                <td><code>DeduplicationStrategy</code></td>
                <td><code>ExactHashDeduplicator</code>, <code>CosineDeduplicator</code>, <code>SemanticDeduplicator</code></td>
              </tr>
              <tr>
                <td>Consolidation</td>
                <td><code>ConsolidationStrategy</code></td>
                <td><code>SimilarityConsolidator</code>, <code>SemanticConsolidator</code>, <code>TimeWindowConsolidator</code></td>
              </tr>
              <tr>
                <td>Forgetting / Decay</td>
                <td><code>ForgettingStrategy</code></td>
                <td><code>TTLForgetter</code>, <code>LRUForgetter</code>, <code>ImportanceDecayForgetter</code>, <code>TemporalDecayForgetter</code></td>
              </tr>
              <tr>
                <td>Context Selection</td>
                <td><code>ContextSelectionStrategy</code></td>
                <td><code>RelevanceFirstSelector</code>, <code>TokenBudgetGreedySelector</code>, <code>DiversityAwareSelector</code></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Every executed stage records a structured{" "}
          <code>StrategyStageTrace</code> containing the algorithm{" "}
          <code>strategy</code> name, <code>config</code> parameters,{" "}
          <code>inputCount</code>, <code>selectedIds</code>,{" "}
          <code>rejectedIds</code>, per-memory <code>scores</code>,{" "}
          <code>durationMs</code>, and <code>tokenUsage</code>. Use{" "}
          <code>compareStrategies()</code> or Cortex Studio&apos;s{" "}
          <strong>Strategy Lab</strong> (<code>9</code>) to benchmark presets
          side-by-side on <code>Recall@K</code>, <code>Precision@K</code>,{" "}
          <code>MRR</code>, latency, tokens, and context size.
        </p>
      </section>
    </DocsShell>
  );
}
