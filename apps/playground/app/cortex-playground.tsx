"use client";

import { useMemo, useState } from "react";
import {
  aggregateTraceStats,
  Cortex,
  redactSensitiveText,
  type FormationTrace,
  type Memory,
  type MemoryScope,
  type MemoryStatus,
  type MemoryType,
  type ModelCallTracePayload,
  type RetrievalStrategy,
  type RetrievalTrace,
  type TraceRecord,
  type TraceRecordKind,
} from "@abhilov/cortex-core";
import {
  BasicContextBuilder,
  BasicMemoryFormer,
  CachedEmbedder,
  checkRegression,
  compareEvalSuites,
  ContextEngine,
  DEFAULT_EVAL_CASES,
  DEFAULT_EXPERIMENT_DATASET,
  DEFAULT_EXPERIMENT_VARIANTS,
  diagnosePipelineFailure,
  HybridRetriever,
  LocalHashEmbedder,
  MemoryConsolidator,
  MemoryDecayEngine,
  MemoryGovernance,
  MemoryLifecycle,
  runEvalSuite,
  runExperiment,
  type ConflictPair,
  type ConsolidationResult,
  type ContextEngineResult,
  type DecayReport,
  type DiagnosisReport,
  type EvalConfig,
  type EvalSuiteResult,
  type ExperimentReport,
} from "@abhilov/cortex-memory";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import styles from "./page.module.css";

type PortalTab =
  | "overview"
  | "lab"
  | "memories"
  | "debugger"
  | "traces"
  | "evals"
  | "config";

const SEED_MESSAGES = [
  "Hi there! I primarily use TypeScript for backend API development. What do you think?",
  "We use TypeScript for backend service development.",
  "I prefer npm.",
  "I prefer pnpm.",
  "i prefer pnpm",
  "Always run automated tests and typechecks before deploying production services.",
  "Yesterday the staging deploy failed because of a missing environment variable.",
  "My name is Maya and I work on the Cortex memory runtime.",
  "Reach me at maya@example.com for architecture reviews.",
];

const EVAL_PRESETS: EvalConfig[] = [
  {
    label: "Hybrid + Rerank",
    strategy: "hybrid",
    enableReranking: true,
    deduplicate: true,
    compress: true,
  },
  {
    label: "Semantic Only",
    strategy: "semantic",
    enableReranking: true,
    deduplicate: true,
    compress: false,
  },
  {
    label: "Lexical Baseline",
    strategy: "lexical",
    enableReranking: false,
    deduplicate: false,
    compress: false,
  },
];

function fmtScore(value: number | undefined): string {
  return (value ?? 0).toFixed(2);
}

function fmtMs(value: number): string {
  return `${value.toFixed(2)}ms`;
}

function fmtTime(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function fmtDate(date: Date | undefined): string {
  if (!date) return "open";
  return date.toISOString().slice(0, 10);
}

function statusBadgeClass(status: MemoryStatus | undefined): string {
  const s = status ?? "active";
  if (s === "active") return `${styles.badge} ${styles.badgeOk}`;
  if (s === "superseded") return `${styles.badge} ${styles.badgeWarn}`;
  return `${styles.badge} ${styles.badgeMuted}`;
}

function ScoreBar({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight: boolean;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <>
      <span className={styles.scoreLabel}>{label}</span>
      <div className={styles.barTrack}>
        <div
          className={`${styles.barFill} ${highlight ? styles.barFillOk : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={styles.scoreValue}>{fmtScore(value)}</span>
    </>
  );
}

export function CortexPlayground() {
  const [runtime] = useState(() => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const embedder = new CachedEmbedder(new LocalHashEmbedder(128));
    const former = new BasicMemoryFormer();
    const retriever = new HybridRetriever({ store, embedder });
    const lifecycle = new MemoryLifecycle({ store, traceStore });
    const consolidator = new MemoryConsolidator({
      store,
      embedder,
      traceStore,
    });
    const decayEngine = new MemoryDecayEngine({ store, traceStore });
    const governance = new MemoryGovernance({ store, traceStore });
    const contextBuilder = new BasicContextBuilder({
      store,
      retriever,
      embedder,
      traceStore,
    });
    const contextEngine = new ContextEngine({ embedder, traceStore });
    const cortex = new Cortex({
      store,
      former,
      retriever,
      embedder,
      traceStore,
      redactor: redactSensitiveText,
    });
    return {
      store,
      traceStore,
      embedder,
      former,
      retriever,
      lifecycle,
      consolidator,
      decayEngine,
      governance,
      contextBuilder,
      contextEngine,
      cortex,
    };
  });

  const [tab, setTab] = useState<PortalTab>("overview");
  const [namespace, setNamespace] = useState("default");
  const [userId, setUserId] = useState("user_1");
  const [agentId, setAgentId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [busy, setBusy] = useState(false);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [conflicts, setConflicts] = useState<ConflictPair[]>([]);
  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [cacheVersion, setCacheVersion] = useState(0);

  // Lab & Multi-source Context state
  const [messageInput, setMessageInput] = useState(
    "I primarily use TypeScript for backend development. Contact me at dev@example.com.",
  );
  const [queryInput, setQueryInput] = useState("server programming stack");
  const [strategy, setStrategy] = useState<RetrievalStrategy>("hybrid");
  const [asOfInput, setAsOfInput] = useState("");
  const [limit, setLimit] = useState(5);
  const [tokenBudget, setTokenBudget] = useState(110);
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a concise TypeScript engineering assistant.",
  );
  const [ragSnippet, setRagSnippet] = useState(
    "Cortex uses an acyclic package graph with @abhilov/cortex-core at the base.",
  );
  const [toolSnippet, setToolSnippet] = useState(
    "CI status: all tests passing (53/53).",
  );
  const [deduplicate, setDeduplicate] = useState(true);
  const [compress, setCompress] = useState(true);
  const [redactEnabled, setRedactEnabled] = useState(true);
  const [defaultTtlHours, setDefaultTtlHours] = useState(0);

  const [lastFormation, setLastFormation] = useState<FormationTrace | null>(
    null,
  );
  const [lastRetrieval, setLastRetrieval] = useState<RetrievalTrace | null>(
    null,
  );
  const [lastContextEngine, setLastContextEngine] =
    useState<ContextEngineResult | null>(null);
  const [exportedJson, setExportedJson] = useState<string | null>(null);

  // Memories explorer filters
  const [memorySearch, setMemorySearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MemoryStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | MemoryType>("all");
  const [sourceFilter, setSourceFilter] = useState("");
  const [conflictsOnly, setConflictsOnly] = useState(false);
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [supersedeTargetId, setSupersedeTargetId] = useState("");

  // Debugger state
  const [diagTerm, setDiagTerm] = useState("TypeScript");
  const [diagModelOutput, setDiagModelOutput] = useState("");
  const [diagReport, setDiagReport] = useState<DiagnosisReport | null>(null);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.65);
  const [consolidationResult, setConsolidationResult] =
    useState<ConsolidationResult | null>(null);
  const [halfLifeDays, setHalfLifeDays] = useState(30);
  const [decayReport, setDecayReport] = useState<DecayReport | null>(null);

  // Traces filter
  const [traceFilter, setTraceFilter] = useState<"all" | TraceRecordKind>(
    "all",
  );
  const [correlationFilter, setCorrelationFilter] = useState("");
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);

  // Evals & Experiments
  const [evalRuns, setEvalRuns] = useState<EvalSuiteResult[]>([]);
  const [experiment, setExperiment] = useState<ExperimentReport | null>(null);

  const scope = useMemo<MemoryScope>(
    () => ({
      ...(namespace.trim() ? { namespace: namespace.trim() } : {}),
      ...(userId.trim() ? { userId: userId.trim() } : {}),
      ...(agentId.trim() ? { agentId: agentId.trim() } : {}),
      ...(sessionId.trim() ? { sessionId: sessionId.trim() } : {}),
    }),
    [namespace, userId, agentId, sessionId],
  );

  const refreshState = async (activeScope: MemoryScope = scope) => {
    const [nextMemories, nextConflicts, nextTraces] = await Promise.all([
      runtime.store.list({
        namespace: activeScope.namespace,
        userId: activeScope.userId,
        agentId: activeScope.agentId,
        sessionId: activeScope.sessionId,
      }),
      runtime.lifecycle.listConflicts(activeScope),
      runtime.traceStore.list({ limit: 300 }),
    ]);
    setMemories(
      [...nextMemories].sort(
        (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
      ),
    );
    setConflicts(nextConflicts);
    setTraces(nextTraces);
    setCacheVersion((v) => v + 1);
  };

  const getConfiguredCortex = () =>
    new Cortex({
      store: runtime.store,
      former: runtime.former,
      retriever: runtime.retriever,
      embedder: runtime.embedder,
      traceStore: runtime.traceStore,
      ...(redactEnabled ? { redactor: redactSensitiveText } : {}),
      ...(defaultTtlHours > 0
        ? { defaultTtlMs: defaultTtlHours * 60 * 60 * 1000 }
        : {}),
    });

  const handleRemember = async () => {
    setBusy(true);
    try {
      const c = getConfiguredCortex();
      const res = await c.remember({
        content: messageInput,
        scope,
        source: "portal",
        correlationId: `req_${Date.now()}`,
      });
      setLastFormation(res.trace);
      await refreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleSeedDemo = async () => {
    setBusy(true);
    try {
      const c = getConfiguredCortex();
      const corrId = `seed_${Date.now()}`;
      let latest: FormationTrace | null = null;
      for (const content of SEED_MESSAGES) {
        const res = await c.remember({
          content,
          scope,
          source: "portal-seed",
          correlationId: corrId,
        });
        latest = res.trace;
      }

      const staleDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
      await runtime.store.create({
        id: `mem_stale_${Date.now()}`,
        content: "I skimmed a short article about old deployment scripts.",
        type: "episodic",
        scope: { ...scope },
        importance: 0.15,
        confidence: 0.65,
        status: "active",
        strength: 1,
        validFrom: staleDate,
        history: [
          {
            event: "created",
            at: staleDate,
            version: 1,
            reason: "Seeded stale record for decay evaluation.",
          },
        ],
        provenance: { source: "portal-seed", createdBy: "seed" },
        createdAt: staleDate,
        updatedAt: staleDate,
      });

      setLastFormation(latest);
      await refreshState();
      await runCorrelatedRecallAndContext(corrId);
    } finally {
      setBusy(false);
    }
  };

  const runCorrelatedRecallAndContext = async (correlationId?: string) => {
    const corr = correlationId ?? `req_${Date.now()}`;
    const asOf = asOfInput ? new Date(asOfInput) : undefined;
    const validAsOf =
      asOf && !Number.isNaN(asOf.getTime()) ? asOf : undefined;

    const rec = await runtime.cortex.recall({
      query: queryInput,
      scope,
      limit: Math.max(0, limit),
      strategy,
      asOf: validAsOf,
    });
    setLastRetrieval(rec.trace);

    const assembled = await runtime.contextEngine.assemble({
      query: queryInput,
      scope,
      correlationId: corr,
      tokenBudget: Math.max(0, tokenBudget),
      deduplicate,
      compress,
      staticItems: [
        {
          id: "sys_1",
          sourceKind: "system",
          label: "System prompt",
          content: systemPrompt,
          priority: 100,
        },
        {
          id: "state_1",
          sourceKind: "agent_state",
          label: "Agent state",
          content: `Active scope user=${scope.userId ?? "any"}, namespace=${scope.namespace ?? "default"}.`,
          priority: 85,
        },
        ...rec.memories.map((m, idx) => ({
          id: m.id,
          sourceKind: "memory" as const,
          label: `Memory (${m.type})`,
          content: m.content,
          priority: 80 - idx,
          score: rec.trace.candidates.find((c) => c.memoryId === m.id)
            ?.finalScore,
        })),
        ...(ragSnippet.trim()
          ? [
              {
                id: "rag_1",
                sourceKind: "rag" as const,
                label: "Docs RAG",
                content: ragSnippet,
                priority: 60,
                score: 0.72,
              },
            ]
          : []),
        ...(toolSnippet.trim()
          ? [
              {
                id: "tool_1",
                sourceKind: "tool_result" as const,
                label: "CI Check Tool",
                content: toolSnippet,
                priority: 55,
              },
            ]
          : []),
      ],
    });
    setLastContextEngine(assembled);
    await refreshState();
    return { corr, assembled };
  };

  const handleSimulateModelPipeline = async () => {
    setBusy(true);
    try {
      const corr = `pipe_${Date.now()}`;
      const { assembled } = await runCorrelatedRecallAndContext(corr);
      const promptTokens = assembled.trace.tokensUsed;
      const completionTokens = 28;
      const payload: ModelCallTracePayload = {
        provider: "simulated-llm",
        model: "example-chat-model",
        promptTokens,
        completionTokens,
        costUsd: ((promptTokens + completionTokens) / 1000) * 0.002,
        latencyMs: 142,
        status: "ok",
      };
      await runtime.traceStore.record({
        id: `tr_mc_${Date.now()}`,
        kind: "model_call",
        timestamp: new Date(),
        durationMs: 142,
        correlationId: corr,
        summary: `Simulated model call (${promptTokens}+${completionTokens} tokens, $${payload.costUsd?.toFixed(5)}).`,
        scope: { ...scope },
        payload,
      });
      setCorrelationFilter(corr);
      setTab("traces");
      await refreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleRunDiagnosis = async () => {
    setBusy(true);
    try {
      const ctxBuilt = await runtime.contextBuilder.build({
        query: queryInput,
        scope,
        tokenBudget: Math.max(0, tokenBudget),
        maxMemories: Math.max(0, limit),
        strategy,
      });
      const report = await diagnosePipelineFailure({
        query: queryInput,
        expectedTerm: diagTerm,
        scope,
        store: runtime.store,
        retriever: runtime.retriever,
        limit: Math.max(0, limit),
        formationTrace: lastFormation ?? undefined,
        retrievalTrace: lastRetrieval ?? undefined,
        contextTrace: ctxBuilt.trace,
        modelOutput: diagModelOutput.trim() ? diagModelOutput : undefined,
      });
      setDiagReport(report);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    const bundle = await runtime.governance.exportMemories(scope);
    setExportedJson(JSON.stringify(bundle, null, 2));
    await refreshState();
  };

  const handlePurgeScope = async () => {
    setBusy(true);
    try {
      await runtime.governance.purgeScope(scope);
      setSelectedMemoryId(null);
      await refreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleRunEvalPreset = async (config: EvalConfig) => {
    setBusy(true);
    try {
      const res = await runEvalSuite(DEFAULT_EVAL_CASES, config);
      setEvalRuns((prev) => [res, ...prev]);
    } finally {
      setBusy(false);
    }
  };

  const handleRunExperiment = async () => {
    setBusy(true);
    try {
      const rep = await runExperiment({
        name: "Lexical vs Semantic vs Hybrid+Rerank+Compress",
        dataset: DEFAULT_EXPERIMENT_DATASET,
        variants: DEFAULT_EXPERIMENT_VARIANTS,
      });
      setExperiment(rep);
    } finally {
      setBusy(false);
    }
  };

  const traceStats = useMemo(() => aggregateTraceStats(traces), [traces]);
  const cacheStats = useMemo(
    () => runtime.embedder.getStats(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runtime.embedder, cacheVersion],
  );

  const filteredMemories = useMemo(() => {
    const q = memorySearch.trim().toLowerCase();
    const src = sourceFilter.trim().toLowerCase();
    return memories.filter((memory) => {
      if (statusFilter !== "all" && (memory.status ?? "active") !== statusFilter)
        return false;
      if (typeFilter !== "all" && memory.type !== typeFilter) return false;
      if (src && !memory.provenance.source.toLowerCase().includes(src))
        return false;
      if (conflictsOnly && !memory.conflictsWith?.length) return false;
      if (q && !`${memory.content} ${memory.id}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [memories, memorySearch, statusFilter, typeFilter, sourceFilter, conflictsOnly]);

  const selectedMemory = useMemo(
    () => memories.find((m) => m.id === selectedMemoryId) ?? null,
    [memories, selectedMemoryId],
  );

  const filteredTraces = useMemo(() => {
    const corr = correlationFilter.trim().toLowerCase();
    return traces.filter((t) => {
      if (traceFilter !== "all" && t.kind !== traceFilter) return false;
      if (corr && !(t.correlationId ?? "").toLowerCase().includes(corr))
        return false;
      return true;
    });
  }, [traces, traceFilter, correlationFilter]);

  const selectedTrace = useMemo(
    () =>
      filteredTraces.find((t) => t.id === selectedTraceId) ??
      filteredTraces[0] ??
      null,
    [filteredTraces, selectedTraceId],
  );

  const evalComparison = useMemo(() => {
    if (evalRuns.length < 2) return null;
    return compareEvalSuites(evalRuns[1]!, evalRuns[0]!);
  }, [evalRuns]);

  const regressionStatus = useMemo(() => {
    if (!experiment || experiment.variants.length < 2) return null;
    const base = experiment.variants[0]!;
    const cand = experiment.variants[experiment.variants.length - 1]!;
    return checkRegression(base.mrr, cand.mrr, "MRR", 0.05);
  }, [experiment]);

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div>
          <div className={styles.brandRow}>
            <h1 className={styles.title}>Cortex Portal</h1>
            <span className={styles.pill}>Memory + Context Platform</span>
          </div>
          <p className={styles.subtitle}>
            Observable, controllable, debuggable memory and context
            infrastructure for AI applications.
          </p>
        </div>

        <div className={styles.controlsRow}>
          <label className={styles.inlineField}>
            <span className={styles.label}>namespace</span>
            <input
              className={`${styles.input} ${styles.inputSmall}`}
              value={namespace}
              onChange={(e) => setNamespace(e.target.value)}
            />
          </label>
          <label className={styles.inlineField}>
            <span className={styles.label}>userId</span>
            <input
              className={`${styles.input} ${styles.inputSmall}`}
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            />
          </label>
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={busy}
            onClick={() => void handleSeedDemo()}
          >
            Seed demo
          </button>
          <button
            type="button"
            className={styles.btnPrimary}
            disabled={busy}
            onClick={() => void handleSimulateModelPipeline()}
          >
            Simulate pipeline
          </button>
        </div>
      </header>

      <div className={styles.tabBar}>
        <nav className={styles.tabs} aria-label="Portal views">
          {(
            [
              ["overview", "Overview"],
              ["lab", "Lab & Context"],
              ["memories", `Memories (${memories.length})`],
              ["debugger", `Debugger (${conflicts.length})`],
              ["traces", `Traces (${traces.length})`],
              ["evals", "Evals & Experiments"],
              ["config", "Config"],
            ] as Array<[PortalTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`${styles.tab} ${tab === id ? styles.tabActive : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* ---------- OVERVIEW ---------- */}
      {tab === "overview" ? (
        <div className={styles.stack}>
          <div className={styles.funnel}>
            <div className={styles.funnelCell}>
              <span className={styles.funnelLabel}>Memories in scope</span>
              <span className={styles.funnelValue}>{memories.length}</span>
            </div>
            <div className={styles.funnelCell}>
              <span className={styles.funnelLabel}>Open conflicts</span>
              <span className={styles.funnelValue}>{conflicts.length}</span>
            </div>
            <div className={styles.funnelCell}>
              <span className={styles.funnelLabel}>Traces recorded</span>
              <span className={styles.funnelValue}>{traceStats.totalCount}</span>
            </div>
            <div className={styles.funnelCell}>
              <span className={styles.funnelLabel}>Errors</span>
              <span className={styles.funnelValue}>{traceStats.errorCount}</span>
            </div>
          </div>

          <div className={styles.grid2}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Observability Stats</h2>
              <div className={styles.summaryStrip}>
                <span>
                  avg latency:{" "}
                  <strong>{fmtMs(traceStats.avgDurationMs)}</strong>
                </span>
                <span>
                  p95 latency:{" "}
                  <strong>{fmtMs(traceStats.p95DurationMs)}</strong>
                </span>
                <span>
                  tokens: <strong>{traceStats.totalTokens}</strong>
                </span>
                <span>
                  cost: <strong>${traceStats.totalCostUsd.toFixed(5)}</strong>
                </span>
                <span>
                  embed cache:{" "}
                  <strong>{Math.round(cacheStats.hitRate * 100)}% hit</strong>
                </span>
              </div>
              <div className={styles.cardList}>
                {Object.entries(traceStats.byKind).length === 0 ? (
                  <div className={styles.empty}>
                    Click &ldquo;Seed demo&rdquo; or &ldquo;Simulate
                    pipeline&rdquo; to populate live metrics and traces.
                  </div>
                ) : (
                  Object.entries(traceStats.byKind).map(([kind, count]) => (
                    <div key={kind} className={styles.summaryStrip}>
                      <span>{kind}</span>
                      <strong>{count}</strong>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>What Cortex Answers</h2>
              <div className={styles.cardList}>
                <div className={styles.reasonBox}>
                  <strong>Memory Debugging:</strong> origin, provenance,
                  reinforcement, conflicts, merges, temporal validity, history
                  timeline.
                </div>
                <div className={styles.reasonBox}>
                  <strong>Retrieval Debugging:</strong> semantic/lexical/recency/importance
                  signals, rerank deltas, rejection reasons, and pre/post ranks.
                </div>
                <div className={styles.reasonBox}>
                  <strong>Context Engine:</strong> exact multi-source prompt
                  composition showing what reached the model vs what dropped.
                </div>
                <div className={styles.reasonBox}>
                  <strong>Failure Diagnosis &amp; Experiments:</strong> pinpoint
                  failing stage and compare strategies on P@K, R@K, MRR, tokens,
                  and cost.
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* ---------- LAB & CONTEXT ENGINE ---------- */}
      {tab === "lab" ? (
        <div className={styles.grid2}>
          <div className={styles.stack}>
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>Memory Formation</h2>
                <span className={styles.panelMeta}>
                  redaction: {redactEnabled ? "on" : "off"}
                </span>
              </div>
              <textarea
                className={styles.textarea}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
              />
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  disabled={busy}
                  onClick={() => void handleRemember()}
                >
                  Remember
                </button>
              </div>
              {lastFormation ? (
                <div className={styles.cardList}>
                  {lastFormation.candidates.map((c, idx) => (
                    <div
                      key={`${c.content}-${idx}`}
                      className={`${styles.card} ${
                        c.decision === "store" ? styles.cardSelected : ""
                      }`}
                    >
                      <div className={styles.cardTop}>
                        <p className={styles.cardContent}>{c.content}</p>
                        <span
                          className={`${styles.badge} ${
                            c.decision === "store"
                              ? styles.badgeOk
                              : styles.badgeWarn
                          }`}
                        >
                          {c.lifecycleEvent ?? c.decision}
                        </span>
                      </div>
                      <div className={styles.reasonBox}>{c.reason}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>Retrieval &amp; Rerank</h2>
                <span className={styles.panelMeta}>
                  {lastRetrieval?.strategy ?? strategy}
                </span>
              </div>
              {lastRetrieval ? (
                <div className={styles.cardList}>
                  {lastRetrieval.candidates.map((c) => (
                    <div
                      key={c.memoryId}
                      className={`${styles.card} ${
                        c.selected ? styles.cardSelected : ""
                      }`}
                    >
                      <div className={styles.cardTop}>
                        <div>
                          <p className={styles.cardContent}>
                            {c.content ?? c.memoryId}
                          </p>
                          <div className={styles.metaRow}>
                            <span>
                              rank #{c.preRerankRank ?? c.rank} → #{c.rank}
                            </span>
                            {c.rerankAdjustment ? (
                              <span>
                                adj {c.rerankAdjustment > 0 ? "+" : ""}
                                {c.rerankAdjustment.toFixed(2)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <span
                          className={`${styles.badge} ${
                            c.selected ? styles.badgeOk : styles.badgeMuted
                          }`}
                        >
                          {c.selected ? "SELECTED" : "REJECTED"}
                        </span>
                      </div>
                      <div className={styles.scoreGrid}>
                        <ScoreBar
                          label="Semantic"
                          value={c.semanticScore ?? 0}
                          highlight={c.selected}
                        />
                        <ScoreBar
                          label="Lexical"
                          value={c.relevanceScore}
                          highlight={c.selected}
                        />
                        <ScoreBar
                          label="Importance"
                          value={c.importanceScore}
                          highlight={c.selected}
                        />
                        <ScoreBar
                          label="Final"
                          value={c.finalScore}
                          highlight={c.selected}
                        />
                      </div>
                      <div className={styles.reasonBox}>{c.reason}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.empty}>
                  Run Assemble Context to inspect hybrid scoring and rerank
                  changes.
                </div>
              )}
            </section>
          </div>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Multi-Source Context Engine</h2>
              <span className={styles.panelMeta}>ContextEngine.assemble()</span>
            </div>

            <div className={styles.controlsRow}>
              <label className={styles.inlineField} style={{ flex: 1 }}>
                <span className={styles.label}>Query</span>
                <input
                  className={styles.input}
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                />
              </label>
              <label className={styles.inlineField}>
                <span className={styles.label}>strategy</span>
                <select
                  className={styles.select}
                  value={strategy}
                  onChange={(e) =>
                    setStrategy(e.target.value as RetrievalStrategy)
                  }
                >
                  <option value="hybrid">hybrid</option>
                  <option value="semantic">semantic</option>
                  <option value="lexical">lexical</option>
                </select>
              </label>
              <label className={styles.inlineField}>
                <span className={styles.label}>tokenBudget</span>
                <input
                  type="number"
                  className={`${styles.input} ${styles.numInput}`}
                  value={tokenBudget}
                  onChange={(e) =>
                    setTokenBudget(Number.parseInt(e.target.value || "0", 10))
                  }
                />
              </label>
            </div>

            <label className={styles.inlineField}>
              <span className={styles.label}>System instructions</span>
              <input
                className={styles.input}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
            </label>
            <label className={styles.inlineField}>
              <span className={styles.label}>RAG / Knowledge chunk</span>
              <input
                className={styles.input}
                value={ragSnippet}
                onChange={(e) => setRagSnippet(e.target.value)}
              />
            </label>
            <label className={styles.inlineField}>
              <span className={styles.label}>Tool result</span>
              <input
                className={styles.input}
                value={toolSnippet}
                onChange={(e) => setToolSnippet(e.target.value)}
              />
            </label>

            <div className={styles.actions}>
              <label className={styles.metaRow}>
                <input
                  type="checkbox"
                  checked={deduplicate}
                  onChange={(e) => setDeduplicate(e.target.checked)}
                />{" "}
                deduplicate
              </label>
              <label className={styles.metaRow}>
                <input
                  type="checkbox"
                  checked={compress}
                  onChange={(e) => setCompress(e.target.checked)}
                />{" "}
                compress
              </label>
              <label className={styles.metaRow}>
                asOf:{" "}
                <input
                  type="date"
                  className={styles.input}
                  value={asOfInput}
                  onChange={(e) => setAsOfInput(e.target.value)}
                />
              </label>
              <label className={styles.metaRow}>
                limit:{" "}
                <input
                  type="number"
                  className={`${styles.input} ${styles.numInput}`}
                  value={limit}
                  onChange={(e) =>
                    setLimit(Number.parseInt(e.target.value || "5", 10))
                  }
                />
              </label>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void runCorrelatedRecallAndContext()}
              >
                Assemble Context
              </button>
            </div>

            {lastContextEngine ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    included:{" "}
                    <strong>
                      {lastContextEngine.trace.includedCount}/
                      {lastContextEngine.trace.totalItems}
                    </strong>
                  </span>
                  <span>
                    tokens:{" "}
                    <strong>
                      {lastContextEngine.trace.tokensUsed}/
                      {lastContextEngine.trace.tokenBudget}
                    </strong>
                  </span>
                  <span>
                    saved: <strong>{lastContextEngine.trace.tokensSaved}</strong>
                  </span>
                  <span>
                    deduped:{" "}
                    <strong>{lastContextEngine.trace.deduplicatedCount}</strong>
                  </span>
                </div>
                <div>
                  <span className={styles.label}>Final model prompt</span>
                  <pre className={styles.promptBlock}>
                    {lastContextEngine.prompt || "(empty context)"}
                  </pre>
                </div>
                <div className={styles.cardList}>
                  {lastContextEngine.trace.items.map((item) => (
                    <div
                      key={item.id}
                      className={`${styles.card} ${
                        item.included ? styles.cardSelected : ""
                      }`}
                    >
                      <div className={styles.cardTop}>
                        <p className={styles.cardContent}>
                          {item.renderedContent}
                        </p>
                        <div className={styles.badges}>
                          <span className={styles.badge}>
                            {item.sourceKind}
                          </span>
                          <span
                            className={`${styles.badge} ${
                              item.included ? styles.badgeOk : styles.badgeMuted
                            }`}
                          >
                            {item.included ? "INCLUDED" : "DROPPED"}
                          </span>
                        </div>
                      </div>
                      <div className={styles.reasonBox}>{item.reason}</div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* ---------- MEMORIES EXPLORER ---------- */}
      {tab === "memories" ? (
        <div className={styles.gridSplit}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Memory Explorer</h2>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => void handleExport()}
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  onClick={() => void handlePurgeScope()}
                >
                  Purge scope
                </button>
              </div>
            </div>
            <div className={styles.filterRow}>
              <input
                className={styles.input}
                placeholder="Search content or id..."
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
              />
              <input
                className={styles.input}
                placeholder="source..."
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
              />
              <select
                className={styles.select}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | MemoryStatus)
                }
              >
                <option value="all">All statuses</option>
                <option value="active">active</option>
                <option value="superseded">superseded</option>
                <option value="archived">archived</option>
                <option value="expired">expired</option>
              </select>
              <select
                className={styles.select}
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "all" | MemoryType)
                }
              >
                <option value="all">All types</option>
                <option value="semantic">semantic</option>
                <option value="episodic">episodic</option>
                <option value="procedural">procedural</option>
                <option value="entity">entity</option>
              </select>
              <label className={styles.metaRow}>
                <input
                  type="checkbox"
                  checked={conflictsOnly}
                  onChange={(e) => setConflictsOnly(e.target.checked)}
                />{" "}
                conflicts
              </label>
            </div>

            {filteredMemories.length === 0 ? (
              <div className={styles.empty}>
                No memories match current filters.
              </div>
            ) : (
              <div className={styles.cardList}>
                {filteredMemories.map((memory) => (
                  <button
                    key={memory.id}
                    type="button"
                    className={`${styles.card} ${styles.cardClickable} ${
                      selectedMemoryId === memory.id
                        ? styles.cardActiveItem
                        : ""
                    }`}
                    onClick={() => {
                      setSelectedMemoryId(memory.id);
                      setEditContent(memory.content);
                      const other = memories.find(
                        (m) =>
                          m.id !== memory.id &&
                          (m.status ?? "active") === "active",
                      );
                      setSupersedeTargetId(other?.id ?? "");
                    }}
                  >
                    <div className={styles.cardTop}>
                      <p className={styles.cardContent}>{memory.content}</p>
                      <div className={styles.badges}>
                        {memory.redacted ? (
                          <span className={styles.badge}>redacted</span>
                        ) : null}
                        {memory.conflictsWith?.length ? (
                          <span className={`${styles.badge} ${styles.badgeWarn}`}>
                            conflict
                          </span>
                        ) : null}
                        <span className={statusBadgeClass(memory.status)}>
                          {memory.status ?? "active"}
                        </span>
                      </div>
                    </div>
                    <div className={styles.metaRow}>
                      <span>{memory.type}</span>
                      <span>v{memory.version ?? 1}</span>
                      <span>{memory.provenance.source}</span>
                      <span>
                        {fmtDate(memory.validFrom ?? memory.createdAt)} →{" "}
                        {fmtDate(memory.validUntil)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {exportedJson ? (
              <pre className={styles.jsonBlock}>{exportedJson}</pre>
            ) : null}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Memory Details &amp; Timeline</h2>
            {selectedMemory ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    id: <strong>{selectedMemory.id}</strong>
                  </span>
                  <span>
                    v<strong>{selectedMemory.version ?? 1}</strong>
                  </span>
                  <span>
                    reinforced:{" "}
                    <strong>{selectedMemory.reinforcementCount ?? 0}x</strong>
                  </span>
                  <span>
                    source: <strong>{selectedMemory.provenance.source}</strong>
                  </span>
                </div>
                <textarea
                  className={styles.textarea}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                />
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => {
                      void runtime.lifecycle
                        .update(selectedMemory.id, editContent, "Portal edit")
                        .then(() => refreshState());
                    }}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => {
                      void runtime.lifecycle
                        .archive(selectedMemory.id, "Portal archive")
                        .then(() => refreshState());
                    }}
                  >
                    Archive
                  </button>
                  {supersedeTargetId ? (
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => {
                        void runtime.lifecycle
                          .supersede(
                            selectedMemory.id,
                            supersedeTargetId,
                            "Portal supersede",
                          )
                          .then(() => refreshState());
                      }}
                    >
                      Supersede
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.btnDanger}
                    onClick={() => {
                      void runtime.cortex
                        .forget(selectedMemory.id)
                        .then(() => {
                          setSelectedMemoryId(null);
                          return refreshState();
                        });
                    }}
                  >
                    Forget
                  </button>
                </div>
                <div className={styles.timeline}>
                  {(selectedMemory.history ?? []).map((entry, idx) => (
                    <div key={idx} className={styles.timelineItem}>
                      <div className={styles.badges}>
                        <span className={styles.badge}>{entry.event}</span>
                        <span className={styles.panelMeta}>
                          v{entry.version} · {fmtTime(entry.at)}
                        </span>
                      </div>
                      <span className={styles.reasonBox}>{entry.reason}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.empty}>
                Select a memory to inspect provenance, lineage, and evolution
                timeline.
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* ---------- DEBUGGER: DIAGNOSIS + CONFLICTS + CONSOLIDATION + DECAY ---------- */}
      {tab === "debugger" ? (
        <div className={styles.stack}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                Failure Diagnosis — &ldquo;Why wasn&apos;t it retrieved?&rdquo;
              </h2>
              <span className={styles.panelMeta}>diagnosePipelineFailure()</span>
            </div>
            <div className={styles.filterRow}>
              <input
                className={styles.input}
                placeholder="Query..."
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
              />
              <input
                className={styles.input}
                placeholder="Expected fact/term..."
                value={diagTerm}
                onChange={(e) => setDiagTerm(e.target.value)}
              />
              <input
                className={styles.input}
                placeholder="Optional model output..."
                value={diagModelOutput}
                onChange={(e) => setDiagModelOutput(e.target.value)}
              />
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void handleRunDiagnosis()}
              >
                Diagnose pipeline
              </button>
            </div>
            {diagReport ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    failed stage: <strong>{diagReport.failedStage}</strong>
                  </span>
                  <span>{diagReport.summary}</span>
                </div>
                <div className={styles.cardList}>
                  {diagReport.checks.map((chk) => (
                    <div key={chk.stage} className={styles.card}>
                      <div className={styles.cardTop}>
                        <strong>{chk.stage}</strong>
                        <span
                          className={`${styles.badge} ${
                            chk.status === "pass"
                              ? styles.badgeOk
                              : chk.status === "fail"
                                ? styles.badgeWarn
                                : styles.badgeMuted
                          }`}
                        >
                          {chk.status}
                        </span>
                      </div>
                      <div className={styles.reasonBox}>{chk.evidence}</div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>
              Active Conflicts ({conflicts.length})
            </h2>
            {conflicts.length === 0 ? (
              <div className={styles.empty}>No unresolved conflicts.</div>
            ) : (
              conflicts.map((pair) => (
                <div
                  key={`${pair.memoryA.id}-${pair.memoryB.id}`}
                  className={styles.card}
                >
                  <div className={styles.grid2}>
                    <div className={styles.reasonBox}>
                      <strong>A:</strong> {pair.memoryA.content}
                    </div>
                    <div className={styles.reasonBox}>
                      <strong>B:</strong> {pair.memoryB.content}
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={() =>
                        void runtime.lifecycle
                          .resolveConflict(
                            pair.memoryA.id,
                            pair.memoryB.id,
                            "supersede",
                          )
                          .then(() => refreshState())
                      }
                    >
                      Keep A / Supersede B
                    </button>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={() =>
                        void runtime.lifecycle
                          .resolveConflict(
                            pair.memoryB.id,
                            pair.memoryA.id,
                            "supersede",
                          )
                          .then(() => refreshState())
                      }
                    >
                      Keep B / Supersede A
                    </button>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() =>
                        void runtime.lifecycle
                          .resolveConflict(
                            pair.memoryA.id,
                            pair.memoryB.id,
                            "keep-both",
                          )
                          .then(() => refreshState())
                      }
                    >
                      Keep both
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          <div className={styles.grid2}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Consolidation</h2>
              <div className={styles.actions}>
                <input
                  type="number"
                  step={0.05}
                  className={`${styles.input} ${styles.numInput}`}
                  value={similarityThreshold}
                  onChange={(e) =>
                    setSimilarityThreshold(
                      Number.parseFloat(e.target.value || "0.65"),
                    )
                  }
                />
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() =>
                    void runtime.consolidator
                      .consolidate(scope, { similarityThreshold, dryRun: true })
                      .then((res) => setConsolidationResult(res))
                  }
                >
                  Preview
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() =>
                    void runtime.consolidator
                      .consolidate(scope, {
                        similarityThreshold,
                        dryRun: false,
                      })
                      .then(async (res) => {
                        setConsolidationResult(res);
                        await refreshState();
                      })
                  }
                >
                  Apply merge
                </button>
              </div>
              {consolidationResult ? (
                <div className={styles.summaryStrip}>
                  <span>
                    clusters: <strong>{consolidationResult.clusters.length}</strong>
                  </span>
                  <span>
                    merged: <strong>{consolidationResult.mergedCount}</strong>
                  </span>
                  <span>
                    skipped conflicts:{" "}
                    <strong>{consolidationResult.skippedConflicts.length}</strong>
                  </span>
                </div>
              ) : null}
            </section>

            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Decay &amp; Forgetting</h2>
              <div className={styles.actions}>
                <input
                  type="number"
                  className={`${styles.input} ${styles.numInput}`}
                  value={halfLifeDays}
                  onChange={(e) =>
                    setHalfLifeDays(Number.parseInt(e.target.value || "30", 10))
                  }
                />
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() =>
                    void runtime.decayEngine
                      .evaluate(scope, { halfLifeDays })
                      .then((r) => setDecayReport(r))
                  }
                >
                  Preview
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() =>
                    void runtime.decayEngine
                      .apply(scope, { halfLifeDays })
                      .then(async (r) => {
                        setDecayReport(r);
                        await refreshState();
                      })
                  }
                >
                  Apply decay
                </button>
              </div>
              {decayReport ? (
                <div className={styles.summaryStrip}>
                  <span>
                    keep: <strong>{decayReport.keptCount}</strong>
                  </span>
                  <span>
                    decay: <strong>{decayReport.decayedCount}</strong>
                  </span>
                  <span>
                    archive: <strong>{decayReport.archivedCount}</strong>
                  </span>
                  <span>
                    expire: <strong>{decayReport.expiredCount}</strong>
                  </span>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      ) : null}

      {/* ---------- TRACES ---------- */}
      {tab === "traces" ? (
        <div className={styles.gridSplit}>
          <section className={styles.panel}>
            <div className={styles.filterRow}>
              <select
                className={styles.select}
                value={traceFilter}
                onChange={(e) =>
                  setTraceFilter(e.target.value as "all" | TraceRecordKind)
                }
              >
                <option value="all">All kinds</option>
                <option value="formation">formation</option>
                <option value="retrieval">retrieval</option>
                <option value="context">context</option>
                <option value="lifecycle">lifecycle</option>
                <option value="consolidation">consolidation</option>
                <option value="decay">decay</option>
                <option value="storage">storage</option>
                <option value="model_call">model_call</option>
              </select>
              <input
                className={styles.input}
                placeholder="Filter by correlationId..."
                value={correlationFilter}
                onChange={(e) => setCorrelationFilter(e.target.value)}
              />
            </div>
            <div className={styles.cardList}>
              {filteredTraces.length === 0 ? (
                <div className={styles.empty}>No matching trace records.</div>
              ) : (
                filteredTraces.map((trace) => (
                  <button
                    key={trace.id}
                    type="button"
                    className={`${styles.card} ${styles.cardClickable} ${
                      selectedTrace?.id === trace.id
                        ? styles.cardActiveItem
                        : ""
                    }`}
                    onClick={() => setSelectedTraceId(trace.id)}
                  >
                    <div className={styles.cardTop}>
                      <div className={styles.badges}>
                        <span className={styles.badge}>{trace.kind}</span>
                        {trace.correlationId ? (
                          <span className={styles.panelMeta}>
                            {trace.correlationId}
                          </span>
                        ) : null}
                      </div>
                      <span className={styles.panelMeta}>
                        {fmtTime(trace.timestamp)} · {fmtMs(trace.durationMs)}
                      </span>
                    </div>
                    <p className={styles.cardContent}>{trace.summary}</p>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Trace Payload</h2>
            {selectedTrace ? (
              <pre className={styles.jsonBlock}>
                {JSON.stringify(selectedTrace, null, 2)}
              </pre>
            ) : (
              <div className={styles.empty}>Select a trace record.</div>
            )}
          </section>
        </div>
      ) : null}

      {/* ---------- EVALS & EXPERIMENTS ---------- */}
      {tab === "evals" ? (
        <div className={styles.stack}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                A/B Experiment (Precision@K, Recall@K, MRR, Tokens, Cost)
              </h2>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void handleRunExperiment()}
              >
                Run Experiment
              </button>
            </div>
            {experiment ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    winner: <strong>{experiment.winnerId}</strong>
                  </span>
                  <span>
                    samples: <strong>{experiment.sampleCount}</strong>
                  </span>
                  {regressionStatus ? (
                    <span>
                      regression gate:{" "}
                      <strong>
                        {regressionStatus.passed ? "PASS" : "FAIL"}
                      </strong>{" "}
                      ({regressionStatus.delta >= 0 ? "+" : ""}
                      {regressionStatus.delta.toFixed(2)} MRR)
                    </span>
                  ) : null}
                </div>
                <div className={styles.cardList}>
                  {experiment.variants.map((v) => (
                    <div
                      key={v.variant.id}
                      className={`${styles.card} ${
                        v.variant.id === experiment.winnerId
                          ? styles.cardSelected
                          : ""
                      }`}
                    >
                      <div className={styles.cardTop}>
                        <strong>{v.variant.label}</strong>
                        <span
                          className={`${styles.badge} ${
                            v.variant.id === experiment.winnerId
                              ? styles.badgeOk
                              : styles.badgeMuted
                          }`}
                        >
                          {v.variant.id === experiment.winnerId
                            ? "WINNER"
                            : v.variant.strategy}
                        </span>
                      </div>
                      <div className={styles.summaryStrip}>
                        <span>
                          P@K: <strong>{v.precisionAtK.toFixed(2)}</strong>
                        </span>
                        <span>
                          R@K: <strong>{v.recallAtK.toFixed(2)}</strong>
                        </span>
                        <span>
                          MRR: <strong>{v.mrr.toFixed(2)}</strong>
                        </span>
                        <span>
                          ctxRecall:{" "}
                          <strong>{v.contextRecall.toFixed(2)}</strong>
                        </span>
                        <span>
                          tokens: <strong>{v.totalTokensUsed}</strong> (saved{" "}
                          {v.totalTokensSaved})
                        </span>
                        <span>
                          cost: <strong>${v.estimatedCostUsd.toFixed(5)}</strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.empty}>
                Click &ldquo;Run Experiment&rdquo; to benchmark Lexical vs
                Semantic vs Hybrid+Rerank+Compress.
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                Regression Eval Suite ({DEFAULT_EVAL_CASES.length} checks)
              </h2>
              <div className={styles.actions}>
                {EVAL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={
                      preset.strategy === "hybrid"
                        ? styles.btnPrimary
                        : styles.btnSecondary
                    }
                    disabled={busy}
                    onClick={() => void handleRunEvalPreset(preset)}
                  >
                    Run {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {evalComparison ? (
              <div className={styles.summaryStrip}>
                <span>
                  {evalComparison.baselineLabel} →{" "}
                  {evalComparison.candidateLabel}
                </span>
                <span>
                  delta:{" "}
                  <strong>
                    {evalComparison.passRateDelta >= 0 ? "+" : ""}
                    {Math.round(evalComparison.passRateDelta * 100)}%
                  </strong>
                </span>
                <span>
                  improved: <strong>{evalComparison.improved.length}</strong>
                </span>
                <span>
                  regressed: <strong>{evalComparison.regressed.length}</strong>
                </span>
              </div>
            ) : null}
            {evalRuns[0] ? (
              <div className={styles.summaryStrip}>
                <span>
                  latest: <strong>{evalRuns[0].config.label}</strong>
                </span>
                <span>
                  passed:{" "}
                  <strong>
                    {evalRuns[0].passed}/{evalRuns[0].total}
                  </strong>
                </span>
                <span>
                  pass rate:{" "}
                  <strong>{Math.round(evalRuns[0].passRate * 100)}%</strong>
                </span>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* ---------- CONFIG ---------- */}
      {tab === "config" ? (
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Runtime Configuration &amp; Privacy</h2>
          <div className={styles.controlsRow}>
            <label className={styles.metaRow}>
              <input
                type="checkbox"
                checked={redactEnabled}
                onChange={(e) => setRedactEnabled(e.target.checked)}
              />{" "}
              PII redaction hook (emails, API keys, phones)
            </label>
            <label className={styles.inlineField}>
              <span className={styles.label}>defaultTtlHours (0 = none)</span>
              <input
                type="number"
                min={0}
                className={`${styles.input} ${styles.numInput}`}
                value={defaultTtlHours}
                onChange={(e) =>
                  setDefaultTtlHours(Number.parseInt(e.target.value || "0", 10))
                }
              />
            </label>
            <label className={styles.inlineField}>
              <span className={styles.label}>agentId</span>
              <input
                className={`${styles.input} ${styles.inputSmall}`}
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
              />
            </label>
            <label className={styles.inlineField}>
              <span className={styles.label}>sessionId</span>
              <input
                className={`${styles.input} ${styles.inputSmall}`}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                runtime.embedder.clear();
                setCacheVersion((v) => v + 1);
              }}
            >
              Clear embedder cache
            </button>
          </div>
          <pre className={styles.jsonBlock}>
            {JSON.stringify(
              {
                scope,
                strategy,
                tokenBudget,
                deduplicate,
                compress,
                redactEnabled,
                defaultTtlHours,
                embedderCache: cacheStats,
              },
              null,
              2,
            )}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
