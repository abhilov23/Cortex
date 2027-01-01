import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell, StatusBadge } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Memory Pipelines — Cortex Documentation",
  description:
    "Visual stage-by-stage walkthrough of Cortex's explicit Remember and Recall pipelines with inputs, outputs, configuration, and real examples.",
};

const REMEMBER_STAGES = [
  {
    num: "01",
    name: "Input",
    what: "Accepts raw text, hierarchical scope, provenance, TTL, correlationId, and optional idempotencyKey.",
    why: "Enforces idempotency, PII redaction, and beforeRemember hooks before any extraction runs.",
    input: "MemoryInput",
    output: "Sanitized MemoryInput",
    config: "redactor, defaultTtlMs, hooks.beforeRemember",
    example: '"Hi! I use TypeScript for backend APIs." -> redacted & normalized',
  },
  {
    num: "02",
    name: "Extraction",
    what: "Splits raw observations into candidate statements and drops greetings, questions, and short noise.",
    why: "Prevents raw chat chatter from polluting long-term memory.",
    input: "Sanitized text",
    output: "MemoryCandidate[] + FormationCandidateTrace[]",
    config: "former: BasicMemoryFormer | LLMMemoryFormer",
    example: 'Drops "Hi!"; keeps "I use TypeScript for backend APIs."',
  },
  {
    num: "03",
    name: "Classification",
    what: "Assigns memory type (semantic, episodic, procedural, entity), importance, and confidence.",
    why: "Lets retrieval, decay, and context builders weigh durable preferences above fleeting events.",
    input: "Extracted statement",
    output: "Typed candidate with scores in [0, 1]",
    config: "minImportance (0.4), minConfidence (0.5)",
    example: "type: semantic, importance: 0.80, confidence: 0.90",
  },
  {
    num: "04",
    name: "Deduplication",
    what: "Matches normalized content (or custom deduplicator) against recallable memories in the exact scope.",
    why: "Turns repeats into reinforcement (active -> reinforced, +0.15 strength) instead of duplicate copies.",
    input: "Candidate + scoped active records",
    output: "New candidate or reinforced existing record",
    config: "deduplicator: ExactHash | Cosine | Semantic",
    example: '"i use typescript for backend apis" reinforces mem_1 (1x)',
  },
  {
    num: "05",
    name: "Conflict Detection",
    what: "Runs extractClaim() / detectConflicts() across 6 slot patterns (first- and third-person).",
    why: "Prevents silent contradiction buildup; links conflictsWith or applies conflictResolver.",
    input: "Candidate + exact-scope recallable records",
    output: "Conflict links and/or resolution status",
    config: "conflictResolver: KeepBoth | SupersedeOld | PreferRecent | PreferHighConfidence | Custom",
    example: '"User prefers Python" vs "User now prefers TypeScript"',
  },
  {
    num: "06",
    name: "Storage",
    what: "Persists the new Memory record with v1 history, provenance, validFrom, and optional expiresAt.",
    why: "Keeps history auditable and enforces hard scope isolation inside the MemoryStore adapter.",
    input: "Validated Memory object",
    output: "Stored Memory + storage trace",
    config: "store: InMemory | JsonFile | Sqlite | Postgres | Supermemory | Mem0",
    example: "Stored mem_2 (status: active, version: 1)",
  },
  {
    num: "07",
    name: "Indexing",
    what: "Computes and stores embedding vectors when an EmbeddingProvider is configured.",
    why: "Enables fast semantic and hybrid similarity matching during recall without re-embedding every query.",
    input: "Memory content",
    output: "memory.embedding vector (or lexical-only note)",
    config: "embedder: LocalHashEmbedder | CachedEmbedder | OpenAICompatibleEmbedder",
    example: "Indexed 128-dim embedding (0 network calls with LocalHashEmbedder)",
  },
];

const RECALL_STAGES = [
  {
    num: "01",
    name: "Query",
    what: "Captures the original user/agent query verbatim plus scope, scopes[] allow-list, limit, and optional asOf.",
    why: "Preserves exact auditability inside RetrievalTrace.originalQuery.",
    input: "RetrievalQuery",
    output: "Original query + scope constraints",
    config: "query.scope, query.scopes, query.asOf, query.limit",
    example: '"What language is used for backend APIs?"',
  },
  {
    num: "02",
    name: "Query Processing",
    what: "Normalizes text via normalizeQueryText() (lowercases, strips punctuation & stop words, deduplicates tokens).",
    why: "Stabilizes keyword overlap and lets traces compare originalQuery vs processedQuery.",
    input: "originalQuery",
    output: "processedQuery",
    config: "Built-in normalizeQueryText()",
    example: '"language backend apis"',
  },
  {
    num: "03",
    name: "Candidate Generation",
    what: "Lists records strictly inside scope (or query.scopes[]), then filters temporal bounds and recallable statuses.",
    why: "Guarantees zero cross-tenant leakage and respects validFrom/validUntil/expiresAt.",
    input: "MemoryStore contents",
    output: "Recallable active | reinforced | consolidated pool",
    config: "includeInactive, asOf, query.scopes",
    example: "12 in scope -> 10 temporally valid -> 8 recallable",
  },
  {
    num: "04",
    name: "Retrieval",
    what: "Scores candidates via lexical, semantic/vector, or hybrid search.",
    why: "Separates raw candidate scoring from reranking and diversity filtering.",
    input: "Recallable pool + query",
    output: "SearchHit[] (keywordScore, semanticScore, score)",
    config: "searcher OR search: { strategy: 'bm25' | 'vector' | 'hybrid' }",
    example: "HybridSearch (0.7 semantic / 0.3 keyword) -> 8 hits",
  },
  {
    num: "05",
    name: "Ranking",
    what: "Orders hits using weighted fusion, cosine similarity, or Reciprocal Rank Fusion (RRF).",
    why: "Prevents fragile score-scale mismatches and records preRankScore vs rerankScore.",
    input: "SearchHit[]",
    output: "RankedHit[]",
    config: "ranker OR ranking: { strategy: 'cosine' | 'weighted' | 'rrf' }",
    example: "ReciprocalRankFusion (k=60) promotes consensus hits",
  },
  {
    num: "06",
    name: "Filtering",
    what: "Selects final candidates up to limit via Top-K, score threshold, or MMR diversity selection.",
    why: "Drops low-signal noise or near-duplicate phrasing and logs explicit rejection reasons.",
    input: "RankedHit[]",
    output: "selected[] + rejected[] with reasons",
    config: "retriever OR retrieval: { strategy: 'topk' | 'threshold' | 'mmr' }",
    example: "Selected 3; rejected 5 (limit or MMR diversity)",
  },
  {
    num: "07",
    name: "Context Assembly",
    what: "Hands selected memories to selectContext() / ContextEngine for dedup, compression, and token budgeting.",
    why: "Distinguishes retrieved memories from what actually entered the model prompt.",
    input: "selected[] + tokenBudget",
    output: "Prompt text + dropped items + tokensUsed",
    config: "contextSelector: RelevanceFirst | TokenBudgetGreedy | DiversityAware",
    example: "Injected 2 of 3 (41 / 60 tokens used)",
  },
];

const PIPELINE_CODE = `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "@abhilov/cortex-memory";

const traceStore = new InMemoryTraceStore();
const cortex = new Cortex({
  store: new InMemoryStore(),
  former: new BasicMemoryFormer(),
  search: { strategy: "hybrid" },
  retrieval: { strategy: "mmr", lambda: 0.65 },
  ranking: { strategy: "rrf", k: 60 },
  traceStore,
});

const saved = await cortex.remember({
  content: "Hi! I use TypeScript for backend APIs.",
  scope: { userId: "user_1" },
});
console.log(saved.trace.stages); // 7 Remember stages with timings & counts

const recalled = await cortex.recall({
  query: "What language is used for backend APIs?",
  scope: { userId: "user_1" },
  limit: 3,
});
console.log(recalled.trace.originalQuery, recalled.trace.processedQuery);
console.log(recalled.trace.stages); // 7 Recall stages with timings & counts`;

export default function PipelinesPage() {
  return (
    <DocsShell
      title="Memory Pipelines"
      lead="Both remember() and recall() execute explicit 7-stage pipelines and record per-stage counts, timings, and errors inside structured traces."
      status="available"
    >
      <section className="docs-section" id="remember-pipeline">
        <h2>Remember Pipeline</h2>
        <p>
          Transforms raw observations into typed, deduplicated, conflict-checked,
          indexed memories while recording a <code>FormationTrace</code>.
        </p>
        <div className="stage-flow">
          {REMEMBER_STAGES.map((st) => (
            <div key={st.num} className="stage-card">
              <span className="stage-num">{st.num}</span>
              <span className="stage-name">{st.name}</span>
              <span className="stage-meta">{st.output.split(" ")[0]}</span>
            </div>
          ))}
        </div>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>What &amp; Why</th>
                <th>Input &rarr; Output</th>
                <th>Configuration &amp; Example</th>
              </tr>
            </thead>
            <tbody>
              {REMEMBER_STAGES.map((st) => (
                <tr key={st.num}>
                  <td><code>{st.num}</code> <strong>{st.name}</strong></td>
                  <td>{st.what}<br /><span style={{ color: "var(--color-muted)" }}>{st.why}</span></td>
                  <td><code>{st.input}</code> &rarr; <code>{st.output}</code></td>
                  <td><code>{st.config}</code><br />{st.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="recall-pipeline">
        <h2>Recall Pipeline</h2>
        <p>
          Separates candidate generation, scoring, ranking, filtering, and
          context assembly so developers can see exactly where a memory entered,
          rose, fell, or dropped.
        </p>
        <div className="stage-flow">
          {RECALL_STAGES.map((st) => (
            <div key={st.num} className="stage-card">
              <span className="stage-num">{st.num}</span>
              <span className="stage-name">{st.name}</span>
              <span className="stage-meta">{st.input.split(" ")[0]}</span>
            </div>
          ))}
        </div>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>What &amp; Why</th>
                <th>Input &rarr; Output</th>
                <th>Configuration &amp; Example</th>
              </tr>
            </thead>
            <tbody>
              {RECALL_STAGES.map((st) => (
                <tr key={st.num}>
                  <td><code>{st.num}</code> <strong>{st.name}</strong></td>
                  <td>{st.what}<br /><span style={{ color: "var(--color-muted)" }}>{st.why}</span></td>
                  <td><code>{st.input}</code> &rarr; <code>{st.output}</code></td>
                  <td><code>{st.config}</code><br />{st.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="callout">
          <strong>Note on Stage 07 (Context Assembly):</strong>{" "}
          <code>cortex.recall()</code> emits the hand-off stage marker so traces
          always reflect the full 7-stage pipeline; actual token-budget packing
          runs when you call <code>cortex.selectContext()</code>,{" "}
          <code>BasicContextBuilder.build()</code>, or{" "}
          <code>ContextEngine.assemble()</code>. <StatusBadge status="available" />
        </div>
      </section>

      <section className="docs-section" id="inspect">
        <h2>Inspecting stages in code</h2>
        <CodeBlock filename="pipelines.ts" code={PIPELINE_CODE} />
        <p>
          Next step: choose and tune algorithms per stage in{" "}
          <Link href="/docs/designing-memory">Designing Memory</Link>.
        </p>
      </section>
    </DocsShell>
  );
}
