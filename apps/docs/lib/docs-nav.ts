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
        title: "Introduction",
        href: "/",
        description: "What Cortex is, Design -> Run -> Observe -> Evaluate -> Optimize, and live workbench.",
      },
      {
        title: "Quickstart",
        href: "/docs/quickstart",
        description: "Install packages, store your first memory, trace recall, build context, and run evals.",
      },
    ],
  },
  {
    label: "Core concepts",
    items: [
      {
        title: "Concepts & Lifecycle",
        href: "/docs/concepts",
        description: "Memory model, 8 lifecycle states, conflicts, context funnel, scoring, and strategies.",
      },
      {
        title: "Memory Pipelines",
        href: "/docs/pipelines",
        description: "Visual stage-by-stage breakdown of the 7-stage Remember and Recall pipelines.",
      },
      {
        title: "Architecture",
        href: "/docs/architecture",
        description: "Acyclic package graph, extension points, and contributor layout.",
      },
    ],
  },
  {
    label: "Designing memory",
    items: [
      {
        title: "Designing Memory",
        href: "/docs/designing-memory",
        description: "Semantic, keyword/BM25, hybrid, temporal, metadata, RRF, MMR, and threshold strategies.",
      },
      {
        title: "Platform Guide",
        href: "/docs/platform",
        description: "Explainability, conflicts, time travel, scopes, typed memories, hooks, replay & optimizer.",
      },
      {
        title: "Custom Adapters",
        href: "/docs/guides/custom-former",
        description: "Connect SQLite, Postgres+pgvector, Ollama, OpenAI, Anthropic, Supermemory, or Mem0.",
      },
    ],
  },
  {
    label: "Observe & evaluate",
    items: [
      {
        title: "Tracing & Debugging",
        href: "/docs/observability",
        description: "Inspect Recall/Remember traces, candidate scores, and debug bad retrieval.",
      },
      {
        title: "Evaluations & Experiments",
        href: "/docs/evaluations",
        description: "First-principles guide to Precision@K, Recall@K, MRR, nDCG@K, cortex.eval(), and trade-offs.",
      },
    ],
  },
  {
    label: "Tooling & reference",
    items: [
      {
        title: "Cortex Studio & Portal",
        href: "/docs/playground",
        description: "Interactive screen previews, Memory Playground, Trace Replay & Lineage, CLI flags, and Strategy Lab.",
      },
      {
        title: "MCP & Plugins",
        href: "/docs/mcp",
        description: "Shared 12-tool MCP stdio/OpenAPI server, turn runner, OTLP sinks, and host plugins.",
      },
      {
        title: "API Usage Reference",
        href: "/docs/api",
        description: "Copy-paste recipes, CortexOptions, and Studio HTTP/SSE endpoints.",
      },
      {
        title: "Function Reference",
        href: "/docs/reference",
        description: "Every exported class, method, helper, error, strategy (27), metric, tool (12), and adapter.",
      },
      {
        title: "Roadmap",
        href: "/docs/roadmap",
        description: "Honest breakdown of Available, Experimental, and Planned features.",
      },
    ],
  },
];

export const SEARCH_INDEX: SearchEntry[] = [
  {
    title: "Introduction",
    section: "Start here",
    href: "/",
    keywords: "cortex memory engineering platform design run observe evaluate optimize",
    excerpt: "Open-source memory engineering platform for AI agents: Design -> Run -> Observe -> Evaluate -> Optimize.",
  },
  {
    title: "Quickstart",
    section: "Start here",
    href: "/docs/quickstart",
    keywords: "install pnpm remember recall forget traceStore contextBuilder lifecycle evals",
    excerpt: "Wire InMemoryStore, InMemoryTraceStore, Cortex, BasicContextBuilder, and MemoryLifecycle.",
  },
  {
    title: "Remember & Recall Pipelines",
    section: "Core concepts",
    href: "/docs/pipelines",
    keywords: "pipeline remember recall input extraction classification deduplication conflict storage indexing query processing candidate generation retrieval ranking filtering context assembly",
    excerpt: "Visual stage-by-stage breakdown of both 7-stage pipelines with inputs, outputs, config, and examples.",
  },
  {
    title: "Concepts & Lifecycle",
    section: "Core concepts",
    href: "/docs/concepts",
    keywords: "memory type status version reinforcementCount history supersedes conflictsWith scope provenance",
    excerpt: "Core Memory shape, 8 lifecycle states, reinforcement, conflicts, scoring, and context funnel.",
  },
  {
    title: "Architecture",
    section: "Core concepts",
    href: "/docs/architecture",
    keywords: "packages core storage memory mcp studio adapter circular acyclic contributor",
    excerpt: "@abhilov/cortex-core has zero dependencies; every package depends strictly downward.",
  },
  {
    title: "Designing Memory & Strategies",
    section: "Designing memory",
    href: "/docs/designing-memory",
    keywords: "semantic vector keyword bm25 hybrid temporal metadata filter weighted rrf mmr threshold declarative",
    excerpt: "Choose and configure search, retrieval, ranking, temporal, and metadata strategies.",
  },
  {
    title: "Platform Guide — Overview",
    section: "Designing memory",
    href: "/docs/platform",
    keywords: "explainability conflicts time travel scopes defineMemory hooks replay benchmark optimize",
    excerpt: "In-depth recipes for conflict resolvers, time travel, hierarchical scopes, typed memories, hooks, replay & optimizer.",
  },
  {
    title: "Custom Adapters",
    section: "Designing memory",
    href: "/docs/guides/custom-former",
    keywords: "sqlite postgres pgvector openai ollama anthropic supermemory mem0 custom MemoryStore",
    excerpt: "Plug in real databases, LLM providers, embeddings, or hosted memory services.",
  },
  {
    title: "Tracing & Debugging",
    section: "Observe & evaluate",
    href: "/docs/observability",
    keywords: "trace originalQuery processedQuery semanticScore relevanceScore recencyScore importanceScore rerankScore finalScore diagnosePipelineFailure debugging bad retrieval",
    excerpt: "Inspect every Recall trace stage and candidate score, and diagnose bad retrieval in 7 stages.",
  },
  {
    title: "Evaluations & Experiments",
    section: "Observe & evaluate",
    href: "/docs/evaluations",
    keywords: "eval precisionAtK recallAtK mrr ndcgAtK duplicateRate contradictionRate contextPollution tokenEfficiency compare experiment regression",
    excerpt: "First-principles guide to IR & memory metrics, cortex.eval(), and trade-off reasoning.",
  },
  {
    title: "Cortex Studio & Portal",
    section: "Tooling & reference",
    href: "/docs/playground#visual-tour",
    keywords: "studio npx @abhilov/cortex-studio studio playground replay lineage registry visuals screenshots waterfall relationships timeline explainability benchmark runs sse",
    excerpt: "Local-first DevTools at 127.0.0.1:4400 with interactive UI previews, Memory Playground, Trace Replay & Lineage, and Strategy Lab.",
  },
  {
    title: "MCP Server & Plugins",
    section: "Tooling & reference",
    href: "/docs/mcp",
    keywords: "mcp stdio openapi 12 tools antigravity claude chatgpt supermemory mem0 otlp turn runner",
    excerpt: "Shared 12-tool MCP/OpenAPI server, live Studio traces, turn-runner middleware, and host plugins.",
  },
  {
    title: "API Usage Reference",
    section: "Tooling & reference",
    href: "/docs/api",
    keywords: "CortexOptions Studio HTTP REST API /api/replay /api/evals/compare /api/optimize /api/runs",
    excerpt: "Practical recipes, full CortexOptions table, and complete Studio HTTP/SSE endpoints.",
  },
  {
    title: "Complete Function Reference",
    section: "Tooling & reference",
    href: "/docs/reference",
    keywords: "reference functions classes methods errors strategies 27 metrics helpers adapters",
    excerpt: "Exhaustive signature-by-signature documentation of every exported symbol across all 10 @abhilov/cortex-* packages.",
  },
  {
    title: "Roadmap & Feature Status",
    section: "Tooling & reference",
    href: "/docs/roadmap",
    keywords: "roadmap available experimental planned bitemporal prompt caching dreaming longmemeval locomo zep",
    excerpt: "Honest distinction between Available, Experimental, and Planned Cortex capabilities.",
  },
];
