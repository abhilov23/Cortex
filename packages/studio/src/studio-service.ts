import {
  aggregateTraceStats,
  Cortex,
  normalizeQueryText,
  redactSensitiveText,
  type FormationTrace,
  type Memory,
  type MemoryScope,
  type MemoryStatus,
  type MemoryStore,
  type MemoryType,
  type ModelCallTracePayload,
  type RetrievalStrategy,
  type RetrievalTrace,
  type TraceConfigurationSnapshot,
  type TraceFilter,
  type TraceRecord,
  type TraceStore,
} from "@abhilov/cortex-core";
import { JsonFileMemoryStore } from "@abhilov/cortex-mcp";
import {
  BasicContextBuilder,
  BasicMemoryFormer,
  benchmarkPipelines,
  BM25Search,
  buildReplaySpec,
  CachedEmbedder,
  checkRegression,
  compareStrategies,
  ContextEngine,
  CosineDeduplicator,
  CosineRanking,
  DEFAULT_EVAL_CASES,
  DEFAULT_EXPERIMENT_DATASET,
  DEFAULT_EXPERIMENT_VARIANTS,
  DEFAULT_STRATEGY_PRESETS,
  diagnosePipelineFailure,
  DiversityAwareSelector,
  ExactHashDeduplicator,
  HybridRetriever,
  HybridSearch,
  ImportanceDecayForgetter,
  LocalHashEmbedder,
  LRUForgetter,
  MemoryConsolidator,
  MemoryDecayEngine,
  MemoryGovernance,
  MemoryLifecycle,
  MMRRetriever,
  optimizePipeline,
  ReciprocalRankFusion,
  RelevanceFirstSelector,
  replayRetrieval,
  runEvalSuite,
  runExperiment,
  SemanticConsolidator,
  SemanticDeduplicator,
  SimilarityConsolidator,
  TemporalDecayForgetter,
  ThresholdRetriever,
  TimeWindowConsolidator,
  TokenBudgetGreedySelector,
  TopKRetriever,
  TTLForgetter,
  VectorSearch,
  WeightedFusionRanker,
  type ConflictResolutionMode,
  type ContextEngineItem,
  type DecayPolicy,
  type EvalConfig,
  type ExperimentSample,
  type StrategyComparisonSample,
} from "@abhilov/cortex-memory";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { JsonFileTraceStore } from "./json-file-trace-store";

export interface StudioServiceOptions {
  dataPath?: string;
  tracePath?: string;
  store?: MemoryStore;
  traceStore?: TraceStore;
  redact?: boolean;
}

export interface RequestPipelineTrace {
  correlationId: string;
  startedAt: string;
  totalDurationMs: number;
  hasError: boolean;
  scope?: MemoryScope;
  stages: Array<{
    id: string;
    stage: string;
    kind: TraceRecord["kind"];
    timestamp: string;
    durationMs: number;
    summary: string;
    parentTraceId?: string;
    replayOf?: string;
    replayMode?: "current_state";
    configurationSnapshot?: TraceConfigurationSnapshot;
    error?: string;
    payload: unknown;
  }>;
}

const STAGE_ORDER: Record<TraceRecord["kind"], string> = {
  formation: "Formation",
  storage: "Storage",
  lifecycle: "Lifecycle",
  consolidation: "Lifecycle",
  decay: "Lifecycle",
  retrieval: "Retrieval & Ranking",
  context: "Context",
  model_call: "Model",
};

const STAGE_RANK: Record<string, number> = {
  Formation: 1,
  Storage: 2,
  Lifecycle: 3,
  "Retrieval & Ranking": 4,
  Context: 5,
  Model: 6,
};

export class StudioService {
  readonly runHistory: Array<{
    id: string;
    kind: "eval" | "experiment";
    label: string;
    at: string;
    summary: unknown;
  }> = [];
  readonly dataPath: string;
  readonly tracePath: string;
  readonly store: MemoryStore;
  readonly traceStore: TraceStore;
  readonly embedder: CachedEmbedder;
  readonly retriever: HybridRetriever;
  readonly lifecycle: MemoryLifecycle;
  readonly consolidator: MemoryConsolidator;
  readonly decayEngine: MemoryDecayEngine;
  readonly governance: MemoryGovernance;
  readonly contextBuilder: BasicContextBuilder;
  readonly contextEngine: ContextEngine;
  readonly cortex: Cortex;

  constructor(options: StudioServiceOptions = {}) {
    this.dataPath = options.dataPath ?? "(in-memory)";
    this.tracePath = options.tracePath ?? "(in-memory)";
    this.store =
      options.store ??
      (options.dataPath
        ? new JsonFileMemoryStore(options.dataPath)
        : new InMemoryStore());
    this.traceStore =
      options.traceStore ??
      (options.tracePath
        ? new JsonFileTraceStore(options.tracePath)
        : new InMemoryTraceStore());
    this.embedder = new CachedEmbedder(new LocalHashEmbedder(128));
    this.retriever = new HybridRetriever({
      store: this.store,
      embedder: this.embedder,
    });
    this.lifecycle = new MemoryLifecycle({
      store: this.store,
      traceStore: this.traceStore,
    });
    this.consolidator = new MemoryConsolidator({
      store: this.store,
      embedder: this.embedder,
      traceStore: this.traceStore,
    });
    this.decayEngine = new MemoryDecayEngine({
      store: this.store,
      traceStore: this.traceStore,
    });
    this.governance = new MemoryGovernance({
      store: this.store,
      traceStore: this.traceStore,
    });
    this.contextBuilder = new BasicContextBuilder({
      store: this.store,
      retriever: this.retriever,
      embedder: this.embedder,
    });
    this.contextEngine = new ContextEngine({
      embedder: this.embedder,
      traceStore: this.traceStore,
    });
    this.cortex = new Cortex({
      store: this.store,
      former: new BasicMemoryFormer(),
      retriever: this.retriever,
      embedder: this.embedder,
      traceStore: this.traceStore,
      ...(options.redact !== false ? { redactor: redactSensitiveText } : {}),
    });
  }

  async getOverview(scope: MemoryScope = {}) {
    const memories = await this.store.list({
      organizationId: scope.organizationId,
      applicationId: scope.applicationId,
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });
    const traces = await this.traceStore.list({
      organizationId: scope.organizationId,
      applicationId: scope.applicationId,
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      limit: 500,
    });
    const conflicts = await this.lifecycle.listConflicts(scope);
    const stats = aggregateTraceStats(traces);

    const byStatus: Record<string, number> = {
      candidate: 0,
      active: 0,
      reinforced: 0,
      consolidated: 0,
      decayed: 0,
      superseded: 0,
      archived: 0,
      expired: 0,
    };
    const byType: Record<string, number> = {};
    for (const mem of memories) {
      const status = mem.status ?? "active";
      byStatus[status] = (byStatus[status] ?? 0) + 1;
      byType[mem.type] = (byType[mem.type] ?? 0) + 1;
    }

    return {
      mode: "local-first",
      dataPath: this.dataPath,
      tracePath: this.tracePath,
      totalMemories: memories.length,
      byStatus,
      byType,
      openConflicts: conflicts.length,
      traceStats: stats,
      embedderCache: this.embedder.getStats(),
      recentRequests: (await this.listRequestPipelines(5)).slice(0, 5),
    };
  }

  async listMemories(params: {
    organizationId?: string;
    applicationId?: string;
    namespace?: string;
    userId?: string;
    agentId?: string;
    sessionId?: string;
    type?: MemoryType;
    status?: MemoryStatus;
    source?: string;
    q?: string;
    conflictsOnly?: boolean;
  }): Promise<{ count: number; memories: Memory[] }> {
    const raw = await this.store.list({
      organizationId: params.organizationId || undefined,
      applicationId: params.applicationId || undefined,
      namespace: params.namespace || undefined,
      userId: params.userId || undefined,
      agentId: params.agentId || undefined,
      sessionId: params.sessionId || undefined,
      type: params.type || undefined,
      status: params.status || undefined,
      source: params.source || undefined,
    });

    const query = (params.q ?? "").trim().toLowerCase();
    const filtered = raw
      .filter((m) => {
        if (params.conflictsOnly && !(m.conflictsWith?.length ?? 0)) {
          return false;
        }
        if (query) {
          const hay = `${m.id} ${m.content} ${m.provenance.source} ${JSON.stringify(m.metadata ?? {})}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    return { count: filtered.length, memories: filtered };
  }

  async getMemoryDetail(id: string) {
    const memory = await this.store.get(id);
    if (!memory) return null;

    const allTraces = await this.traceStore.list({ limit: 300 });
    const relatedTraces = allTraces.filter((tr) =>
      JSON.stringify(tr.payload).includes(id),
    );
    return { memory, relatedTraces };
  }

  async remember(params: {
    content: string;
    scope: MemoryScope;
    source?: string;
    correlationId?: string;
    idempotencyKey?: string;
    ttlMs?: number;
  }) {
    return this.cortex.remember({
      content: params.content,
      scope: params.scope,
      source: params.source ?? "studio",
      correlationId: params.correlationId ?? `req_${Date.now()}`,
      idempotencyKey: params.idempotencyKey,
      ttlMs: params.ttlMs,
    });
  }

  async updateMemory(id: string, content: string, reason?: string) {
    return this.lifecycle.update(id, content, reason ?? "Edited in Cortex Studio.");
  }

  async archiveMemory(id: string, reason?: string) {
    return this.lifecycle.archive(id, reason ?? "Archived in Cortex Studio.");
  }

  async supersedeMemory(oldId: string, newId: string, reason?: string) {
    return this.lifecycle.supersede(
      oldId,
      newId,
      reason ?? "Superseded in Cortex Studio.",
    );
  }

  async resolveConflict(
    keepId: string,
    otherId: string,
    mode: ConflictResolutionMode,
    reason?: string,
  ) {
    return this.lifecycle.resolveConflict(keepId, otherId, mode, reason);
  }

  async forgetMemory(id: string) {
    return { memoryId: id, deleted: await this.cortex.forget(id) };
  }

  async consolidate(
    scope: MemoryScope,
    options: { similarityThreshold?: number; dryRun?: boolean },
  ) {
    return this.consolidator.consolidate(scope, options);
  }

  async decay(
    scope: MemoryScope,
    policy: DecayPolicy,
    dryRun: boolean,
  ) {
    return dryRun
      ? this.decayEngine.evaluate(scope, policy)
      : this.decayEngine.apply(scope, policy);
  }

  async recall(params: {
    query: string;
    scope: MemoryScope;
    limit?: number;
    strategy?: RetrievalStrategy;
    asOf?: string;
    correlationId?: string;
  }) {
    const asOfDate = params.asOf ? new Date(params.asOf) : undefined;
    const validAsOf =
      asOfDate && !Number.isNaN(asOfDate.getTime()) ? asOfDate : undefined;

    const result = params.correlationId
      ? await this.retriever.retrieve({
          query: params.query,
          scope: params.scope,
          limit: params.limit ?? 5,
          strategy: params.strategy ?? "hybrid",
          ...(validAsOf ? { asOf: validAsOf } : {}),
        })
      : await this.cortex.recall({
          query: params.query,
          scope: params.scope,
          limit: params.limit ?? 5,
          strategy: params.strategy ?? "hybrid",
          ...(validAsOf ? { asOf: validAsOf } : {}),
        });

    // Record a single correlated retrieval trace with explicit 7-stage pipeline when correlationId is provided
    if (params.correlationId) {
      const processedQuery = normalizeQueryText(params.query);
      result.trace.originalQuery = params.query;
      result.trace.processedQuery = processedQuery;
      result.trace.errors = result.trace.errors ?? [];
      result.trace.stages = result.trace.stages ?? [
        { name: "Query", durationMs: 0, inputCount: 1, outputCount: 1, summary: `Original query: "${params.query}"` },
        { name: "Query Processing", durationMs: 0, inputCount: 1, outputCount: 1, summary: `Normalized to "${processedQuery}".` },
        { name: "Candidate Generation", durationMs: 0, inputCount: result.trace.candidateCount, outputCount: result.trace.candidateCount, summary: `${result.trace.candidateCount} scoped candidate(s).` },
        { name: "Retrieval", durationMs: result.trace.durationMs, inputCount: result.trace.candidateCount, outputCount: result.trace.candidates.length, summary: `Scored via ${result.trace.strategy ?? "hybrid"}.` },
        { name: "Ranking", durationMs: 0, inputCount: result.trace.candidates.length, outputCount: result.trace.candidates.length, summary: result.trace.reranked ? "Reranked candidates." : "Sorted by finalScore." },
        { name: "Filtering", durationMs: 0, inputCount: result.trace.candidates.length, outputCount: result.trace.selectedCount, summary: `Selected ${result.trace.selectedCount}, rejected ${Math.max(0, result.trace.candidates.length - result.trace.selectedCount)}.` },
        { name: "Context Assembly", durationMs: 0, inputCount: result.trace.selectedCount, outputCount: result.trace.selectedCount, summary: "Ready for ContextEngine." },
      ];
      await this.traceStore.record({
        id: `tr_ret_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind: "retrieval",
        timestamp: new Date(),
        durationMs: result.trace.durationMs,
        correlationId: params.correlationId,
        summary: `Recalled ${result.trace.selectedCount}/${result.trace.candidateCount} (${result.trace.strategy ?? "hybrid"}) for "${params.query}".`,
        scope: { ...params.scope },
        payload: result.trace,
      });
    }

    return result;
  }

  async buildContext(params: {
    query: string;
    scope: MemoryScope;
    tokenBudget: number;
    maxMemories?: number;
    strategy?: RetrievalStrategy;
    deduplicate?: boolean;
    compress?: boolean;
    systemPrompt?: string;
    ragSnippet?: string;
    toolSnippet?: string;
    correlationId?: string;
  }) {
    const correlationId = params.correlationId ?? `ctx_${Date.now()}`;
    const recalled = await this.retriever.retrieve({
      query: params.query,
      scope: params.scope,
      limit: params.maxMemories ?? 5,
      strategy: params.strategy ?? "hybrid",
    });

    const items: ContextEngineItem[] = [];
    if (params.systemPrompt?.trim()) {
      items.push({
        id: "sys_prompt",
        sourceKind: "system",
        label: "System Instructions",
        content: params.systemPrompt.trim(),
        priority: 100,
      });
    }

    for (const candidate of recalled.trace.candidates) {
      if (!candidate.selected) continue;
      items.push({
        id: candidate.memoryId,
        sourceKind: "memory",
        label: `Memory (${candidate.memoryType ?? "semantic"})`,
        content: candidate.content ?? candidate.memoryId,
        priority: 80,
        score: candidate.finalScore,
      });
    }

    if (params.ragSnippet?.trim()) {
      items.push({
        id: "rag_chunk",
        sourceKind: "rag",
        label: "Knowledge / RAG",
        content: params.ragSnippet.trim(),
        priority: 65,
        score: 0.72,
      });
    }

    if (params.toolSnippet?.trim()) {
      items.push({
        id: "tool_out",
        sourceKind: "tool_result",
        label: "Tool Result",
        content: params.toolSnippet.trim(),
        priority: 55,
      });
    }

    const assembled = await this.contextEngine.assemble({
      query: params.query,
      scope: params.scope,
      correlationId,
      tokenBudget: params.tokenBudget,
      deduplicate: params.deduplicate ?? true,
      compress: params.compress ?? true,
      staticItems: items,
    });

    // Also compute classic 4-stage memory funnel for easy visualization
    const funnel = await this.contextBuilder.build({
      query: params.query,
      scope: params.scope,
      tokenBudget: params.tokenBudget,
      maxMemories: params.maxMemories ?? 5,
      strategy: params.strategy ?? "hybrid",
      deduplicate: params.deduplicate ?? true,
      compress: params.compress ?? true,
    });

    return {
      assembled,
      retrieval: recalled.trace,
      funnel: funnel.trace,
    };
  }

  async listTraces(filter: TraceFilter = {}) {
    return this.traceStore.list(filter);
  }

  async clearTraces() {
    await this.traceStore.clear();
    return { cleared: true };
  }

  async listRequestPipelines(limit = 30): Promise<RequestPipelineTrace[]> {
    const traces = await this.traceStore.list({ limit: 500 });
    const grouped = new Map<string, TraceRecord[]>();

    for (const tr of traces) {
      const key = tr.correlationId ?? tr.id;
      const list = grouped.get(key) ?? [];
      list.push(tr);
      grouped.set(key, list);
    }

    const pipelines: RequestPipelineTrace[] = [];
    for (const [correlationId, records] of grouped.entries()) {
      const sorted = [...records].sort((a, b) => {
        const ra = STAGE_RANK[STAGE_ORDER[a.kind]] ?? 9;
        const rb = STAGE_RANK[STAGE_ORDER[b.kind]] ?? 9;
        if (ra !== rb) return ra - rb;
        return a.timestamp.getTime() - b.timestamp.getTime();
      });

      const earliest = sorted.reduce(
        (min, r) => (r.timestamp.getTime() < min.getTime() ? r.timestamp : min),
        sorted[0]!.timestamp,
      );

      pipelines.push({
        correlationId,
        startedAt: earliest.toISOString(),
        totalDurationMs: sorted.reduce((sum, r) => sum + r.durationMs, 0),
        hasError: sorted.some((r) => Boolean(r.error)),
        scope: sorted[0]?.scope,
        stages: sorted.map((r) => ({
          id: r.id,
          stage: STAGE_ORDER[r.kind],
          kind: r.kind,
          timestamp: r.timestamp.toISOString(),
          durationMs: r.durationMs,
          summary: r.summary,
          ...(r.parentTraceId ? { parentTraceId: r.parentTraceId } : {}),
          ...(r.replayOf ? { replayOf: r.replayOf } : {}),
          ...(r.replayMode ? { replayMode: r.replayMode } : {}),
          ...(r.configurationSnapshot
            ? { configurationSnapshot: r.configurationSnapshot }
            : {}),
          ...(r.error ? { error: r.error } : {}),
          payload: r.payload,
        })),
      });
    }

    pipelines.sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );
    return pipelines.slice(0, limit);
  }

  async diagnose(params: {
    query: string;
    expectedTerm: string;
    scope: MemoryScope;
    limit?: number;
    tokenBudget?: number;
    modelOutput?: string;
  }) {
    const traces = await this.traceStore.list({ limit: 100 });
    const latestFormation = traces.find((t) => t.kind === "formation")
      ?.payload as FormationTrace | undefined;
    const latestRetrieval = (
      await this.retriever.retrieve({
        query: params.query,
        scope: params.scope,
        limit: params.limit ?? 5,
      })
    ).trace as RetrievalTrace;
    const ctx = await this.contextBuilder.build({
      query: params.query,
      scope: params.scope,
      tokenBudget: params.tokenBudget ?? 80,
      maxMemories: params.limit ?? 5,
    });

    return diagnosePipelineFailure({
      query: params.query,
      expectedTerm: params.expectedTerm,
      scope: params.scope,
      store: this.store,
      retriever: this.retriever,
      limit: params.limit ?? 5,
      formationTrace: latestFormation,
      retrievalTrace: latestRetrieval,
      contextTrace: ctx.trace,
      modelOutput: params.modelOutput,
    });
  }

  async runEval(config: EvalConfig) {
    const result = await runEvalSuite(DEFAULT_EVAL_CASES, config);
    this.runHistory.unshift({
      id: `run_eval_${Date.now()}`,
      kind: "eval",
      label: config.label,
      at: result.runAt,
      summary: {
        passRate: result.passRate,
        passed: result.passed,
        total: result.total,
        durationMs: result.durationMs,
        strategy: config.strategy,
      },
    });
    if (this.runHistory.length > 50) this.runHistory.length = 50;
    return result;
  }

  async runExperimentSuite() {
    const report = await runExperiment({
      name: "Lexical vs Semantic vs Hybrid+Rerank+Compress",
      dataset: DEFAULT_EXPERIMENT_DATASET,
      variants: DEFAULT_EXPERIMENT_VARIANTS,
    });
    const base = report.variants[0];
    const cand = report.variants[report.variants.length - 1];
    const regression =
      base && cand ? checkRegression(base.mrr, cand.mrr, "MRR", 0.05) : null;
    this.runHistory.unshift({
      id: `run_exp_${Date.now()}`,
      kind: "experiment",
      label: report.name,
      at: new Date().toISOString(),
      summary: {
        variants: report.variants.length,
        winner: cand?.variant.label,
        regressionPassed: regression?.passed ?? true,
      },
    });
    if (this.runHistory.length > 50) this.runHistory.length = 50;
    return { report, regression };
  }

  listRuns() {
    return [...this.runHistory];
  }

  async seedDemo(scope: MemoryScope = { namespace: "demo", userId: "user_1" }) {
    const corrId = `demo_${Date.now()}`;
    const samples = [
      "Hi there! I primarily use TypeScript for backend API development. What do you think?",
      "We use TypeScript for backend service development.",
      "I prefer npm.",
      "I prefer pnpm.",
      "i prefer pnpm",
      "Always run automated tests and typechecks before deploying production services.",
      "Yesterday the staging deploy failed because of a missing environment variable.",
      "My name is Maya and I work on the Cortex memory runtime.",
      "Contact me at maya@example.com for reviews.",
    ];

    for (const content of samples) {
      await this.remember({
        content,
        scope,
        source: "studio-seed",
        correlationId: corrId,
      });
    }

    const recalled = await this.recall({
      query: "server programming stack",
      scope,
      limit: 4,
      strategy: "hybrid",
      correlationId: corrId,
    });

    const ctx = await this.buildContext({
      query: "server programming stack",
      scope,
      tokenBudget: 96,
      maxMemories: 4,
      systemPrompt: "You are a concise TypeScript engineering assistant.",
      ragSnippet: "Cortex stores memories locally with zero cloud dependency.",
      correlationId: corrId,
    });

    const modelPayload: ModelCallTracePayload = {
      provider: "local-demo",
      model: "demo-chat-model",
      promptTokens: ctx.assembled.trace.tokensUsed,
      completionTokens: 24,
      costUsd: ((ctx.assembled.trace.tokensUsed + 24) / 1000) * 0.002,
      latencyMs: 94,
      status: "ok",
    };

    await this.traceStore.record({
      id: `tr_mc_${Date.now()}`,
      kind: "model_call",
      timestamp: new Date(),
      durationMs: 94,
      correlationId: corrId,
      summary: `Model response (${modelPayload.promptTokens}+24 tok, $${modelPayload.costUsd?.toFixed(5)}).`,
      scope: { ...scope },
      payload: modelPayload,
    });

    return {
      seeded: samples.length,
      correlationId: corrId,
      recalledCount: recalled.memories.length,
    };
  }

  async exportAll(scope: MemoryScope = {}) {
    return this.governance.exportMemories(scope);
  }

  async importMemories(rawMemories: Array<Partial<Memory> & { content?: string }>) {
    let imported = 0;
    let skipped = 0;
    for (const raw of rawMemories) {
      if (!raw || typeof raw.content !== "string" || !raw.content.trim()) {
        skipped += 1;
        continue;
      }
      const now = new Date();
      const id =
        typeof raw.id === "string" && raw.id.trim()
          ? raw.id.trim()
          : `mem_imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const existing = await this.store.get(id);
      if (existing) {
        skipped += 1;
        continue;
      }
      const memory: Memory = {
        id,
        content: raw.content.trim(),
        type: raw.type ?? "semantic",
        scope: raw.scope ?? {},
        importance: typeof raw.importance === "number" ? raw.importance : 0.65,
        confidence: typeof raw.confidence === "number" ? raw.confidence : 0.85,
        metadata: raw.metadata ?? {},
        status: raw.status ?? "active",
        version: typeof raw.version === "number" ? raw.version : 1,
        reinforcementCount:
          typeof raw.reinforcementCount === "number" ? raw.reinforcementCount : 0,
        createdAt: raw.createdAt ? new Date(raw.createdAt) : now,
        updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : now,
        validFrom: raw.validFrom ? new Date(raw.validFrom) : now,
        ...(raw.validUntil ? { validUntil: new Date(raw.validUntil) } : {}),
        ...(raw.expiresAt ? { expiresAt: new Date(raw.expiresAt) } : {}),
        ...(raw.provenance
          ? { provenance: raw.provenance }
          : { provenance: { source: "studio-import", createdBy: "studio" } }),
        ...(raw.history ? { history: raw.history } : {}),
        ...(raw.conflictsWith ? { conflictsWith: raw.conflictsWith } : {}),
      };
      await this.store.create(memory);
      imported += 1;
    }
    return { imported, skipped };
  }

  getConnectorsStatus() {
    const smKey = process.env.SUPERMEMORY_API_KEY?.trim();
    const m0Key = process.env.MEM0_API_KEY?.trim();
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
    return {
      local: {
        configured: true,
        mode: "local-first",
        dataPath: this.dataPath,
        tracePath: this.tracePath,
      },
      supermemory: {
        configured: Boolean(smKey),
        envVar: "SUPERMEMORY_API_KEY",
        baseUrl: process.env.SUPERMEMORY_BASE_URL?.trim() || "https://api.supermemory.ai",
        defaultNamespace: process.env.SUPERMEMORY_NAMESPACE?.trim() || "default",
      },
      mem0: {
        configured: Boolean(m0Key),
        envVar: "MEM0_API_KEY",
        baseUrl: process.env.MEM0_BASE_URL?.trim() || "https://api.mem0.ai/v1",
      },
      openai: {
        configured: Boolean(openaiKey),
        envVar: "OPENAI_API_KEY",
        baseUrl: process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1",
      },
      anthropic: {
        configured: Boolean(anthropicKey),
        envVar: "ANTHROPIC_API_KEY",
      },
    };
  }

  async pingConnectors() {
    const status = this.getConnectorsStatus();
    const probe = async (configured: boolean, url: string) => {
      if (!configured) {
        return { configured: false, reachable: false, latencyMs: null as number | null, status: "unconfigured" };
      }
      const start = performance.now();
      try {
        const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(2500) });
        return {
          configured: true,
          reachable: res.status > 0,
          httpStatus: res.status,
          latencyMs: Math.round((performance.now() - start) * 10) / 10,
          status: res.status < 500 ? "ok" : "degraded",
        };
      } catch (err) {
        return {
          configured: true,
          reachable: false,
          latencyMs: Math.round((performance.now() - start) * 10) / 10,
          status: err instanceof Error ? err.message : "unreachable",
        };
      }
    };

    const [supermemory, mem0, openai] = await Promise.all([
      probe(status.supermemory.configured, status.supermemory.baseUrl),
      probe(status.mem0.configured, status.mem0.baseUrl),
      probe(status.openai.configured, status.openai.baseUrl),
    ]);

    return {
      local: { configured: true, reachable: true, latencyMs: 0, status: "ok" },
      supermemory,
      mem0,
      openai,
      anthropic: {
        configured: status.anthropic.configured,
        reachable: status.anthropic.configured,
        latencyMs: null,
        status: status.anthropic.configured ? "configured" : "unconfigured",
      },
    };
  }

  async runCustomExperiment(name: string, dataset: ExperimentSample[]) {
    const report = await runExperiment({
      name: name.trim() || "Custom Studio Experiment",
      dataset,
      variants: DEFAULT_EXPERIMENT_VARIANTS,
    });
    const base = report.variants[0];
    const cand = report.variants[report.variants.length - 1];
    const regression =
      base && cand ? checkRegression(base.mrr, cand.mrr, "MRR", 0.05) : null;
    return { report, regression };
  }

  async runStrategyPipeline(params: {
    query: string;
    scope: MemoryScope;
    search?: string;
    ranking?: string;
    retrieval?: string;
    deduplication?: string;
    consolidation?: string;
    forgetting?: string;
    context?: string;
    semanticWeight?: number;
    lambda?: number;
    threshold?: number;
    limit?: number;
    tokenBudget?: number;
  }) {
    const sw = params.semanticWeight ?? 0.7;
    const searcher =
      params.search === "bm25"
        ? new BM25Search()
        : params.search === "vector"
          ? new VectorSearch()
          : new HybridSearch({ semanticWeight: sw, keywordWeight: Math.max(0, 1 - sw) });

    const ranker =
      params.ranking === "cosine"
        ? new CosineRanking()
        : params.ranking === "rrf"
          ? new ReciprocalRankFusion({ k: 60 })
          : new WeightedFusionRanker();

    const retriever =
      params.retrieval === "threshold"
        ? new ThresholdRetriever({ minScore: params.threshold ?? 0.35 })
        : params.retrieval === "mmr"
          ? new MMRRetriever({ lambda: params.lambda ?? 0.6 })
          : new TopKRetriever();

    const deduplicator =
      params.deduplication === "cosine"
        ? new CosineDeduplicator()
        : params.deduplication === "semantic"
          ? new SemanticDeduplicator()
          : new ExactHashDeduplicator();

    const consolidator =
      params.consolidation === "semantic"
        ? new SemanticConsolidator()
        : params.consolidation === "time"
          ? new TimeWindowConsolidator()
          : new SimilarityConsolidator();

    const forgetter =
      params.forgetting === "lru"
        ? new LRUForgetter()
        : params.forgetting === "importance"
          ? new ImportanceDecayForgetter()
          : params.forgetting === "temporal"
            ? new TemporalDecayForgetter()
            : new TTLForgetter();

    const contextSelector =
      params.context === "greedy"
        ? new TokenBudgetGreedySelector()
        : params.context === "diversity"
          ? new DiversityAwareSelector()
          : new RelevanceFirstSelector();

    const pipelineCortex = new Cortex({
      store: this.store,
      former: new BasicMemoryFormer(),
      searcher,
      ranker,
      retriever,
      deduplicator,
      consolidator,
      forgetter,
      contextSelector,
      embedder: this.embedder,
      traceStore: this.traceStore,
    });

    const recalled = await pipelineCortex.recall({
      query: params.query,
      scope: params.scope,
      limit: params.limit ?? 5,
    });

    const ctx = await pipelineCortex.selectContext(
      params.query,
      recalled.memories,
      params.tokenBudget ?? 80,
      { scope: params.scope },
    );

    const consolidation = await pipelineCortex.consolidate(params.scope, {
      dryRun: true,
    });
    const forgetting = await pipelineCortex.forgetStale(params.scope, {
      dryRun: true,
    });

    return {
      query: params.query,
      memories: recalled.memories,
      trace: recalled.trace,
      context: {
        selectedCount: ctx.selected.length,
        droppedCount: ctx.dropped.length,
        tokensUsed: ctx.tokensUsed,
        tokenBudget: ctx.tokenBudget,
        trace: ctx.trace,
      },
      stages: [
        ...(recalled.trace.pipeline ?? []),
        consolidation.trace,
        forgetting.trace,
        ctx.trace,
      ],
    };
  }

  async compareStrategyPresets(dataset?: StrategyComparisonSample[]) {
    return compareStrategies(DEFAULT_STRATEGY_PRESETS, dataset);
  }

  async getMemoryAt(memoryId: string, timestamp: string) {
    return this.cortex.memory.at({ memoryId, timestamp });
  }

  async replay(params: {
    query: string;
    scope: MemoryScope;
    limit?: number;
    tokenBudget?: number;
    expectedTerms?: string[];
    original: {
      search?: string;
      ranking?: string;
      retrieval?: string;
      context?: string;
      semanticWeight?: number;
      lambda?: number;
    };
    replay: {
      search?: string;
      ranking?: string;
      retrieval?: string;
      context?: string;
      semanticWeight?: number;
      lambda?: number;
    };
  }) {
    const memories = await this.store.list({
      organizationId: params.scope.organizationId,
      applicationId: params.scope.applicationId,
      namespace: params.scope.namespace,
      userId: params.scope.userId,
      agentId: params.scope.agentId,
      sessionId: params.scope.sessionId,
    });
    return replayRetrieval({
      memories,
      query: params.query,
      scope: params.scope,
      limit: params.limit,
      tokenBudget: params.tokenBudget,
      expectedTerms: params.expectedTerms,
      original: buildReplaySpec(params.original),
      replay: buildReplaySpec(params.replay),
    });
  }

  async benchmarkPipelines(
    pipelines?: string[],
    dataset?: StrategyComparisonSample[],
  ) {
    return benchmarkPipelines(pipelines, dataset);
  }

  async optimizeStrategies(params: {
    dataset?: StrategyComparisonSample[];
    objective?: {
      recall?: "maximize" | number;
      latency?: string;
      contextTokens?: string;
    };
  }) {
    return optimizePipeline(params);
  }

  getStrategyRegistry() {
    return {
      search: [
        { id: "hybrid", label: "Hybrid (Semantic + Keyword)" },
        { id: "bm25", label: "BM25 (Keyword)" },
        { id: "vector", label: "Vector (Semantic)" },
      ],
      retrieval: [
        { id: "topk", label: "Top-K" },
        { id: "mmr", label: "MMR (Diversity)" },
        { id: "threshold", label: "Score Threshold" },
      ],
      ranking: [
        { id: "rrf", label: "Reciprocal Rank Fusion (RRF)" },
        { id: "weighted", label: "Weighted Fusion" },
        { id: "cosine", label: "Cosine Similarity" },
      ],
      context: [
        { id: "relevance", label: "Relevance-First" },
        { id: "greedy", label: "Token-Budget Greedy" },
        { id: "diversity", label: "Diversity-Aware" },
      ],
      embedder: "LocalHashEmbedder(128)",
    };
  }

  private wrapTraceStoreWithSnapshot(
    snapshot: TraceConfigurationSnapshot,
    lineage?: { parentTraceId?: string; replayOf?: string; replayMode?: "current_state"; correlationId?: string },
  ): { store: TraceStore; emitted: TraceRecord[] } {
    const base = this.traceStore;
    const emitted: TraceRecord[] = [];
    const wrapped: TraceStore = {
      record: async (entry) => {
        const enriched: TraceRecord = {
          ...entry,
          configurationSnapshot: snapshot,
          ...(lineage?.correlationId ? { correlationId: lineage.correlationId } : {}),
          ...(lineage?.parentTraceId ? { parentTraceId: lineage.parentTraceId } : {}),
          ...(lineage?.replayOf ? { replayOf: lineage.replayOf } : {}),
          ...(lineage?.replayMode ? { replayMode: lineage.replayMode } : {}),
        };
        emitted.push(enriched);
        return base.record(enriched);
      },
      list: (filter) => base.list(filter),
      clear: () => base.clear(),
    };
    return { store: wrapped, emitted };
  }

  async playgroundRemember(params: {
    content: string;
    scope: MemoryScope;
    source?: string;
    metadata?: Record<string, unknown>;
    correlationId?: string;
  }) {
    const correlationId = params.correlationId ?? `pg_${Date.now()}`;
    const snapshot: TraceConfigurationSnapshot = {
      searchStrategy: "hybrid",
      rankingStrategy: "weighted",
      retrievalStrategy: "topk",
      embedder: "LocalHashEmbedder(128)",
      filters: params.scope as Record<string, unknown>,
    };
    const { store: traceProxy, emitted } = this.wrapTraceStoreWithSnapshot(
      snapshot,
      { correlationId },
    );
    const pgCortex = new Cortex({
      store: this.store,
      former: new BasicMemoryFormer(),
      retriever: this.retriever,
      embedder: this.embedder,
      traceStore: traceProxy,
      redactor: redactSensitiveText,
    });
    const result = await pgCortex.remember({
      content: params.content,
      scope: params.scope,
      source: params.source ?? "playground",
      metadata: params.metadata,
      correlationId,
    });
    const formationTraceRecord = emitted.find((t) => t.kind === "formation");
    return {
      correlationId,
      traceId: formationTraceRecord?.id,
      configurationSnapshot: snapshot,
      memories: result.memories,
      trace: result.trace,
    };
  }

  async playgroundRecall(params: {
    query: string;
    scope: MemoryScope;
    search?: string;
    ranking?: string;
    retrieval?: string;
    context?: string;
    limit?: number;
    tokenBudget?: number;
    semanticWeight?: number;
    lambda?: number;
    minScore?: number;
    correlationId?: string;
  }) {
    const correlationId = params.correlationId ?? `pg_${Date.now()}`;
    const searchId = params.search ?? "hybrid";
    const rankingId = params.ranking ?? "rrf";
    const retrievalId = params.retrieval ?? "topk";
    const contextId = params.context ?? "relevance";
    const limit = params.limit ?? 5;
    const tokenBudget = params.tokenBudget ?? 96;
    const semanticWeight = params.semanticWeight ?? 0.7;
    const lambda = params.lambda ?? 0.65;
    const minScore = params.minScore ?? 0.25;

    const spec = buildReplaySpec({
      search: searchId,
      ranking: rankingId,
      retrieval: retrievalId,
      context: contextId,
      semanticWeight,
      lambda,
      threshold: minScore,
    });

    const snapshot: TraceConfigurationSnapshot = {
      searchStrategy: spec.searcher.name,
      rankingStrategy: spec.ranker.name,
      retrievalStrategy: spec.retriever.name,
      contextStrategy: spec.contextSelector?.name ?? "relevance-first",
      topK: limit,
      tokenBudget,
      semanticWeight,
      lambda,
      minScore,
      filters: params.scope as Record<string, unknown>,
      embedder: "LocalHashEmbedder(128)",
    };

    const { store: traceProxy, emitted } = this.wrapTraceStoreWithSnapshot(
      snapshot,
      { correlationId },
    );

    const pgCortex = new Cortex({
      store: this.store,
      former: new BasicMemoryFormer(),
      searcher: spec.searcher,
      ranker: spec.ranker,
      retriever: spec.retriever,
      contextSelector: spec.contextSelector,
      embedder: this.embedder,
      traceStore: traceProxy,
    });

    const recalled = await pgCortex.recall({
      query: params.query,
      scope: params.scope,
      limit,
    });

    const ctx = await pgCortex.selectContext(
      params.query,
      recalled.memories,
      tokenBudget,
      { scope: params.scope, correlationId },
    );

    const retrievalTraceRecord = emitted.find((t) => t.kind === "retrieval");
    return {
      correlationId,
      traceId: retrievalTraceRecord?.id,
      configurationSnapshot: snapshot,
      memories: recalled.memories,
      trace: recalled.trace,
      context: {
        finalContext: ctx.selected.map((h) => `- ${h.memory.content}`).join("\n"),
        selectedCount: ctx.selected.length,
        droppedCount: ctx.dropped.length,
        tokensUsed: ctx.tokensUsed,
        tokenBudget: ctx.tokenBudget,
        dropped: ctx.dropped.map((d) => ({
          memoryId: d.hit.memory.id,
          content: d.hit.memory.content,
          tokens: d.tokens,
          reason: d.reason,
        })),
      },
    };
  }

  async getTraceLineage(traceId: string) {
    const all = await this.traceStore.list({ limit: 500 });
    const target = all.find((t) => t.id === traceId) ?? null;
    if (!target) return null;
    const rootId = target.replayOf ?? target.parentTraceId ?? target.id;
    const root = all.find((t) => t.id === rootId) ?? target;
    const children = all
      .filter((t) => t.id !== root.id && (t.replayOf === root.id || t.parentTraceId === root.id))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((t) => ({
        id: t.id,
        kind: t.kind,
        timestamp: t.timestamp.toISOString(),
        durationMs: t.durationMs,
        summary: t.summary,
        replayMode: t.replayMode ?? "current_state",
        configurationSnapshot: t.configurationSnapshot,
      }));
    return {
      root: {
        id: root.id,
        kind: root.kind,
        timestamp: root.timestamp.toISOString(),
        durationMs: root.durationMs,
        summary: root.summary,
        configurationSnapshot: root.configurationSnapshot,
      },
      replays: children,
    };
  }

  async replayTraceById(
    traceId: string,
    overrides: {
      search?: string;
      ranking?: string;
      retrieval?: string;
      context?: string;
      limit?: number;
      tokenBudget?: number;
      semanticWeight?: number;
      lambda?: number;
      threshold?: number;
    } = {},
  ) {
    const all = await this.traceStore.list({ limit: 500 });
    const orig = all.find((t) => t.id === traceId);
    if (!orig) return null;
    const scope: MemoryScope = orig.scope ?? {};
    const rootId = orig.replayOf ?? orig.parentTraceId ?? orig.id;

    if (orig.kind === "formation") {
      const payload = (orig.payload ?? {}) as FormationTrace;
      const inputText = payload.input ?? "";
      const isolatedStore = new InMemoryStore();
      const isoCortex = new Cortex({
        store: isolatedStore,
        former: new BasicMemoryFormer(),
        search: { strategy: "hybrid" },
        embedder: this.embedder,
        redactor: redactSensitiveText,
      });
      const rep = await isoCortex.remember({
        content: inputText,
        scope,
        source: "replay",
      });
      const replayRecord = await this.traceStore.record({
        id: `tr_rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: "formation",
        timestamp: new Date(),
        durationMs: rep.trace.durationMs,
        correlationId: `replay_${rootId}`,
        parentTraceId: orig.id,
        replayOf: rootId,
        replayMode: "current_state",
        summary: `Replay (Remember) of ${orig.id}: ${rep.trace.acceptedCount} accepted, ${rep.trace.skippedCount} skipped.`,
        scope: { ...scope },
        configurationSnapshot: {
          embedder: "LocalHashEmbedder(128)",
          filters: scope as Record<string, unknown>,
        },
        payload: rep.trace,
      });
      return {
        kind: "formation" as const,
        replayMode: "current_state" as const,
        note: "Replay executed non-mutatingly in an isolated store against fresh state.",
        parentTraceId: orig.id,
        replayOf: rootId,
        replayTraceId: replayRecord.id,
        input: inputText,
        original: payload,
        replay: rep.trace,
      };
    }

    if (orig.kind !== "retrieval") {
      throw new Error(
        `Trace "${traceId}" has kind "${orig.kind}". Only "retrieval" and "formation" traces are replayable.`,
      );
    }

    const payload = (orig.payload ?? {}) as RetrievalTrace;
    const query = payload.originalQuery ?? payload.query ?? "";
    const snap = orig.configurationSnapshot;
    const mapSearch = (s?: string) =>
      s?.includes("bm25") ? "bm25" : s?.includes("vector") ? "vector" : "hybrid";
    const mapRank = (s?: string) =>
      s?.includes("cosine")
        ? "cosine"
        : s?.includes("weighted")
          ? "weighted"
          : s?.includes("reciprocal") || s?.includes("rrf")
            ? "rrf"
            : "rrf";
    const mapRet = (s?: string) =>
      s?.includes("mmr")
        ? "mmr"
        : s?.includes("threshold")
          ? "threshold"
          : s?.includes("top-k") || s?.includes("topk")
            ? "topk"
            : "topk";
    const mapCtx = (s?: string) =>
      s?.includes("greedy") ? "greedy" : s?.includes("diversity") ? "diversity" : "relevance";

    const origParams = {
      search: mapSearch(snap?.searchStrategy ?? payload.strategy),
      ranking: mapRank(snap?.rankingStrategy),
      retrieval: mapRet(snap?.retrievalStrategy),
      context: mapCtx(snap?.contextStrategy),
      semanticWeight: snap?.semanticWeight ?? 0.7,
      lambda: snap?.lambda ?? 0.65,
      threshold: snap?.minScore ?? 0.25,
    };
    const replayParams = {
      search: overrides.search ?? origParams.search,
      ranking: overrides.ranking ?? origParams.ranking,
      retrieval: overrides.retrieval ?? origParams.retrieval,
      context: overrides.context ?? origParams.context,
      semanticWeight: overrides.semanticWeight ?? origParams.semanticWeight,
      lambda: overrides.lambda ?? origParams.lambda,
      threshold: overrides.threshold ?? origParams.threshold,
    };
    const origLimit = snap?.topK ?? Math.max(5, payload.selectedCount || 5);
    const replayLimit = overrides.limit ?? origLimit;
    const tokenBudget = overrides.tokenBudget ?? snap?.tokenBudget ?? 96;

    const memories = await this.store.list({
      organizationId: scope.organizationId,
      applicationId: scope.applicationId,
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });

    const comparison = await replayRetrieval({
      memories,
      query,
      scope,
      limit: replayLimit,
      tokenBudget,
      original: buildReplaySpec(origParams),
      replay: buildReplaySpec(replayParams),
    });

    const origIds = new Set(comparison.original.selected.map((c) => c.memoryId));
    const repIds = new Set(comparison.replay.selected.map((c) => c.memoryId));
    const origScoreById = new Map(comparison.original.selected.map((c) => [c.memoryId, c.finalScore]));
    const repScoreById = new Map(comparison.replay.selected.map((c) => [c.memoryId, c.finalScore]));

    const unchanged = comparison.replay.selected
      .filter((c) => origIds.has(c.memoryId))
      .map((c) => ({
        memoryId: c.memoryId,
        content: c.content,
        originalScore: origScoreById.get(c.memoryId) ?? null,
        replayScore: c.finalScore,
        scoreDelta:
          origScoreById.get(c.memoryId) !== undefined
            ? c.finalScore - origScoreById.get(c.memoryId)!
            : null,
      }));
    const added = comparison.replay.selected
      .filter((c) => !origIds.has(c.memoryId))
      .map((c) => ({ memoryId: c.memoryId, content: c.content, replayScore: c.finalScore }));
    const removed = comparison.original.selected
      .filter((c) => !repIds.has(c.memoryId))
      .map((c) => ({
        memoryId: c.memoryId,
        content: c.content,
        originalScore: c.finalScore,
        replayScore: repScoreById.get(c.memoryId) ?? null,
      }));

    const replaySnap: TraceConfigurationSnapshot = {
      searchStrategy: comparison.replay.strategies.search,
      rankingStrategy: comparison.replay.strategies.ranking,
      retrievalStrategy: comparison.replay.strategies.retrieval,
      contextStrategy: comparison.replay.strategies.context,
      topK: replayLimit,
      tokenBudget,
      semanticWeight: replayParams.semanticWeight,
      lambda: replayParams.lambda,
      minScore: replayParams.threshold,
      filters: scope as Record<string, unknown>,
      embedder: "LocalHashEmbedder(128)",
    };

    const replayTraceRecord = await this.traceStore.record({
      id: `tr_rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: "retrieval",
      timestamp: new Date(),
      durationMs: comparison.replay.latencyMs,
      correlationId: `replay_${rootId}`,
      parentTraceId: orig.id,
      replayOf: rootId,
      replayMode: "current_state",
      summary: `Replay of ${orig.id} (${replaySnap.searchStrategy} -> ${replaySnap.rankingStrategy} -> ${replaySnap.retrievalStrategy}): overlap ${unchanged.length}/${origIds.size}.`,
      scope: { ...scope },
      configurationSnapshot: replaySnap,
      payload: {
        query,
        originalQuery: query,
        processedQuery: query.toLowerCase().trim(),
        candidateCount: comparison.replay.selected.length + comparison.replay.rejected.length,
        selectedCount: comparison.replay.selected.length,
        candidates: [...comparison.replay.selected, ...comparison.replay.rejected],
        durationMs: comparison.replay.latencyMs,
      } satisfies RetrievalTrace,
    });

    return {
      kind: "retrieval" as const,
      replayMode: "current_state" as const,
      note: "Replay against current memory state (true historical snapshot replay is not yet enabled).",
      parentTraceId: orig.id,
      replayOf: rootId,
      replayTraceId: replayTraceRecord.id,
      query,
      originalConfig: { ...origParams, topK: origLimit, tokenBudget },
      replayConfig: { ...replayParams, topK: replayLimit, tokenBudget },
      comparison,
      overlap: {
        count: unchanged.length,
        total: Math.max(origIds.size, 0),
        label: `${unchanged.length}/${origIds.size}`,
      },
      unchanged,
      added,
      removed,
    };
  }
}
