export interface NavItem {
  title: string;
  href: string;
  description: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export interface SearchEntry {
  title: string;
  section: string;
  href: string;
  keywords: string;
  excerpt: string;
}

export const DOC_NAV: NavGroup[] = [
  {
    label: "Start here",
    items: [
      {
        title: "Overview",
        href: "/",
        description: "What Cortex is, live trace workbench, and package summary.",
      },
      {
        title: "Quickstart",
        href: "/docs/quickstart",
        description: "Run remember, recall, forget, context building, lifecycle, and evals.",
      },
    ],
  },
  {
    label: "Core runtime",
    items: [
      {
        title: "Architecture",
        href: "/docs/architecture",
        description: "Acyclic package graph, SDK boundaries, and execution pipelines.",
      },
      {
        title: "Concepts",
        href: "/docs/concepts",
        description: "Lifecycle states, scopes, observability, context funnel, scoring, and strategies.",
      },
      {
        title: "Platform Guide (V4)",
        href: "/docs/platform",
        description: "In-depth guide: explainability, conflicts, time travel, scopes, typed memories, hooks, replay, benchmarking & auto-tuning.",
      },
      {
        title: "API Reference",
        href: "/docs/api",
        description: "Copy-paste usage recipes, CortexOptions, and Studio REST endpoints.",
      },
      {
        title: "Function Reference",
        href: "/docs/reference",
        description: "Every exported class, method, helper, error, strategy (27), metric, MCP tool (12), and adapter.",
      },
    ],
  },
  {
    label: "Guides & tooling",
    items: [
      {
        title: "Custom Adapters",
        href: "/docs/guides/custom-former",
        description: "Swap in custom formers, stores, and retrievers without coupling.",
      },
      {
        title: "MCP, Middleware & Adapters",
        href: "/docs/mcp",
        description: "Live MCP-to-Studio traces, Supermemory/Mem0 adapters, turn runner, and sinks.",
      },
      {
        title: "Studio, Portal & Roadmap",
        href: "/docs/playground",
        description: "Launch Cortex Studio (npx cortex studio), run the Portal, inspect traces and evals.",
      },
    ],
  },
];

export const SEARCH_INDEX: SearchEntry[] = [
  {
    title: "Overview",
    section: "Home",
    href: "/",
    keywords: "cortex memory runtime transparency traces observability lifecycle context",
    excerpt: "Observable TypeScript memory runtime with live formation and retrieval tracing.",
  },
  {
    title: "Quickstart",
    section: "Start here",
    href: "/docs/quickstart",
    keywords: "install pnpm remember recall forget traceStore contextBuilder lifecycle evals",
    excerpt: "Wire InMemoryStore, InMemoryTraceStore, Cortex, BasicContextBuilder, and MemoryLifecycle.",
  },
  {
    title: "remember() lifecycle",
    section: "Quickstart",
    href: "/docs/quickstart#remember",
    keywords: "remember formation trace reinforcement conflict provenance store",
    excerpt: "Form candidates, reinforce duplicates, flag conflicts, persist memories, and emit traces.",
  },
  {
    title: "recall() lifecycle",
    section: "Quickstart",
    href: "/docs/quickstart#recall",
    keywords: "recall query limit scope retrieval trace scores superseded archived",
    excerpt: "Retrieve active scoped candidates while surfacing excluded records with reasons.",
  },
  {
    title: "Context engineering quickstart",
    section: "Quickstart",
    href: "/docs/quickstart#context",
    keywords: "BasicContextBuilder tokenBudget minScore injected excluded available retrieved",
    excerpt: "Build prompt-ready model context and trace available, retrieved, selected, and injected counts.",
  },
  {
    title: "forget() deletion",
    section: "Quickstart",
    href: "/docs/quickstart#forget",
    keywords: "forget delete memoryId storage boolean trace",
    excerpt: "Remove a memory by ID through MemoryStore and record a storage trace.",
  },
  {
    title: "Package dependency graph",
    section: "Architecture",
    href: "/docs/architecture#packages",
    keywords: "packages core storage memory playground docs circular acyclic",
    excerpt: "@cortex/core has zero dependencies; @cortex/storage and @cortex/memory depend strictly downward.",
  },
  {
    title: "Layer separation",
    section: "Architecture",
    href: "/docs/architecture#layers",
    keywords: "sdk internal engine adapters portal lifecycle context observability evals",
    excerpt: "Public SDK (Cortex) separated from lifecycle, context, observability, adapters, and Portal.",
  },
  {
    title: "Memory representation",
    section: "Concepts",
    href: "/docs/concepts#representation",
    keywords: "memory type status version reinforcementCount history supersedes conflictsWith scope provenance",
    excerpt: "Core Memory shape with lifecycle status, versioned history, reinforcement, and conflict links.",
  },
  {
    title: "Formation heuristics",
    section: "Concepts",
    href: "/docs/concepts#formation",
    keywords: "BasicMemoryFormer filler question short threshold confidence importance",
    excerpt: "Deterministic rule-based extraction that explains every store and skip decision.",
  },
  {
    title: "Duplicate reinforcement & conflict detection",
    section: "Concepts",
    href: "/docs/concepts#lifecycle",
    keywords: "duplicate reinforced conflict detectConflicts supersede archive update history",
    excerpt: "Exact duplicates reinforce existing records; opposing claims link conflictsWith on both.",
  },
  {
    title: "Context engineering funnel",
    section: "Concepts",
    href: "/docs/concepts#context",
    keywords: "available retrieved selected injected tokenBudget minScore estimateTokens ContextTrace",
    excerpt: "Track every memory through available, retrieved, selected, and injected stages with reasons.",
  },
  {
    title: "Scoring & ranking formula",
    section: "Concepts",
    href: "/docs/concepts#scoring",
    keywords: "lexicalScore recencyScore importance finalScore weights 0.6 0.25 0.15",
    excerpt: "Weighted combination of lexical overlap (0.60), clamped importance (0.25), and 30-day recency decay (0.15).",
  },
  {
    title: "Observability & TraceStore",
    section: "Concepts",
    href: "/docs/concepts#tracing",
    keywords: "TraceStore InMemoryTraceStore TraceRecord formation retrieval context lifecycle storage",
    excerpt: "Structured trace records recorded across every operation, designed for UIs and evals.",
  },
  {
    title: "Cortex class",
    section: "API Reference",
    href: "/docs/api#cortex",
    keywords: "Cortex CortexOptions traceStore RememberResult RecallResult idGenerator now",
    excerpt: "Public SDK orchestrating remember(), recall(), and forget() with optional traceStore.",
  },
  {
    title: "Formation contracts",
    section: "API Reference",
    href: "/docs/api#formation",
    keywords: "MemoryInput MemoryCandidate MemoryFormer FormationTrace lifecycleEvent conflictWithMemoryIds",
    excerpt: "Interfaces for transforming raw input into candidates and store/skip/reinforce/conflict traces.",
  },
  {
    title: "Storage & TraceStore contracts",
    section: "API Reference",
    href: "/docs/api#storage",
    keywords: "MemoryStore MemoryQuery status InMemoryStore TraceStore InMemoryTraceStore TraceRecord",
    excerpt: "CRUD storage with status filtering plus TraceStore and InMemoryTraceStore.",
  },
  {
    title: "Retrieval contracts",
    section: "API Reference",
    href: "/docs/api#retrieval",
    keywords: "Retriever RetrievalQuery RetrievalResult RetrievalTrace RetrievalCandidateTrace status",
    excerpt: "Scoped retrieval contracts with active filtering and visible status-exclusion reasons.",
  },
  {
    title: "Context contracts",
    section: "API Reference",
    href: "/docs/api#context",
    keywords: "ContextBuilder ContextRequest ContextResult ContextTrace ContextItemTrace BasicContextBuilder estimateTokens",
    excerpt: "Contracts and default builder for token-budgeted context injection traces.",
  },
  {
    title: "Lifecycle & evals (@cortex/memory)",
    section: "API Reference",
    href: "/docs/api#memory-package",
    keywords: "MemoryLifecycle update archive supersede BasicContextBuilder runEvalSuite DEFAULT_EVAL_CASES",
    excerpt: "Default former, retriever, lifecycle manager, context builder, and deterministic eval runner.",
  },
  {
    title: "Custom MemoryFormer",
    section: "Guides & tooling",
    href: "/docs/guides/custom-former#former",
    keywords: "custom llm provider openai anthropic swap MemoryFormer",
    excerpt: "Replace BasicMemoryFormer with an LLM-powered or domain-specific extractor.",
  },
  {
    title: "Custom MemoryStore",
    section: "Guides & tooling",
    href: "/docs/guides/custom-former#store",
    keywords: "sqlite postgres redis custom MemoryStore adapter",
    excerpt: "Implement five async methods to back Cortex with any persistent database.",
  },
  {
    title: "Custom Retriever",
    section: "Guides & tooling",
    href: "/docs/guides/custom-former#retriever",
    keywords: "vector embedding hybrid reranker custom Retriever",
    excerpt: "Plug in semantic or hybrid retrieval while emitting the same RetrievalTrace contract.",
  },
  {
    title: "MCP Server & External Adapters",
    section: "Guides & tooling",
    href: "/docs/mcp",
    keywords: "mcp stdio openapi cortex_get_traces supermemory mem0 middleware turn runner jsonl webhook sink",
    excerpt: "Share live MCP traces with Studio, plug in Supermemory/Mem0, and correlate LLM turns.",
  },
  {
    title: "Complete Function Reference",
    section: "Core runtime",
    href: "/docs/reference",
    keywords: "reference functions classes methods parameters return errors CortexError withTimeout withRetry safeParseJson redactSensitiveText aggregateTraceStats",
    excerpt: "Exhaustive signature-by-signature documentation of every exported symbol across all 10 @cortex/* packages.",
  },
  {
    title: "Resilience, Errors & Redaction Helpers",
    section: "Function Reference",
    href: "/docs/reference#core",
    keywords: "CortexError CortexConfigError CortexTimeoutError CortexProviderError withTimeout withRetry safeParseJson redactSensitiveText extractClaim detectConflicts aggregateTraceStats",
    excerpt: "Error codes, exponential backoff retries, LLM JSON fence stripping, PII scrubbing, and trace stats rollups.",
  },
  {
    title: "All 27 Built-in Strategy Classes",
    section: "Function Reference",
    href: "/docs/reference#memory-strategies",
    keywords: "BM25Search VectorSearch HybridSearch CosineRanking WeightedFusionRanker ReciprocalRankFusion TopKRetriever ThresholdRetriever MMRRetriever ExactHashDeduplicator CosineDeduplicator SemanticDeduplicator KeepBothResolver SupersedeOldResolver PreferRecentResolver PreferHighConfidenceResolver CustomConflictResolver SimilarityConsolidator SemanticConsolidator TimeWindowConsolidator TTLForgetter LRUForgetter ImportanceDecayForgetter TemporalDecayForgetter RelevanceFirstSelector TokenBudgetGreedySelector DiversityAwareSelector",
    excerpt: "Complete table of every Search, Ranking, Selection, Dedup, Conflict, Consolidation, Forgetting, and Context strategy.",
  },
  {
    title: "IR Metrics, Replay & Optimizer Helpers",
    section: "Function Reference",
    href: "/docs/reference#memory-evals",
    keywords: "precisionAtK recallAtK mrr formationMetrics contextRecall contextUtilization replayRetrieval buildReplaySpec benchmarkPipelines optimizePipeline checkRegression",
    excerpt: "Exact parameter lists and return shapes for evaluation metrics, non-mutating replay, and auto-tuning.",
  },
  {
    title: "MCP (12 Tools) & Adapter Reference",
    section: "Function Reference",
    href: "/docs/reference#mcp-studio",
    keywords: "CortexToolService handleMcpRequest buildOpenApiSpec SqliteMemoryStore PostgresMemoryStore LLMMemoryFormer SupermemoryStore Mem0Store",
    excerpt: "All 12 MCP/OpenAPI tool contracts, Studio server exports, and all 5 zero-dep adapters.",
  },
  {
    title: "Cortex Studio (local DevTools)",
    section: "Guides & tooling",
    href: "/docs/playground#studio",
    keywords: "studio cli npx cortex studio local-first devtools prisma timeline traces diagnosis strategy lab compare runs connectors import replay time travel explainability optimize",
    excerpt: "Account-free local web debugger at 127.0.0.1:4400 with span waterfall, Time Travel scrubber, explainability drawer, Replay Debugger, Benchmark & Auto-Tune, and Connectors.",
  },
  {
    title: "Platform Guide (V4) — Overview",
    section: "Platform Guide (V4)",
    href: "/docs/platform",
    keywords: "v4 observable memory infrastructure explain replay evaluate compare tune lifecycle conflict time travel hooks typed",
    excerpt: "End-to-end developer guide for Store -> Retrieve -> Explain -> Trace -> Replay -> Evaluate -> Compare -> Tune.",
  },
  {
    title: "Memory Explainability",
    section: "Platform Guide (V4)",
    href: "/docs/platform#explainability",
    keywords: "why retrieved rejected rerankScore semanticScore relevanceScore importanceScore recencyScore finalScore strategy drawer",
    excerpt: "Inspect every signal, rerank delta, responsible strategy, and rejection reason per candidate memory.",
  },
  {
    title: "Memory Lifecycle State Machine",
    section: "Platform Guide (V4)",
    href: "/docs/platform#lifecycle",
    keywords: "candidate active reinforced consolidated decayed superseded archived expired fromStatus toStatus history",
    excerpt: "Explicit state transitions driven by formation, dedup, consolidation, conflict resolution, and forgetting.",
  },
  {
    title: "Conflict Detection & Resolution",
    section: "Platform Guide (V4)",
    href: "/docs/platform#conflicts",
    keywords: "KeepBothResolver SupersedeOldResolver PreferRecentResolver PreferHighConfidenceResolver CustomConflictResolver conflictResolver",
    excerpt: "Detect semantic contradictions and resolve via five pluggable strategies without losing history.",
  },
  {
    title: "Memory Versioning & Time Travel",
    section: "Platform Guide (V4)",
    href: "/docs/platform#time-travel",
    keywords: "cortex.memory.history cortex.memory.at timestamp version snapshot scrubber iso",
    excerpt: "Query complete version history and reconstruct a memory's content and status at any timestamp.",
  },
  {
    title: "Hierarchical & Multi-Scope Isolation",
    section: "Platform Guide (V4)",
    href: "/docs/platform#scopes",
    keywords: "organizationId applicationId namespace userId agentId sessionId scopes multi-scope isolation",
    excerpt: "Hard tenant/user/agent/session filtering with explicit RetrievalQuery.scopes allow-lists.",
  },
  {
    title: "Typed Memories (defineMemory)",
    section: "Platform Guide (V4)",
    href: "/docs/platform#typed-memories",
    keywords: "defineMemory schema validate create metadata structured string number boolean CortexConfigError",
    excerpt: "Register runtime-validated structured memory schemas that store both metadata and semantic text.",
  },
  {
    title: "Lifecycle Hooks & Middleware",
    section: "Platform Guide (V4)",
    href: "/docs/platform#hooks",
    keywords: "beforeRemember afterRemember beforeSearch afterSearch beforeRank afterRank beforeRetrieve afterRetrieve beforeConsolidate afterConsolidate",
    excerpt: "Intercept all 5 pipeline stages for PII filtering, auth, custom scoring, validation, and telemetry.",
  },
  {
    title: "Replay Debugger",
    section: "Platform Guide (V4)",
    href: "/docs/platform#replay",
    keywords: "replayRetrieval buildReplaySpec mutatedProduction rankingChanges deltas side-by-side",
    excerpt: "Rerun retrieval over frozen snapshots in an isolated store without mutating production memory.",
  },
  {
    title: "Algorithm Benchmarking (evals.compare)",
    section: "Platform Guide (V4)",
    href: "/docs/platform#benchmarking",
    keywords: "evals.compare benchmarkPipelines NAMED_BENCHMARK_PIPELINES bm25 vector hybrid hybrid-mmr hybrid-threshold CortexEvaluator",
    excerpt: "Benchmark named retrieval pipelines on Recall@K, Precision@K, MRR, latency, tokens, and context size.",
  },
  {
    title: "Strategy Recommendation & Auto-Tuning",
    section: "Platform Guide (V4)",
    href: "/docs/platform#optimize",
    keywords: "cortex.optimize optimizePipeline objective recall latency contextTokens recommendation grid",
    excerpt: "Grid-search 16 strategy combinations against latency and token constraints without mutating config.",
  },
  {
    title: "Pluggable strategy pipeline",
    section: "Concepts",
    href: "/docs/concepts#strategies",
    keywords: "strategies plugin bm25 vector hybrid rrf mmr threshold cosine semantic deduplicator consolidator ttl lru decay diversity greedy compareStrategies",
    excerpt: "Swap Search, Ranking, Retrieval, Dedup, Consolidation, Forgetting, and Context algorithms with full StrategyStageTrace observability.",
  },
  {
    title: "Strategy pipeline API & examples",
    section: "API Reference",
    href: "/docs/api#strategies",
    keywords: "HybridSearch MMRRetriever ReciprocalRankFusion SemanticConsolidator ImportanceDecayForgetter DiversityAwareSelector",
    excerpt: "Configure custom algorithms directly inside new Cortex({ searcher, ranker, retriever, consolidator, forgetter, contextSelector }).",
  },
  {
    title: "Cortex Portal",
    section: "Guides & tooling",
    href: "/docs/playground",
    keywords: "portal inspector playground web lab memories traces evals history provenance",
    excerpt: "Seven-view developer portal for lab testing, memory history, trace logs, and evals.",
  },
  {
    title: "Deferred V0.2 roadmap",
    section: "Guides & tooling",
    href: "/docs/playground#roadmap",
    keywords: "roadmap v0.2 consolidation decay vectors graph llm persistent storage",
    excerpt: "What remains intentionally deferred beyond the current MVP.",
  },
];
