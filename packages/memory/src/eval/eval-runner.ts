import { Cortex, type RetrievalStrategy } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { MemoryConsolidator } from "../consolidation";
import { BasicContextBuilder } from "../context";
import { MemoryDecayEngine } from "../decay";
import { BasicMemoryFormer } from "../formation";
import { MemoryLifecycle } from "../lifecycle";
import {
  BasicRetriever,
  HybridRetriever,
  LocalHashEmbedder,
} from "../retrieval";

export type EvalCategory =
  | "formation"
  | "lifecycle"
  | "consolidation"
  | "temporal"
  | "decay"
  | "retrieval"
  | "ranking"
  | "context"
  | "e2e";

export interface EvalConfig {
  label: string;
  strategy: RetrievalStrategy;
  enableReranking?: boolean;
  deduplicate?: boolean;
  compress?: boolean;
}

export const DEFAULT_EVAL_CONFIG: EvalConfig = {
  label: "Hybrid + Rerank",
  strategy: "hybrid",
  enableReranking: true,
  deduplicate: true,
  compress: true,
};

export interface EvalCaseOutcome {
  passed: boolean;
  expected: string;
  actual: string;
  detail?: string;
}

export interface EvalContext {
  cortex: Cortex;
  store: InMemoryStore;
  traceStore: InMemoryTraceStore;
  lifecycle: MemoryLifecycle;
  consolidator: MemoryConsolidator;
  decayEngine: MemoryDecayEngine;
  contextBuilder: BasicContextBuilder;
  config: EvalConfig;
}

export interface EvalCase {
  id: string;
  name: string;
  category: EvalCategory;
  description: string;
  run: (ctx: EvalContext) => Promise<EvalCaseOutcome>;
}

export interface EvalCaseResult {
  id: string;
  name: string;
  category: EvalCategory;
  description: string;
  passed: boolean;
  expected: string;
  actual: string;
  detail?: string;
  durationMs: number;
}

export interface EvalSuiteResult {
  config: EvalConfig;
  total: number;
  passed: number;
  failed: number;
  passRate: number;
  durationMs: number;
  runAt: string;
  results: EvalCaseResult[];
}

export interface EvalComparison {
  baselineLabel: string;
  candidateLabel: string;
  passRateDelta: number;
  durationDeltaMs: number;
  improved: string[];
  regressed: string[];
  unchangedPassed: number;
  unchangedFailed: number;
}

export const DEFAULT_EVAL_CASES: EvalCase[] = [
  {
    id: "formation-noise-filter",
    name: "Filters greetings and questions",
    category: "formation",
    description:
      "Stores factual preference while skipping greeting and question statements.",
    async run({ cortex }) {
      const res = await cortex.remember({
        content:
          "Hi there! I primarily use TypeScript for backend development. What do you think?",
        scope: { userId: "eval_user" },
      });
      const passed =
        res.memories.length === 1 &&
        res.trace.acceptedCount === 1 &&
        res.trace.skippedCount === 2;
      return {
        passed,
        expected: "1 stored, 2 skipped",
        actual: `${res.trace.acceptedCount} stored, ${res.trace.skippedCount} skipped`,
      };
    },
  },
  {
    id: "lifecycle-duplicate-reinforce",
    name: "Reinforces duplicate memories",
    category: "lifecycle",
    description:
      "Observing the same statement twice reinforces the existing record instead of duplicating it.",
    async run({ cortex, store }) {
      const scope = { userId: "eval_user" };
      const first = await cortex.remember({
        content: "I prefer pnpm for monorepos.",
        scope,
      });
      const second = await cortex.remember({
        content: "i prefer pnpm for monorepos",
        scope,
      });
      const existing = await store.get(first.memories[0]!.id);
      const count = existing?.reinforcementCount ?? 0;
      const passed = second.memories.length === 0 && count === 1;
      return {
        passed,
        expected: "0 new memories, reinforcementCount = 1",
        actual: `${second.memories.length} new memories, reinforcementCount = ${count}`,
      };
    },
  },
  {
    id: "lifecycle-conflict-detection",
    name: "Flags conflicting preferences",
    category: "lifecycle",
    description:
      "Two opposing preferences in the same scope are both marked with conflictsWith links.",
    async run({ cortex, store }) {
      const scope = { userId: "eval_user" };
      const first = await cortex.remember({ content: "I prefer pnpm.", scope });
      const second = await cortex.remember({ content: "I prefer npm.", scope });
      const m1 = await store.get(first.memories[0]!.id);
      const m2 = await store.get(second.memories[0]!.id);
      const passed =
        Boolean(m1?.conflictsWith?.includes(second.memories[0]!.id)) &&
        Boolean(m2?.conflictsWith?.includes(first.memories[0]!.id));
      return {
        passed,
        expected: "Mutual conflictsWith link on both records",
        actual: `m1=[${(m1?.conflictsWith ?? []).join(",")}], m2=[${(m2?.conflictsWith ?? []).join(",")}]`,
      };
    },
  },
  {
    id: "lifecycle-superseded-exclusion",
    name: "Excludes superseded memories from recall",
    category: "lifecycle",
    description:
      "After superseding an outdated preference, recall selects only the replacement.",
    async run({ cortex, lifecycle }) {
      const scope = { userId: "eval_user" };
      const oldMem = await cortex.remember({ content: "I prefer npm.", scope });
      const newMem = await cortex.remember({ content: "I prefer pnpm.", scope });
      await lifecycle.supersede(oldMem.memories[0]!.id, newMem.memories[0]!.id);

      const recalled = await cortex.recall({
        query: "What package manager do I prefer?",
        scope,
        limit: 5,
      });
      const oldTrace = recalled.trace.candidates.find(
        (c) => c.memoryId === oldMem.memories[0]!.id,
      );
      const passed =
        recalled.memories.length === 1 &&
        recalled.memories[0]?.id === newMem.memories[0]!.id &&
        oldTrace?.selected === false &&
        /superseded/i.test(oldTrace?.reason ?? "");
      return {
        passed,
        expected: "Only replacement selected; old excluded as superseded",
        actual: `selected=${recalled.memories.length}, oldReason="${oldTrace?.reason ?? "missing"}"`,
      };
    },
  },
  {
    id: "lifecycle-resolve-keep-both",
    name: "Resolves conflict as keep-both",
    category: "lifecycle",
    description:
      "Context-dependent conflicting memories can be resolved while keeping both active.",
    async run({ cortex, lifecycle, store }) {
      const scope = { userId: "eval_user" };
      const a = await cortex.remember({ content: "I prefer npm.", scope });
      const b = await cortex.remember({ content: "I prefer pnpm.", scope });
      await lifecycle.resolveConflict(
        a.memories[0]!.id,
        b.memories[0]!.id,
        "keep-both",
      );
      const ma = await store.get(a.memories[0]!.id);
      const mb = await store.get(b.memories[0]!.id);
      const passed =
        ma?.status === "active" &&
        mb?.status === "active" &&
        !ma?.conflictsWith?.length &&
        !mb?.conflictsWith?.length;
      return {
        passed,
        expected: "Both active with cleared conflict links",
        actual: `a=${ma?.status}(${ma?.conflictsWith?.length ?? 0}), b=${mb?.status}(${mb?.conflictsWith?.length ?? 0})`,
      };
    },
  },
  {
    id: "consolidation-merges-related",
    name: "Consolidates related memories safely",
    category: "consolidation",
    description:
      "Merges near-duplicate memories into one canonical record while skipping contradictions.",
    async run({ cortex, consolidator, store }) {
      const scope = { userId: "eval_user" };
      const m1 = await cortex.remember({
        content: "I use TypeScript for backend API development.",
        scope,
      });
      await cortex.remember({
        content: "We use TypeScript for backend service development.",
        scope,
      });
      const result = await consolidator.consolidate(scope, {
        similarityThreshold: 0.65,
      });
      const canonical = await store.get(m1.memories[0]!.id);
      const passed =
        result.mergedCount === 1 && (canonical?.mergedFrom?.length ?? 0) === 1;
      return {
        passed,
        expected: "1 memory consolidated into canonical record",
        actual: `mergedCount=${result.mergedCount}, mergedFrom=${canonical?.mergedFrom?.length ?? 0}`,
      };
    },
  },
  {
    id: "temporal-as-of-recall",
    name: "Answers point-in-time temporal queries",
    category: "temporal",
    description:
      "Using asOf retrieves a memory that was valid on that date even after it was superseded later.",
    async run({ store, cortex }) {
      const scope = { userId: "eval_user" };
      const jan = new Date("2026-01-15T00:00:00Z");
      const jun = new Date("2026-06-15T00:00:00Z");
      const feb = new Date("2026-02-01T00:00:00Z");

      await store.create({
        id: "old_fact",
        content: "I prefer npm for monorepos.",
        type: "semantic",
        scope,
        importance: 0.8,
        confidence: 0.9,
        status: "superseded",
        supersededBy: "new_fact",
        validFrom: jan,
        validUntil: jun,
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: jan,
        updatedAt: jun,
      });

      await store.create({
        id: "new_fact",
        content: "I prefer pnpm for monorepos.",
        type: "semantic",
        scope,
        importance: 0.8,
        confidence: 0.9,
        status: "active",
        supersedes: "old_fact",
        validFrom: jun,
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: jun,
        updatedAt: jun,
      });

      const recalled = await cortex.recall({
        query: "package manager monorepos",
        scope,
        asOf: feb,
        limit: 5,
      });

      const passed =
        recalled.memories.length === 1 &&
        recalled.memories[0]?.id === "old_fact";
      return {
        passed,
        expected: "old_fact valid as of 2026-02-01",
        actual: recalled.memories.map((m) => m.id).join(", ") || "none",
      };
    },
  },
  {
    id: "decay-archives-stale",
    name: "Archives stale low-value memories",
    category: "decay",
    description:
      "Decays and archives old low-importance memories while keeping recent ones active.",
    async run({ store, decayEngine }) {
      const scope = { userId: "eval_user" };
      const staleDate = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
      const freshDate = new Date();

      await store.create({
        id: "stale_mem",
        content: "I checked a random blog post once.",
        type: "episodic",
        scope,
        importance: 0.2,
        confidence: 0.7,
        status: "active",
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: staleDate,
        updatedAt: staleDate,
      });

      await store.create({
        id: "fresh_mem",
        content: "I use TypeScript for backend services.",
        type: "semantic",
        scope,
        importance: 0.9,
        confidence: 0.95,
        status: "active",
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: freshDate,
        updatedAt: freshDate,
      });

      await decayEngine.apply(scope, {
        halfLifeDays: 30,
        minAgeDays: 7,
        archiveThreshold: 0.4,
        expireThreshold: 0.1,
      });

      const stale = await store.get("stale_mem");
      const fresh = await store.get("fresh_mem");
      const passed =
        (stale?.status === "archived" || stale?.status === "expired") &&
        fresh?.status === "active";
      return {
        passed,
        expected: "stale archived/expired; fresh active",
        actual: `stale=${stale?.status}, fresh=${fresh?.status}`,
      };
    },
  },
  {
    id: "retrieval-scope-isolation",
    name: "Isolates memories by scope",
    category: "retrieval",
    description:
      "Queries scoped to user_a must never return memories stored under user_b.",
    async run({ cortex }) {
      await cortex.remember({
        content: "I primarily use Rust for embedded firmware.",
        scope: { userId: "user_a" },
      });
      await cortex.remember({
        content: "I primarily use Python for data science.",
        scope: { userId: "user_b" },
      });
      const recalled = await cortex.recall({
        query: "Python data science",
        scope: { userId: "user_a" },
        limit: 5,
      });
      const leaked = recalled.memories.some(
        (m) => m.scope.userId !== "user_a",
      );
      return {
        passed: !leaked,
        expected: "0 memories leaked from user_b",
        actual: leaked
          ? "Cross-scope memory returned"
          : `${recalled.memories.length} user_a-only record(s)`,
      };
    },
  },
  {
    id: "retrieval-hybrid-paraphrase",
    name: "Matches paraphrases semantically",
    category: "retrieval",
    description:
      "Finds 'TypeScript for backend development' when queried with 'server programming stack' (zero exact token overlap).",
    async run({ cortex }) {
      const scope = { userId: "eval_user" };
      const ts = await cortex.remember({
        content: "I use TypeScript for backend development.",
        scope,
      });
      await cortex.remember({
        content: "I enjoy drinking espresso every morning.",
        scope,
      });

      const recalled = await cortex.recall({
        query: "server programming stack",
        scope,
        limit: 1,
      });
      const topTrace = recalled.trace.candidates[0];
      const passed =
        recalled.memories[0]?.id === ts.memories[0]!.id &&
        (topTrace?.semanticScore ?? 0) > 0;
      return {
        passed,
        expected: "TypeScript memory ranked #1 with semanticScore > 0",
        actual: `top=${recalled.memories[0]?.id ?? "none"}, semantic=${(topTrace?.semanticScore ?? 0).toFixed(2)}`,
      };
    },
  },
  {
    id: "ranking-rerank-conflict-penalty",
    name: "Applies conflict penalty during reranking",
    category: "ranking",
    description:
      "When enabled, reranking penalizes unresolved conflicted memories and records the reason in traces.",
    async run({ store, cortex }) {
      const scope = { userId: "eval_user" };
      const now = new Date();
      await store.create({
        id: "clean",
        content: "We prefer Postgres for transactional storage.",
        type: "semantic",
        scope,
        importance: 0.8,
        confidence: 0.9,
        status: "active",
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: now,
        updatedAt: now,
      });
      await store.create({
        id: "conflicted",
        content: "We prefer Postgres for transactional storage.",
        type: "semantic",
        scope,
        importance: 0.8,
        confidence: 0.9,
        status: "active",
        conflictsWith: ["other_id"],
        strength: 1,
        provenance: { source: "eval", createdBy: "eval" },
        createdAt: now,
        updatedAt: now,
      });

      const recalled = await cortex.recall({
        query: "Postgres transactional storage",
        scope,
        limit: 2,
      });
      const confTrace = recalled.trace.candidates.find(
        (c) => c.memoryId === "conflicted",
      );
      const passed =
        recalled.memories[0]?.id === "clean" &&
        (confTrace?.rerankAdjustment ?? 0) < 0;
      return {
        passed,
        expected: "clean ranked #1; conflicted has negative rerankAdjustment",
        actual: `top=${recalled.memories[0]?.id}, conflictedAdj=${(confTrace?.rerankAdjustment ?? 0).toFixed(2)}`,
      };
    },
  },
  {
    id: "context-token-budget",
    name: "Enforces context token budget",
    category: "context",
    description:
      "Injects only memories that fit tokenBudget and logs an explicit budget exclusion reason for overflow.",
    async run({ cortex, contextBuilder }) {
      const scope = { userId: "eval_user" };
      await cortex.remember({
        content: "I primarily use TypeScript for backend development.",
        scope,
      });
      await cortex.remember({
        content:
          "Always run automated unit tests and typechecks before deploying production services.",
        scope,
      });

      const built = await contextBuilder.build({
        query: "TypeScript backend development",
        scope,
        tokenBudget: 16,
        maxMemories: 5,
      });
      const excludedByBudget = built.trace.items.some(
        (item) =>
          item.selected && !item.injected && /budget/i.test(item.reason),
      );
      const passed =
        built.trace.injectedCount === 1 &&
        built.trace.tokensUsed <= 16 &&
        excludedByBudget;
      return {
        passed,
        expected: "1 injected (<=16 tokens), overflow excluded by budget",
        actual: `${built.trace.injectedCount} injected (${built.trace.tokensUsed} tokens), budgetExcluded=${excludedByBudget}`,
      };
    },
  },
  {
    id: "context-dedup-compress",
    name: "Deduplicates and compresses context",
    category: "context",
    description:
      "Suppresses redundant paraphrases and trims filler phrases to save prompt tokens.",
    async run({ cortex, contextBuilder }) {
      const scope = { userId: "eval_user" };
      await cortex.remember({
        content: "Remember that I primarily use TypeScript for backend APIs.",
        scope,
      });
      await cortex.remember({
        content: "I use TypeScript for backend APIs.",
        scope,
      });

      const built = await contextBuilder.build({
        query: "TypeScript backend APIs",
        scope,
        tokenBudget: 100,
        deduplicate: true,
        compress: true,
      });
      const passed =
        (built.trace.deduplicatedCount ?? 0) >= 1 &&
        (built.trace.tokensSaved ?? 0) > 0;
      return {
        passed,
        expected: ">=1 deduplicated and tokensSaved > 0",
        actual: `deduped=${built.trace.deduplicatedCount ?? 0}, tokensSaved=${built.trace.tokensSaved ?? 0}`,
      };
    },
  },
  {
    id: "e2e-answer-grounding",
    name: "Grounds injected context for QA",
    category: "e2e",
    description:
      "End-to-end check: injected context contains active TypeScript/pnpm facts and omits superseded npm fact.",
    async run({ cortex, lifecycle, contextBuilder }) {
      const scope = { userId: "eval_user" };
      const npm = await cortex.remember({ content: "I prefer npm.", scope });
      const pnpm = await cortex.remember({ content: "I prefer pnpm.", scope });
      await lifecycle.supersede(npm.memories[0]!.id, pnpm.memories[0]!.id);
      await cortex.remember({
        content: "I use TypeScript for backend services.",
        scope,
      });

      const built = await contextBuilder.build({
        query: "What language and package manager should we use?",
        scope,
        tokenBudget: 120,
      });
      const lower = built.text.toLowerCase();
      const passed =
        /\btypescript\b/.test(lower) &&
        /\bpnpm\b/.test(lower) &&
        !/\bnpm\b/.test(lower);
      return {
        passed,
        expected: "Contains typescript & pnpm, omits superseded npm",
        actual: built.text || "(empty)",
      };
    },
  },
];

export async function runEvalSuite(
  cases: EvalCase[] = DEFAULT_EVAL_CASES,
  config: EvalConfig = DEFAULT_EVAL_CONFIG,
): Promise<EvalSuiteResult> {
  const suiteStart = performance.now();
  const results: EvalCaseResult[] = [];

  for (const evalCase of cases) {
    let seq = 0;
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const embedder = new LocalHashEmbedder();
    const former = new BasicMemoryFormer();
    const retriever =
      config.strategy === "lexical" && config.enableReranking === false
        ? new BasicRetriever(store)
        : new HybridRetriever({
            store,
            embedder,
            strategy: config.strategy,
            enableReranking: config.enableReranking ?? true,
          });
    const lifecycle = new MemoryLifecycle({ store, traceStore });
    const consolidator = new MemoryConsolidator({
      store,
      embedder,
      traceStore,
    });
    const decayEngine = new MemoryDecayEngine({ store, traceStore });
    const contextBuilder = new BasicContextBuilder({
      store,
      retriever,
      embedder,
      traceStore,
    });
    const cortex = new Cortex({
      store,
      former,
      retriever,
      embedder,
      traceStore,
      idGenerator: () => `mem_${++seq}`,
    });

    const caseStart = performance.now();
    const outcome = await evalCase.run({
      cortex,
      store,
      traceStore,
      lifecycle,
      consolidator,
      decayEngine,
      contextBuilder,
      config,
    });

    results.push({
      id: evalCase.id,
      name: evalCase.name,
      category: evalCase.category,
      description: evalCase.description,
      passed: outcome.passed,
      expected: outcome.expected,
      actual: outcome.actual,
      detail: outcome.detail,
      durationMs: performance.now() - caseStart,
    });
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  return {
    config,
    total,
    passed,
    failed: total - passed,
    passRate: total === 0 ? 1 : passed / total,
    durationMs: performance.now() - suiteStart,
    runAt: new Date().toISOString(),
    results,
  };
}

export function compareEvalSuites(
  baseline: EvalSuiteResult,
  candidate: EvalSuiteResult,
): EvalComparison {
  const baseMap = new Map(baseline.results.map((r) => [r.id, r]));
  const improved: string[] = [];
  const regressed: string[] = [];
  let unchangedPassed = 0;
  let unchangedFailed = 0;

  for (const res of candidate.results) {
    const prev = baseMap.get(res.id);
    if (!prev) continue;
    if (!prev.passed && res.passed) {
      improved.push(res.name);
    } else if (prev.passed && !res.passed) {
      regressed.push(res.name);
    } else if (res.passed) {
      unchangedPassed += 1;
    } else {
      unchangedFailed += 1;
    }
  }

  return {
    baselineLabel: baseline.config.label,
    candidateLabel: candidate.config.label,
    passRateDelta: candidate.passRate - baseline.passRate,
    durationDeltaMs: candidate.durationMs - baseline.durationMs,
    improved,
    regressed,
    unchangedPassed,
    unchangedFailed,
  };
}
