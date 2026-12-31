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
        description: "Install workspace packages and run remember, recall, and forget.",
      },
    ],
  },
  {
    label: "Core runtime",
    items: [
      {
        title: "Architecture",
        href: "/docs/architecture",
        description: "Acyclic package graph, SDK boundaries, and execution flow.",
      },
      {
        title: "Concepts",
        href: "/docs/concepts",
        description: "Representation, formation, storage, scoring, and tracing.",
      },
      {
        title: "API Reference",
        href: "/docs/api",
        description: "Complete TypeScript contracts for core, storage, and memory.",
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
        title: "Playground & Roadmap",
        href: "/docs/playground",
        description: "Run the interactive inspector and review deferred V0.2 scope.",
      },
    ],
  },
];

export const SEARCH_INDEX: SearchEntry[] = [
  {
    title: "Overview",
    section: "Home",
    href: "/",
    keywords: "cortex memory runtime transparency traces typescript agents",
    excerpt: "Observable TypeScript memory runtime with live formation and retrieval tracing.",
  },
  {
    title: "Quickstart",
    section: "Start here",
    href: "/docs/quickstart",
    keywords: "install pnpm remember recall forget setup vitest",
    excerpt: "Instantiate InMemoryStore, BasicMemoryFormer, BasicRetriever, and Cortex in under twenty lines.",
  },
  {
    title: "remember() lifecycle",
    section: "Quickstart",
    href: "/docs/quickstart#remember",
    keywords: "remember formation trace deduplication provenance store",
    excerpt: "Transform raw input into formed candidates, skip duplicates, store memories, and inspect FormationTrace.",
  },
  {
    title: "recall() lifecycle",
    section: "Quickstart",
    href: "/docs/quickstart#recall",
    keywords: "recall query limit scope retrieval trace scores",
    excerpt: "Retrieve scoped candidates, score relevance, importance, and recency, and return RetrievalTrace.",
  },
  {
    title: "forget() deletion",
    section: "Quickstart",
    href: "/docs/quickstart#forget",
    keywords: "forget delete memoryId storage boolean",
    excerpt: "Remove a memory by ID through the configured MemoryStore abstraction.",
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
    keywords: "sdk internal engine adapters developer tooling",
    excerpt: "Public SDK (Cortex) separated from internal engines, concrete adapters, and inspector tooling.",
  },
  {
    title: "Memory representation",
    section: "Concepts",
    href: "/docs/concepts#representation",
    keywords: "memory type semantic episodic procedural entity scope provenance metadata",
    excerpt: "Core Memory shape with scope isolation, importance, confidence, provenance, and timestamps.",
  },
  {
    title: "Formation heuristics",
    section: "Concepts",
    href: "/docs/concepts#formation",
    keywords: "BasicMemoryFormer filler question short threshold confidence importance",
    excerpt: "Deterministic rule-based extraction that explains every store and skip decision.",
  },
  {
    title: "Duplicate handling",
    section: "Concepts",
    href: "/docs/concepts#deduplication",
    keywords: "duplicate normalized exact scope duplicateOfMemoryId skip",
    excerpt: "Runtime-level deduplication scoped by exact userId, agentId, and sessionId equality.",
  },
  {
    title: "Scoring & ranking formula",
    section: "Concepts",
    href: "/docs/concepts#scoring",
    keywords: "lexicalScore recencyScore importance finalScore weights 0.6 0.25 0.15",
    excerpt: "Weighted combination of lexical overlap (0.60), clamped importance (0.25), and 30-day recency decay (0.15).",
  },
  {
    title: "Tracing contract",
    section: "Concepts",
    href: "/docs/concepts#tracing",
    keywords: "FormationTrace RetrievalTrace UI serializable reason durationMs",
    excerpt: "Plain serializable trace objects built for UIs and tests, never console logging.",
  },
  {
    title: "Cortex class",
    section: "API Reference",
    href: "/docs/api#cortex",
    keywords: "Cortex CortexOptions RememberResult RecallResult idGenerator now",
    excerpt: "Public SDK orchestrating remember(), recall(), and forget() over injected abstractions.",
  },
  {
    title: "Formation contracts",
    section: "API Reference",
    href: "/docs/api#formation",
    keywords: "MemoryInput MemoryCandidate MemoryFormer FormationResult FormationTrace FormationCandidateTrace",
    excerpt: "Interfaces for transforming raw input into candidates and store/skip traces.",
  },
  {
    title: "Storage contracts",
    section: "API Reference",
    href: "/docs/api#storage",
    keywords: "MemoryStore MemoryQuery InMemoryStore create get update delete list",
    excerpt: "Database-independent CRUD contract plus the built-in InMemoryStore adapter.",
  },
  {
    title: "Retrieval contracts",
    section: "API Reference",
    href: "/docs/api#retrieval",
    keywords: "Retriever RetrievalQuery RetrievalResult RetrievalTrace RetrievalCandidateTrace",
    excerpt: "Interfaces for scoped candidate retrieval, ranking, and self-contained candidate traces.",
  },
  {
    title: "@cortex/memory helpers",
    section: "API Reference",
    href: "/docs/api#memory-package",
    keywords: "BasicMemoryFormer BasicMemoryFormerOptions BasicRetriever lexicalScore recencyScore",
    excerpt: "Default deterministic former, lexical/recency retriever, and pure scoring functions.",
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
    title: "Playground & Inspector",
    section: "Guides & tooling",
    href: "/docs/playground",
    keywords: "inspector playground web port 3000 formation stored recall trace",
    excerpt: "Launch the local Next.js inspector to test formation, scope isolation, and scoring live.",
  },
  {
    title: "Deferred V0.2 roadmap",
    section: "Guides & tooling",
    href: "/docs/playground#roadmap",
    keywords: "roadmap v0.2 consolidation decay vectors graph conflict resolution",
    excerpt: "What V0.1 intentionally omits so the core runtime stays small and auditable.",
  },
];
