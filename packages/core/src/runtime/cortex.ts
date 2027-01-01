import type {
  FormationCandidateTrace,
  FormationTrace,
  MemoryCandidate,
  MemoryFormer,
  MemoryInput,
} from "../formation";
import type {
  LifecycleTracePayload,
  PipelineStageTrace,
  StorageTracePayload,
  TraceRecord,
  TraceRecordKind,
  TraceStore,
} from "../observability";
import type {
  Memory,
  MemoryHistoryEntry,
  MemoryMetadata,
  MemoryScope,
  MemoryStatus,
} from "../representation";
import type {
  EmbeddingProvider,
  RetrievalCandidateTrace,
  RetrievalQuery,
  RetrievalResult,
  Retriever,
  RetrievalTrace,
} from "../retrieval";
import type { MemoryStore } from "../storage";
import type {
  ConflictResolverStrategy,
  ConsolidationPlan,
  ConsolidationStrategy,
  ContextSelectionResult,
  ContextSelectionStrategy,
  DeduplicationStrategy,
  EvalCompareRequest,
  EvalCompareResult,
  EvaluatorStrategy,
  ForgettingDecision,
  ForgettingStrategy,
  MemoryHooks,
  OptimizeRecommendation,
  OptimizeRequest,
  RankedHit,
  RankingStrategy,
  SchemaFieldType,
  SearchHit,
  SearchStrategy,
  SelectionStrategy,
  StrategyContext,
  StrategyStageTrace,
  TypedMemoryDefinition,
} from "../strategies";
import { detectConflicts } from "./conflict-detector";
import {
  createDeclarativeRanker,
  createDeclarativeSearcher,
  createDeclarativeSelector,
  normalizeQueryText,
  type CortexEvalRequest,
  type CortexEvalResult,
  type DeclarativeRankingConfig,
  type DeclarativeRetrievalConfig,
  type DeclarativeSearchConfig,
} from "./pipeline-defaults";
import { CortexConfigError } from "./resilience";

export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever?: Retriever | SelectionStrategy;
  searcher?: SearchStrategy;
  ranker?: RankingStrategy;
  search?: DeclarativeSearchConfig;
  retrieval?: DeclarativeRetrievalConfig;
  ranking?: DeclarativeRankingConfig;
  deduplicator?: DeduplicationStrategy;
  conflictResolver?: ConflictResolverStrategy;
  consolidator?: ConsolidationStrategy;
  forgetter?: ForgettingStrategy;
  contextSelector?: ContextSelectionStrategy;
  evaluator?: EvaluatorStrategy;
  hooks?: MemoryHooks;
  embedder?: EmbeddingProvider;
  traceStore?: TraceStore;
  redactor?: (text: string) => string;
  defaultTtlMs?: number;
  idGenerator?: () => string;
  now?: () => Date;
}

export interface RememberResult {
  memories: Memory[];
  trace: FormationTrace;
}

export type RecallResult = RetrievalResult;

const RECALLABLE_STATUSES = new Set<MemoryStatus>([
  "active",
  "reinforced",
  "consolidated",
]);

function isFullRetriever(
  value: Retriever | SelectionStrategy | undefined,
): value is Retriever {
  return Boolean(
    value && "retrieve" in value && typeof value.retrieve === "function",
  );
}

function roughTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

let fallbackIdCounter = 0;

function makeId(prefix: string): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }

  fallbackIdCounter += 1;
  return `${prefix}_${Date.now()}_${fallbackIdCounter}`;
}

function defaultIdGenerator(): string {
  return makeId("mem");
}

function normalizeContent(content: string): string {
  return content
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function scopesEqual(a: MemoryScope, b: MemoryScope): boolean {
  return (
    a.organizationId === b.organizationId &&
    a.applicationId === b.applicationId &&
    a.namespace === b.namespace &&
    a.userId === b.userId &&
    a.agentId === b.agentId &&
    a.sessionId === b.sessionId
  );
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function mergeMetadata(
  inputMetadata?: MemoryMetadata,
  candidateMetadata?: MemoryMetadata,
): MemoryMetadata | undefined {
  if (!inputMetadata && !candidateMetadata) {
    return undefined;
  }

  return {
    ...inputMetadata,
    ...candidateMetadata,
  };
}

function appendUnique(list: string[] | undefined, value: string): string[] {
  const next = new Set(list ?? []);
  next.add(value);
  return Array.from(next);
}

export class Cortex {
  private readonly store: MemoryStore;
  private readonly former: MemoryFormer;
  private readonly retriever?: Retriever;
  private readonly selectionStrategy?: SelectionStrategy;
  private readonly searcher?: SearchStrategy;
  private readonly ranker?: RankingStrategy;
  private readonly deduplicator?: DeduplicationStrategy;
  private readonly conflictResolver?: ConflictResolverStrategy;
  private readonly consolidator?: ConsolidationStrategy;
  private readonly forgetter?: ForgettingStrategy;
  private readonly contextSelector?: ContextSelectionStrategy;
  private readonly evaluator?: EvaluatorStrategy;
  private readonly hooks?: MemoryHooks;
  private readonly embedder?: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly redactor?: (text: string) => string;
  private readonly defaultTtlMs?: number;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;
  private readonly idempotencyCache = new Map<string, RememberResult>();
  private readonly typedDefs = new Map<string, TypedMemoryDefinition>();

  /** Memory versioning and time-travel namespace. */
  readonly memory: {
    history: (memoryId: string) => Promise<MemoryHistoryEntry[]>;
    at: (params: {
      memoryId: string;
      timestamp: Date | string;
    }) => Promise<{
      memoryId: string;
      timestamp: Date;
      content: string | null;
      status: MemoryStatus | null;
      version: number | null;
      entry: MemoryHistoryEntry | null;
    } | null>;
  };

  /** Evaluation benchmarking namespace (requires an EvaluatorStrategy). */
  readonly evals: {
    compare: (request?: EvalCompareRequest) => Promise<EvalCompareResult>;
  };

  constructor(options: CortexOptions) {
    if (
      !options ||
      !options.store ||
      !options.former ||
      (!options.retriever &&
        !options.searcher &&
        !options.search &&
        !options.retrieval &&
        !options.ranking)
    ) {
      throw new CortexConfigError(
        "Cortex requires store, former, and either retriever, searcher, or declarative search/retrieval/ranking config.",
      );
    }
    if (
      options.defaultTtlMs !== undefined &&
      (!Number.isFinite(options.defaultTtlMs) || options.defaultTtlMs <= 0)
    ) {
      throw new CortexConfigError("defaultTtlMs must be a positive number.");
    }

    this.store = options.store;
    this.former = options.former;
    if (isFullRetriever(options.retriever)) {
      this.retriever = options.retriever;
    } else if (options.retriever) {
      this.selectionStrategy = options.retriever;
    } else if (options.retrieval) {
      this.selectionStrategy = createDeclarativeSelector(options.retrieval);
    }

    if (options.searcher) {
      this.searcher = options.searcher;
    } else if (options.search) {
      this.searcher = createDeclarativeSearcher(options.search);
    } else if (options.retrieval && !options.retriever) {
      const mapped =
        options.retrieval.strategy === "lexical"
          ? "bm25"
          : options.retrieval.strategy === "vector"
            ? "vector"
            : "hybrid";
      this.searcher = createDeclarativeSearcher({ strategy: mapped });
    } else if (options.ranking && !options.retriever) {
      this.searcher = createDeclarativeSearcher({ strategy: "hybrid" });
    }

    this.ranker =
      options.ranker ??
      (options.ranking ? createDeclarativeRanker(options.ranking) : undefined);
    this.deduplicator = options.deduplicator;
    this.conflictResolver = options.conflictResolver;
    this.consolidator = options.consolidator;
    this.forgetter = options.forgetter;
    this.contextSelector = options.contextSelector;
    this.evaluator = options.evaluator;
    this.hooks = options.hooks;
    this.embedder = options.embedder;
    this.traceStore = options.traceStore;
    this.redactor = options.redactor;
    this.defaultTtlMs = options.defaultTtlMs;
    this.idGenerator = options.idGenerator ?? defaultIdGenerator;
    this.now = options.now ?? (() => new Date());

    this.memory = {
      history: async (memoryId: string) => {
        const record = await this.store.get(memoryId);
        return record?.history ? [...record.history] : [];
      },
      at: async ({ memoryId, timestamp }) => {
        const record = await this.store.get(memoryId);
        if (!record) return null;
        const targetDate =
          timestamp instanceof Date ? timestamp : new Date(timestamp);
        const targetMs = targetDate.getTime();
        const history = [...(record.history ?? [])].sort(
          (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
        );

        let content: string | null = null;
        let status: MemoryStatus | null = null;
        let version: number | null = null;
        let matched: MemoryHistoryEntry | null = null;

        for (const entry of history) {
          if (new Date(entry.at).getTime() > targetMs) break;
          matched = entry;
          version = entry.version;
          if (entry.nextContent !== undefined) content = entry.nextContent;
          if (entry.toStatus !== undefined) {
            status = entry.toStatus;
          } else if (entry.event === "created" || entry.event === "activated") {
            status = "active";
          } else if (entry.event === "reinforced") {
            status = "reinforced";
          } else if (entry.event === "consolidated" || entry.event === "merged") {
            status = "consolidated";
          } else if (entry.event === "decayed") {
            status = "decayed";
          } else if (entry.event === "superseded") {
            status = "superseded";
          } else if (entry.event === "archived") {
            status = "archived";
          } else if (entry.event === "expired") {
            status = "expired";
          }
        }

        if (!matched && record.createdAt.getTime() <= targetMs) {
          content = record.content;
          status = record.status ?? "active";
          version = record.version ?? 1;
        }

        return {
          memoryId: record.id,
          timestamp: targetDate,
          content: content ?? (matched ? record.content : null),
          status,
          version,
          entry: matched,
        };
      },
    };

    this.evals = {
      compare: async (request?: EvalCompareRequest) => {
        if (!this.evaluator) {
          throw new CortexConfigError(
            "No evaluator configured on Cortex. Pass evaluator in CortexOptions.",
          );
        }
        return this.evaluator.compare(request);
      },
    };
  }

  /** Register a typed memory schema supporting both structured metadata and semantic text. */
  defineMemory<TSchema extends Record<string, SchemaFieldType>>(
    definition: TypedMemoryDefinition<TSchema>,
  ) {
    this.typedDefs.set(definition.name, definition);
    return {
      name: definition.name,
      schema: definition.schema,
      validate(data: Record<string, unknown>): boolean {
        for (const [key, expected] of Object.entries(definition.schema)) {
          if (typeof data[key] !== expected) {
            throw new CortexConfigError(
              `Typed memory "${definition.name}" field "${key}" expected "${expected}", got "${typeof data[key]}".`,
            );
          }
        }
        return true;
      },
      create: async (
        data: { [K in keyof TSchema]: TSchema[K] extends "number" ? number : TSchema[K] extends "boolean" ? boolean : string },
        scope: MemoryScope,
        options: { source?: string; correlationId?: string } = {},
      ): Promise<RememberResult> => {
        for (const [key, expected] of Object.entries(definition.schema)) {
          if (typeof data[key] !== expected) {
            throw new CortexConfigError(
              `Typed memory "${definition.name}" field "${key}" expected "${expected}", got "${typeof data[key]}".`,
            );
          }
        }
        const text = definition.format
          ? definition.format(data)
          : `${definition.name}: ${Object.entries(data)
              .map(([k, v]) => `${k}=${String(v)}`)
              .join(", ")}.`;
        return this.remember({
          content: text,
          scope,
          source: options.source ?? `typed:${definition.name}`,
          correlationId: options.correlationId,
          metadata: {
            memorySchema: definition.name,
            structured: { ...data },
          },
        });
      },
    };
  }

  /** Recommend tuned pipeline weights/strategies without mutating runtime configuration. */
  async optimize(request?: OptimizeRequest): Promise<OptimizeRecommendation> {
    if (!this.evaluator) {
      throw new CortexConfigError(
        "No evaluator configured on Cortex. Pass evaluator in CortexOptions.",
      );
    }
    return this.evaluator.optimize(request);
  }

  /**
   * Evaluate a memory dataset against a retrieval strategy without mutating production storage.
   * For JSON file paths in Node.js, load the file via loadEvalDatasetFromFile() from @abhilov/cortex-memory.
   */
  async eval(request: CortexEvalRequest): Promise<CortexEvalResult> {
    if (typeof request.dataset === "string") {
      throw new CortexConfigError(
        `Passing dataset path "${request.dataset}" requires Node file loading; use loadEvalDatasetFromFile("${request.dataset}") from @abhilov/cortex-memory and pass the loaded array to cortex.eval().`,
      );
    }

    const retrievalMode = request.retrieval ?? "hybrid";
    const searchStrategy =
      retrievalMode === "lexical" || retrievalMode === "bm25"
        ? "bm25"
        : retrievalMode === "vector" || retrievalMode === "semantic"
          ? "vector"
          : "hybrid";

    const caseResults: CortexEvalResult["cases"] = [];
    let sumP = 0;
    let sumR = 0;
    let sumMrr = 0;
    let sumNdcg = 0;
    let sumLat = 0;
    let totalStored = 0;
    let totalDupes = 0;
    let totalConflicts = 0;
    let totalInjected = 0;
    let totalPolluted = 0;
    let totalHits = 0;
    let totalTokens = 0;

    for (let i = 0; i < request.dataset.length; i += 1) {
      const sample = request.dataset[i]!;
      const rows = new Map<string, Memory>();
      const localStore: MemoryStore = {
        create: async (m) => { rows.set(m.id, m); return m; },
        get: async (id) => rows.get(id) ?? null,
        update: async (id, patch) => {
          const prev = rows.get(id);
          if (!prev) return null;
          const next = { ...prev, ...patch, id: prev.id, updatedAt: patch.updatedAt ?? new Date() };
          rows.set(id, next);
          return next;
        },
        delete: async (id) => rows.delete(id),
        list: async (q) => Array.from(rows.values()).filter((m) => {
          if (q.userId !== undefined && m.scope.userId !== q.userId) return false;
          if (q.namespace !== undefined && m.scope.namespace !== q.namespace) return false;
          if (q.status !== undefined && (m.status ?? "active") !== q.status) return false;
          return true;
        }),
      };

      const evalCortex = new Cortex({
        store: localStore,
        former: this.former,
        search: { strategy: searchStrategy },
        ranking: { strategy: "rrf" },
        retrieval: { strategy: "topk" },
        embedder: this.embedder,
      });
      const scope: MemoryScope = { namespace: "eval", userId: sample.id ?? `eval_${i}` };
      for (const obs of sample.observations) {
        await evalCortex.remember({ content: obs, scope });
      }
      const allMems = Array.from(rows.values());
      totalStored += allMems.length;
      const seenNorm = new Set<string>();
      for (const m of allMems) {
        const key = normalizeContent(m.content);
        if (seenNorm.has(key)) totalDupes += 1;
        seenNorm.add(key);
        if ((m.conflictsWith?.length ?? 0) > 0) totalConflicts += 1;
      }

      const k = sample.k ?? request.limit ?? 5;
      const recalled = await evalCortex.recall({ query: sample.query, scope, limit: k });
      const terms = sample.expectedTerms.map((t) => t.toLowerCase());
      const matches = (content: string) => {
        const lower = content.toLowerCase();
        return terms.some((t) => lower.includes(t));
      };
      const topK = recalled.memories.slice(0, k);
      const relevantCount = topK.filter((m) => matches(m.content)).length;
      const p = topK.length > 0 ? relevantCount / topK.length : 0;
      const matchedTerms = terms.filter((t) =>
        topK.some((m) => m.content.toLowerCase().includes(t)),
      ).length;
      const r = terms.length > 0 ? matchedTerms / terms.length : 1;
      const firstHit = topK.findIndex((m) => matches(m.content));
      const mrrVal = firstHit >= 0 ? 1 / (firstHit + 1) : 0;
      let dcg = 0;
      for (let rank = 0; rank < topK.length; rank += 1) {
        if (matches(topK[rank]!.content)) dcg += 1 / Math.log2(rank + 2);
      }
      const idealHits = Math.min(k, Math.max(1, terms.length));
      let idcg = 0;
      for (let rank = 0; rank < idealHits; rank += 1) idcg += 1 / Math.log2(rank + 2);
      const ndcg = idcg > 0 ? dcg / idcg : 0;

      const budget = sample.tokenBudget ?? 120;
      const ctx = await evalCortex.selectContext(sample.query, topK, budget, { scope });
      totalInjected += ctx.selected.length;
      totalPolluted += ctx.selected.filter((h) => !matches(h.memory.content)).length;
      totalHits += matchedTerms;
      totalTokens += ctx.tokensUsed;

      sumP += p;
      sumR += r;
      sumMrr += mrrVal;
      sumNdcg += ndcg;
      sumLat += recalled.trace.durationMs;
      caseResults.push({
        id: sample.id ?? `case_${i + 1}`,
        query: sample.query,
        precisionAtK: p,
        recallAtK: r,
        mrr: mrrVal,
        ndcgAtK: ndcg,
        latencyMs: recalled.trace.durationMs,
      });
    }

    const n = Math.max(1, request.dataset.length);
    return {
      retrieval: retrievalMode,
      caseCount: request.dataset.length,
      precisionAtK: sumP / n,
      recallAtK: sumR / n,
      mrr: sumMrr / n,
      ndcgAtK: sumNdcg / n,
      duplicateRate: totalStored > 0 ? totalDupes / totalStored : 0,
      contradictionRate: totalStored > 0 ? totalConflicts / totalStored : 0,
      contextPollution: totalInjected > 0 ? totalPolluted / totalInjected : 0,
      tokenEfficiency: totalTokens > 0 ? (totalHits / totalTokens) * 100 : 0,
      avgLatencyMs: sumLat / n,
      cases: caseResults,
    };
  }

  private async emitTrace<TKind extends TraceRecordKind, TPayload>(
    kind: TKind,
    summary: string,
    durationMs: number,
    payload: TPayload,
    scope?: MemoryScope,
    correlationId?: string,
    error?: string,
  ): Promise<void> {
    if (!this.traceStore) return;

    const record: TraceRecord<TKind, TPayload> = {
      id: makeId("tr"),
      kind,
      timestamp: this.now(),
      durationMs,
      summary,
      ...(correlationId !== undefined ? { correlationId } : {}),
      ...(scope !== undefined ? { scope: { ...scope } } : {}),
      ...(error !== undefined ? { error } : {}),
      payload,
    };

    await this.traceStore.record(record);
  }

  private async listAcrossScopes(
    primaryScope: MemoryScope,
    allowedScopes?: MemoryScope[],
  ): Promise<Memory[]> {
    const scopeList =
      allowedScopes && allowedScopes.length > 0 ? allowedScopes : [primaryScope];
    const seen = new Set<string>();
    const results: Memory[] = [];
    for (const sc of scopeList) {
      const batch = await this.store.list({
        organizationId: sc.organizationId,
        applicationId: sc.applicationId,
        namespace: sc.namespace,
        userId: sc.userId,
        agentId: sc.agentId,
        sessionId: sc.sessionId,
      });
      for (const mem of batch) {
        if (!seen.has(mem.id)) {
          seen.add(mem.id);
          results.push(mem);
        }
      }
    }
    return results;
  }

  async remember(input: MemoryInput): Promise<RememberResult> {
    if (input.idempotencyKey) {
      const cached = this.idempotencyCache.get(input.idempotencyKey);
      if (cached) {
        return cached;
      }
    }

    const hookInput = this.hooks?.beforeRemember
      ? ((await this.hooks.beforeRemember(input)) ?? input)
      : input;

    const startedAt = performance.now();
    const rawContent = hookInput.content;
    const redactedContent = this.redactor
      ? this.redactor(rawContent)
      : rawContent;
    const wasRedacted = redactedContent !== rawContent;
    const sanitizedInput: MemoryInput = wasRedacted
      ? { ...hookInput, content: redactedContent }
      : hookInput;

    const formation = await this.former.form(sanitizedInput);
    const existingInScope = await this.listAcrossScopes(hookInput.scope);

    const activeInExactScope = existingInScope.filter(
      (memory) =>
        scopesEqual(memory.scope, hookInput.scope) &&
        RECALLABLE_STATUSES.has(memory.status ?? "active"),
    );

    const existingByNormalized = new Map<string, Memory>();
    for (const memory of activeInExactScope) {
      const key = normalizeContent(memory.content);
      if (key && !existingByNormalized.has(key)) {
        existingByNormalized.set(key, memory);
      }
    }

    const createdMemories: Memory[] = [];
    const finalTraceCandidates: FormationCandidateTrace[] = [];

    let candidateIndex = 0;

    const processAcceptedCandidate = async (
      candidate: MemoryCandidate,
      baseTrace?: FormationCandidateTrace,
    ): Promise<void> => {
      const content = candidate.content.trim();
      const normalized = normalizeContent(content);
      let existing = normalized
        ? existingByNormalized.get(normalized)
        : undefined;
      let dedupReason: string | undefined;

      if (!existing && this.deduplicator) {
        const dupMatch = await this.deduplicator.findDuplicate(
          candidate,
          activeInExactScope,
          { now: this.now(), scope: hookInput.scope, embedder: this.embedder },
        );
        if (dupMatch) {
          existing = dupMatch.memory;
          dedupReason = `${this.deduplicator.name}: ${dupMatch.reason}`;
        }
      }

      if (existing) {
        const at = this.now();
        const prevStatus = existing.status ?? "active";
        const nextVersion = (existing.version ?? 1) + 1;
        const nextReinforcement = (existing.reinforcementCount ?? 0) + 1;
        const entry: MemoryHistoryEntry = {
          event: "reinforced",
          at,
          version: nextVersion,
          fromStatus: prevStatus,
          toStatus: "reinforced",
          strategy: this.deduplicator?.name ?? "exact-hash",
          reason:
            dedupReason ??
            "Matching statement observed again in the same scope.",
        };

        const updated = await this.store.update(existing.id, {
          status: "reinforced",
          version: nextVersion,
          reinforcementCount: nextReinforcement,
          lastReinforcedAt: at,
          strength: Math.min(1, (existing.strength ?? 1) + 0.15),
          history: [...(existing.history ?? []), entry],
        });

        if (updated) {
          existingByNormalized.set(normalized, updated);
          const idx = activeInExactScope.findIndex((m) => m.id === updated.id);
          if (idx >= 0) {
            activeInExactScope[idx] = updated;
          }
        }

        await this.emitTrace<"lifecycle", LifecycleTracePayload>(
          "lifecycle",
          `Reinforced memory ${existing.id} (${prevStatus} -> reinforced, count ${nextReinforcement}).`,
          0,
          {
            memoryId: existing.id,
            event: "reinforced",
            reason: entry.reason,
            version: nextVersion,
          },
          hookInput.scope,
          hookInput.correlationId,
        );

        finalTraceCandidates.push({
          ...baseTrace,
          content,
          type: candidate.type,
          importance: clamp(candidate.importance),
          confidence: clamp(candidate.confidence),
          decision: "skip",
          reason: dedupReason
            ? `Duplicate (${dedupReason}). Reinforced existing record (${nextReinforcement}x).`
            : `Duplicate of existing memory "${existing.id}". Reinforced existing record (${nextReinforcement}x).`,
          duplicateOfMemoryId: existing.id,
          lifecycleEvent: "reinforced",
          metadata: mergeMetadata(hookInput.metadata, candidate.metadata),
        });
        return;
      }

      const conflicts = detectConflicts(content, activeInExactScope);
      const timestamp = this.now();
      const metadata = mergeMetadata(hookInput.metadata, candidate.metadata);
      const newId = this.idGenerator();

      const history: MemoryHistoryEntry[] = [
        {
          event: "created",
          at: timestamp,
          version: 1,
          fromStatus: "candidate",
          toStatus: "active",
          nextContent: content,
          strategy: this.former.name,
          reason: baseTrace?.reason ?? "Accepted and stored as memory.",
        },
      ];

      const conflictIds: string[] = [];
      for (const conflict of conflicts) {
        conflictIds.push(conflict.memory.id);
        history.push({
          event: "conflicted",
          at: timestamp,
          version: 1,
          relatedMemoryId: conflict.memory.id,
          reason: `Conflicts with "${conflict.memory.id}" on ${conflict.slot} (${conflict.existingValue} vs ${conflict.incomingValue}).`,
        });
      }

      const embedding = this.embedder
        ? await this.embedder.embed(content)
        : undefined;

      const ttlMs = hookInput.ttlMs ?? this.defaultTtlMs;
      const expiresAt =
        ttlMs !== undefined && Number.isFinite(ttlMs) && ttlMs > 0
          ? new Date(timestamp.getTime() + ttlMs)
          : undefined;

      const memory: Memory = {
        id: newId,
        content,
        type: candidate.type,
        scope: { ...hookInput.scope },
        importance: clamp(candidate.importance),
        confidence: clamp(candidate.confidence),
        ...(embedding !== undefined ? { embedding } : {}),
        validFrom: timestamp,
        ...(expiresAt !== undefined ? { expiresAt } : {}),
        ...(wasRedacted ? { redacted: true } : {}),
        strength: 1,
        status: "active",
        version: 1,
        reinforcementCount: 0,
        ...(conflictIds.length > 0 ? { conflictsWith: conflictIds } : {}),
        history,
        provenance: {
          source: hookInput.source ?? "conversation",
          createdBy: hookInput.createdBy ?? this.former.name ?? "formation",
          ...(hookInput.interactionId !== undefined
            ? { interactionId: hookInput.interactionId }
            : {}),
          ...(hookInput.messageId !== undefined
            ? { messageId: hookInput.messageId }
            : {}),
        },
        ...(metadata !== undefined ? { metadata } : {}),
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      const stored = await this.store.create(memory);
      createdMemories.push(stored);
      activeInExactScope.push(stored);

      if (normalized) {
        existingByNormalized.set(normalized, stored);
      }

      await this.emitTrace<"storage", StorageTracePayload>(
        "storage",
        `Stored memory ${stored.id}.`,
        0,
        {
          operation: "create",
          memoryId: stored.id,
          ok: true,
          reason: `Created ${stored.type} memory v1.`,
        },
        stored.scope,
        hookInput.correlationId,
      );

      for (const conflict of conflicts) {
        const nextVersion = (conflict.memory.version ?? 1) + 1;
        const conflictEntry: MemoryHistoryEntry = {
          event: "conflicted",
          at: timestamp,
          version: nextVersion,
          relatedMemoryId: stored.id,
          reason: `Conflicts with "${stored.id}" on ${conflict.slot} (${conflict.existingValue} vs ${conflict.incomingValue}).`,
        };

        let existingStatus: MemoryStatus = conflict.memory.status ?? "active";
        let incomingStatus: MemoryStatus = stored.status ?? "active";
        let resolvedNote = "";
        let updatedExistingConflicts = appendUnique(
          conflict.memory.conflictsWith,
          stored.id,
        );
        const existingHist = [...(conflict.memory.history ?? []), conflictEntry];

        if (this.conflictResolver) {
          const decision = await this.conflictResolver.resolve(
            stored,
            conflict.memory,
            conflict.slot,
            { now: timestamp, scope: hookInput.scope, embedder: this.embedder },
          );
          resolvedNote = ` Resolved via ${decision.strategy}: ${decision.reason}`;
          if (decision.winner === "incoming") {
            const prev = existingStatus;
            existingStatus = "superseded";
            updatedExistingConflicts = updatedExistingConflicts.filter(
              (cid) => cid !== stored.id,
            );
            existingHist.push({
              event: "superseded",
              at: timestamp,
              version: nextVersion + 1,
              fromStatus: prev,
              toStatus: "superseded",
              strategy: this.conflictResolver.name,
              relatedMemoryId: stored.id,
              reason: decision.reason,
            });
            await this.store.update(stored.id, {
              supersedes: conflict.memory.id,
              conflictsWith: (stored.conflictsWith ?? []).filter(
                (cid) => cid !== conflict.memory.id,
              ),
              history: [
                ...(stored.history ?? []),
                {
                  event: "resolved",
                  at: timestamp,
                  version: 1,
                  strategy: this.conflictResolver.name,
                  relatedMemoryId: conflict.memory.id,
                  reason: decision.reason,
                },
              ],
            });
          } else if (decision.winner === "existing") {
            incomingStatus = "archived";
            updatedExistingConflicts = updatedExistingConflicts.filter(
              (cid) => cid !== stored.id,
            );
            await this.store.update(stored.id, {
              status: incomingStatus,
              conflictsWith: (stored.conflictsWith ?? []).filter(
                (cid) => cid !== conflict.memory.id,
              ),
              history: [
                ...(stored.history ?? []),
                {
                  event: "archived",
                  at: timestamp,
                  version: 2,
                  fromStatus: "active",
                  toStatus: "archived",
                  strategy: this.conflictResolver.name,
                  relatedMemoryId: conflict.memory.id,
                  reason: decision.reason,
                },
              ],
            });
          }
        }

        const updatedExisting = await this.store.update(conflict.memory.id, {
          status: existingStatus,
          version: nextVersion,
          ...(existingStatus === "superseded"
            ? { supersededBy: stored.id, validUntil: timestamp }
            : {}),
          conflictsWith: updatedExistingConflicts,
          history: existingHist,
        });

        if (updatedExisting) {
          const idx = activeInExactScope.findIndex(
            (m) => m.id === updatedExisting.id,
          );
          if (idx >= 0) {
            activeInExactScope[idx] = updatedExisting;
          }
          const existingKey = normalizeContent(updatedExisting.content);
          if (existingKey) {
            existingByNormalized.set(existingKey, updatedExisting);
          }
        }

        await this.emitTrace<"lifecycle", LifecycleTracePayload>(
          "lifecycle",
          `Flagged conflict between ${conflict.memory.id} and ${stored.id} (${conflict.slot}).${resolvedNote}`,
          0,
          {
            memoryId: conflict.memory.id,
            event: "conflicted",
            reason: conflictEntry.reason + resolvedNote,
            version: nextVersion,
            relatedMemoryId: stored.id,
          },
          hookInput.scope,
          hookInput.correlationId,
        );
      }

      finalTraceCandidates.push({
        ...baseTrace,
        content: stored.content,
        type: stored.type,
        importance: stored.importance,
        confidence: stored.confidence,
        decision: "store",
        reason:
          conflictIds.length > 0
            ? `${baseTrace?.reason ?? "Accepted and stored as memory."} Flagged conflict with ${conflictIds.join(", ")}.`
            : (baseTrace?.reason ?? "Accepted and stored as memory."),
        memoryId: stored.id,
        lifecycleEvent: conflictIds.length > 0 ? "conflicted" : "created",
        ...(conflictIds.length > 0
          ? { conflictWithMemoryIds: conflictIds }
          : {}),
        metadata: stored.metadata,
      });
    };

    for (const traceEntry of formation.trace.candidates) {
      if (traceEntry.decision === "skip") {
        finalTraceCandidates.push({ ...traceEntry });
        continue;
      }

      const candidate = formation.candidates[candidateIndex];
      if (!candidate) {
        finalTraceCandidates.push({
          ...traceEntry,
          decision: "skip",
          reason: "Accepted trace entry had no corresponding candidate.",
        });
        continue;
      }

      candidateIndex += 1;
      await processAcceptedCandidate(candidate, traceEntry);
    }

    while (candidateIndex < formation.candidates.length) {
      const candidate = formation.candidates[candidateIndex];
      candidateIndex += 1;
      if (candidate) {
        await processAcceptedCandidate(candidate);
      }
    }

    const acceptedCount = finalTraceCandidates.filter(
      (c) => c.decision === "store",
    ).length;

    const durationMs = performance.now() - startedAt;
    const reinforcedCount = finalTraceCandidates.filter(
      (c) => c.lifecycleEvent === "reinforced",
    ).length;
    const conflictCount = finalTraceCandidates.filter(
      (c) => (c.conflictWithMemoryIds?.length ?? 0) > 0,
    ).length;
    const indexedCount = createdMemories.filter(
      (m) => Array.isArray(m.embedding) && m.embedding.length > 0,
    ).length;
    const stages: PipelineStageTrace[] = [
      {
        name: "Input",
        durationMs: 0,
        inputCount: 1,
        outputCount: 1,
        summary: wasRedacted ? "Input redacted via redactor hook." : "Raw input accepted.",
      },
      {
        name: "Extraction",
        durationMs: formation.trace.durationMs,
        inputCount: 1,
        outputCount: finalTraceCandidates.length,
        summary: `Extracted ${finalTraceCandidates.length} candidate(s) via ${this.former.name}.`,
      },
      {
        name: "Classification",
        durationMs: 0,
        inputCount: finalTraceCandidates.length,
        outputCount: finalTraceCandidates.filter((c) => Boolean(c.type)).length,
        summary: `Typed ${finalTraceCandidates.filter((c) => Boolean(c.type)).length} candidate(s).`,
      },
      {
        name: "Deduplication",
        durationMs: 0,
        inputCount: finalTraceCandidates.length,
        outputCount: finalTraceCandidates.length - reinforcedCount,
        summary:
          reinforcedCount > 0
            ? `Reinforced ${reinforcedCount} duplicate(s) via ${this.deduplicator?.name ?? "exact-hash"}.`
            : `Checked via ${this.deduplicator?.name ?? "exact-hash"}; 0 duplicates.`,
      },
      {
        name: "Conflict Detection",
        durationMs: 0,
        inputCount: acceptedCount,
        outputCount: conflictCount,
        summary:
          conflictCount > 0
            ? `Flagged ${conflictCount} conflict(s)${this.conflictResolver ? ` (resolved via ${this.conflictResolver.name})` : ""}.`
            : "0 conflicts detected.",
      },
      {
        name: "Storage",
        durationMs: 0,
        inputCount: acceptedCount,
        outputCount: createdMemories.length,
        summary: `Persisted ${createdMemories.length} new memory record(s).`,
      },
      {
        name: "Indexing",
        durationMs: 0,
        inputCount: createdMemories.length,
        outputCount: indexedCount,
        summary: this.embedder
          ? `Indexed ${indexedCount} embedding vector(s).`
          : "No embedder configured (lexical index only).",
      },
    ];

    const trace: FormationTrace = {
      input: sanitizedInput.content,
      candidateCount: finalTraceCandidates.length,
      acceptedCount,
      skippedCount: finalTraceCandidates.length - acceptedCount,
      candidates: finalTraceCandidates,
      stages,
      errors: [],
      deduplicationStrategy: this.deduplicator?.name ?? "exact-hash",
      deduplicationConfig: this.deduplicator?.config ?? {},
      durationMs,
    };

    await this.emitTrace<"formation", FormationTrace>(
      "formation",
      `Formed ${acceptedCount} memory(ies), skipped ${trace.skippedCount}.`,
      durationMs,
      trace,
      hookInput.scope,
      hookInput.correlationId,
    );

    const rememberResult: RememberResult = {
      memories: createdMemories,
      trace,
    };

    if (this.hooks?.afterRemember) {
      await this.hooks.afterRemember({
        memories: createdMemories,
        scope: hookInput.scope,
      });
    }

    if (hookInput.idempotencyKey) {
      this.idempotencyCache.set(hookInput.idempotencyKey, rememberResult);
    }

    return rememberResult;
  }

  async recall(query: RetrievalQuery): Promise<RetrievalResult> {
    const processedQuery = normalizeQueryText(query.query);
    if (this.retriever && !this.searcher && !this.ranker) {
      const result = await this.retriever.retrieve(query);
      result.trace.originalQuery = query.query;
      result.trace.processedQuery = processedQuery;
      result.trace.errors = result.trace.errors ?? [];
      result.trace.stages = result.trace.stages ?? [
        {
          name: "Query",
          durationMs: 0,
          inputCount: 1,
          outputCount: 1,
          summary: `Original query: "${query.query}"`,
        },
        {
          name: "Query Processing",
          durationMs: 0,
          inputCount: 1,
          outputCount: 1,
          summary: `Normalized to "${processedQuery}".`,
        },
        {
          name: "Candidate Generation",
          durationMs: 0,
          inputCount: result.trace.candidateCount,
          outputCount: result.trace.candidateCount,
          summary: `${result.trace.candidateCount} scoped candidate(s).`,
        },
        {
          name: "Retrieval",
          durationMs: result.trace.durationMs,
          inputCount: result.trace.candidateCount,
          outputCount: result.trace.candidates.length,
          summary: `Scored via ${result.trace.strategy ?? "retriever"}.`,
        },
        {
          name: "Ranking",
          durationMs: 0,
          inputCount: result.trace.candidates.length,
          outputCount: result.trace.candidates.length,
          summary: result.trace.reranked ? "Reranked candidates." : "Sorted by finalScore.",
        },
        {
          name: "Filtering",
          durationMs: 0,
          inputCount: result.trace.candidates.length,
          outputCount: result.trace.selectedCount,
          summary: `Selected ${result.trace.selectedCount}, rejected ${Math.max(0, result.trace.candidates.length - result.trace.selectedCount)}.`,
        },
        {
          name: "Context Assembly",
          durationMs: 0,
          inputCount: result.trace.selectedCount,
          outputCount: result.trace.selectedCount,
          summary: "Ready for context builder / ContextEngine.",
        },
      ];
      await this.emitTrace(
        "retrieval",
        `Recalled ${result.trace.selectedCount} of ${result.trace.candidateCount} candidate(s) for "${query.query}".`,
        result.trace.durationMs,
        result.trace,
        query.scope,
      );
      return result;
    }

    const totalStart = performance.now();
    const now = this.now();
    const asOf = query.asOf ?? now;
    const limit = query.limit ?? 5;
    const ctx: StrategyContext = {
      now,
      scope: query.scope,
      limit,
      embedder: this.embedder,
    };

    const allInScope = await this.listAcrossScopes(query.scope, query.scopes);
    const temporallyValid = allInScope.filter((m) => {
      const fromOk = !m.validFrom || m.validFrom.getTime() <= asOf.getTime();
      const untilOk = !m.validUntil || m.validUntil.getTime() > asOf.getTime();
      const ttlOk = !m.expiresAt || m.expiresAt.getTime() > asOf.getTime();
      return fromOk && untilOk && ttlOk;
    });
    const active = query.includeInactive
      ? temporallyValid
      : temporallyValid.filter((m) =>
          RECALLABLE_STATUSES.has(m.status ?? "active"),
        );

    const pipeline: StrategyStageTrace[] = [];

    // 1. Search stage (+ beforeSearch / afterSearch hooks)
    const searchInput = this.hooks?.beforeSearch
      ? ((await this.hooks.beforeSearch({
          query: query.query,
          memories: active,
          scope: query.scope,
        })) ?? active)
      : active;

    const searchStart = performance.now();
    let searchHits: SearchHit[];
    if (this.searcher) {
      searchHits = await this.searcher.search(query.query, searchInput, ctx);
    } else if (this.retriever) {
      const base = await this.retriever.retrieve({
        ...query,
        limit: searchInput.length || 1,
      });
      const byId = new Map(base.trace.candidates.map((c) => [c.memoryId, c]));
      searchHits = searchInput.map((memory) => {
        const cand = byId.get(memory.id);
        return {
          memory,
          score: cand?.finalScore ?? 0,
          keywordScore: cand?.relevanceScore ?? 0,
          semanticScore: cand?.semanticScore ?? 0,
          reason: cand?.reason,
        };
      });
    } else {
      searchHits = searchInput.map((memory) => ({
        memory,
        score: memory.importance,
        reason: "Default importance pass-through.",
      }));
    }
    if (this.hooks?.afterSearch) {
      searchHits =
        (await this.hooks.afterSearch({
          query: query.query,
          hits: searchHits,
          scope: query.scope,
        })) ?? searchHits;
    }

    pipeline.push({
      stage: "search",
      strategy: this.searcher?.name ?? "retriever-passthrough",
      config: this.searcher?.config ?? {},
      inputCount: searchInput.length,
      selectedIds: searchHits.map((h) => h.memory.id),
      rejectedIds: searchInput
        .filter((m) => !searchHits.some((h) => h.memory.id === m.id))
        .map((m) => m.id),
      scores: searchHits.map((h) => ({
        memoryId: h.memory.id,
        score: h.score,
        reason: h.reason,
      })),
      durationMs: performance.now() - searchStart,
      output: { hitCount: searchHits.length },
    });

    // 2. Ranking stage (+ beforeRank / afterRank hooks)
    const rankInput = this.hooks?.beforeRank
      ? ((await this.hooks.beforeRank({
          query: query.query,
          hits: searchHits,
          scope: query.scope,
        })) ?? searchHits)
      : searchHits;

    const rankStart = performance.now();
    let rankedHits: RankedHit[];
    if (this.ranker) {
      rankedHits = await this.ranker.rank(rankInput, query.query, ctx);
    } else {
      rankedHits = [...rankInput]
        .sort((a, b) => b.score - a.score)
        .map((h) => ({ ...h, preRankScore: h.score }));
    }
    if (this.hooks?.afterRank) {
      rankedHits =
        (await this.hooks.afterRank({
          query: query.query,
          hits: rankedHits,
          scope: query.scope,
        })) ?? rankedHits;
    }

    pipeline.push({
      stage: "ranking",
      strategy: this.ranker?.name ?? "score-sort",
      config: this.ranker?.config ?? {},
      inputCount: rankInput.length,
      selectedIds: rankedHits.map((h) => h.memory.id),
      rejectedIds: [],
      scores: rankedHits.map((h) => ({
        memoryId: h.memory.id,
        score: h.score,
        reason: h.reason,
      })),
      durationMs: performance.now() - rankStart,
      output: { rankedCount: rankedHits.length },
    });

    // 3. Retrieval / selection stage (+ beforeRetrieve / afterRetrieve hooks)
    const retrieveInput = this.hooks?.beforeRetrieve
      ? ((await this.hooks.beforeRetrieve({
          query: query.query,
          hits: rankedHits,
          limit,
          scope: query.scope,
        })) ?? rankedHits)
      : rankedHits;

    const selectStart = performance.now();
    let selected: RankedHit[];
    let rejected: Array<{ hit: RankedHit; reason: string }>;
    if (this.selectionStrategy) {
      const sel = await this.selectionStrategy.select(
        retrieveInput,
        query.query,
        limit,
        ctx,
      );
      selected = sel.selected;
      rejected = sel.rejected;
    } else {
      selected = retrieveInput.slice(0, limit);
      rejected = retrieveInput.slice(limit).map((hit) => ({
        hit,
        reason: `Excluded by retrieval limit (${limit}).`,
      }));
    }
    if (this.hooks?.afterRetrieve) {
      await this.hooks.afterRetrieve({
        query: query.query,
        selected,
        rejected,
        scope: query.scope,
      });
    }

    const responsibleStrategy = `${this.searcher?.name ?? "passthrough"} → ${this.ranker?.name ?? "sort"} → ${this.selectionStrategy?.name ?? "top-k"}`;

    pipeline.push({
      stage: "retrieval",
      strategy: this.selectionStrategy?.name ?? "top-k",
      config: this.selectionStrategy?.config ?? { limit },
      inputCount: retrieveInput.length,
      selectedIds: selected.map((h) => h.memory.id),
      rejectedIds: rejected.map((r) => r.hit.memory.id),
      scores: [
        ...selected.map((h) => ({
          memoryId: h.memory.id,
          score: h.score,
          reason: h.reason,
        })),
        ...rejected.map((r) => ({
          memoryId: r.hit.memory.id,
          score: r.hit.score,
          reason: r.reason,
        })),
      ],
      durationMs: performance.now() - selectStart,
      output: { selectedCount: selected.length, rejectedCount: rejected.length },
    });

    const selectedSet = new Set(selected.map((h) => h.memory.id));
    const rejectedReasonById = new Map(
      rejected.map((r) => [r.hit.memory.id, r.reason]),
    );
    const orderedAll = [...selected, ...rejected.map((r) => r.hit)];

    const candidates: RetrievalCandidateTrace[] = orderedAll.map((hit, idx) => {
      const isSelected = selectedSet.has(hit.memory.id);
      return {
        memoryId: hit.memory.id,
        content: hit.memory.content,
        memoryType: hit.memory.type,
        status: hit.memory.status ?? "active",
        rank: idx + 1,
        relevanceScore: hit.keywordScore ?? hit.score,
        semanticScore: hit.semanticScore,
        importanceScore: hit.memory.importance,
        recencyScore: hit.signals?.recency ?? 1,
        confidenceScore: hit.memory.confidence,
        preRerankScore: hit.preRankScore,
        rerankScore: hit.score,
        rerankAdjustment:
          hit.preRankScore !== undefined ? hit.score - hit.preRankScore : 0,
        strategy: responsibleStrategy,
        finalScore: hit.score,
        selected: isSelected,
        reason: isSelected
          ? (hit.reason ?? "Selected by strategy pipeline.")
          : (rejectedReasonById.get(hit.memory.id) ??
            "Excluded by selection strategy."),
      };
    });

    const totalDurationMs = performance.now() - totalStart;
    const stages: PipelineStageTrace[] = [
      {
        name: "Query",
        durationMs: 0,
        inputCount: 1,
        outputCount: 1,
        summary: `Original query: "${query.query}"`,
      },
      {
        name: "Query Processing",
        durationMs: 0,
        inputCount: 1,
        outputCount: 1,
        summary: `Normalized to "${processedQuery}".`,
      },
      {
        name: "Candidate Generation",
        durationMs: 0,
        inputCount: allInScope.length,
        outputCount: active.length,
        summary: `${allInScope.length} in scope → ${temporallyValid.length} temporally valid → ${active.length} recallable.`,
      },
      {
        name: "Retrieval",
        durationMs: pipeline[0]?.durationMs ?? 0,
        inputCount: active.length,
        outputCount: searchHits.length,
        summary: `Search via ${this.searcher?.name ?? "passthrough"} returned ${searchHits.length} hit(s).`,
      },
      {
        name: "Ranking",
        durationMs: pipeline[1]?.durationMs ?? 0,
        inputCount: searchHits.length,
        outputCount: rankedHits.length,
        summary: `Ranked via ${this.ranker?.name ?? "score-sort"}.`,
      },
      {
        name: "Filtering",
        durationMs: pipeline[2]?.durationMs ?? 0,
        inputCount: rankedHits.length,
        outputCount: selected.length,
        summary: `Selected ${selected.length}, rejected ${rejected.length} via ${this.selectionStrategy?.name ?? "top-k"}.`,
      },
      {
        name: "Context Assembly",
        durationMs: 0,
        inputCount: selected.length,
        outputCount: selected.length,
        summary: "Ready for selectContext() / ContextEngine.",
      },
    ];

    const trace: RetrievalTrace = {
      query: query.query,
      originalQuery: query.query,
      processedQuery,
      strategy: query.strategy ?? "hybrid",
      asOf,
      reranked: Boolean(this.ranker),
      stageSummary: {
        total: allInScope.length,
        temporallyValid: temporallyValid.length,
        active: active.length,
        selected: selected.length,
      },
      candidateCount: active.length,
      selectedCount: selected.length,
      candidates,
      stages,
      pipeline,
      errors: [],
      durationMs: totalDurationMs,
    };

    await this.emitTrace(
      "retrieval",
      `Pipeline recalled ${selected.length}/${active.length} using ${responsibleStrategy}.`,
      trace.durationMs,
      trace,
      query.scope,
    );

    return {
      memories: selected.map((h) => h.memory),
      trace,
    };
  }

  async consolidate(
    scope: MemoryScope,
    options: { dryRun?: boolean; correlationId?: string } = {},
  ): Promise<{ plan: ConsolidationPlan; trace: StrategyStageTrace }> {
    if (!this.consolidator) {
      throw new CortexConfigError(
        "No consolidator strategy configured on Cortex.",
      );
    }
    const start = performance.now();
    const rawMemories = await this.listAcrossScopes(scope);
    const memories = this.hooks?.beforeConsolidate
      ? ((await this.hooks.beforeConsolidate({
          scope,
          memories: rawMemories,
        })) ?? rawMemories)
      : rawMemories;

    const plan = await this.consolidator.consolidate(memories, {
      now: this.now(),
      scope,
      embedder: this.embedder,
    });

    if (options.dryRun === false) {
      const at = this.now();
      for (const group of plan.groups) {
        const mergedIds = group.merged.map((m) => m.id);
        let mergedFrom = group.primary.mergedFrom;
        for (const mid of mergedIds) {
          mergedFrom = appendUnique(mergedFrom, mid);
        }
        const prevPrimaryStatus = group.primary.status ?? "active";
        await this.store.update(group.primary.id, {
          status: "consolidated",
          version: (group.primary.version ?? 1) + 1,
          mergedFrom,
          history: [
            ...(group.primary.history ?? []),
            {
              event: "consolidated",
              at,
              version: (group.primary.version ?? 1) + 1,
              fromStatus: prevPrimaryStatus,
              toStatus: "consolidated",
              strategy: this.consolidator.name,
              reason: group.reason,
            },
          ],
          updatedAt: at,
        });
        for (const other of group.merged) {
          const prevStatus = other.status ?? "active";
          await this.store.update(other.id, {
            status: "superseded",
            supersededBy: group.primary.id,
            validUntil: at,
            history: [
              ...(other.history ?? []),
              {
                event: "merged",
                at,
                version: (other.version ?? 1) + 1,
                fromStatus: prevStatus,
                toStatus: "superseded",
                strategy: this.consolidator.name,
                relatedMemoryId: group.primary.id,
                reason: `Consolidated into ${group.primary.id}.`,
              },
            ],
            updatedAt: at,
          });
        }
      }
    }

    if (this.hooks?.afterConsolidate) {
      await this.hooks.afterConsolidate({ scope, plan });
    }

    const trace: StrategyStageTrace = {
      stage: "consolidation",
      strategy: this.consolidator.name,
      config: this.consolidator.config ?? {},
      inputCount: memories.length,
      selectedIds: plan.groups.map((g) => g.primary.id),
      rejectedIds: plan.groups.flatMap((g) => g.merged.map((m) => m.id)),
      scores: plan.groups.map((g) => ({
        memoryId: g.primary.id,
        score: g.similarity,
        reason: g.reason,
      })),
      durationMs: performance.now() - start,
      output: {
        groupCount: plan.groups.length,
        mergedCount: plan.groups.reduce((s, g) => s + g.merged.length, 0),
        dryRun: options.dryRun !== false,
      },
    };

    await this.emitTrace(
      "consolidation",
      plan.reason,
      trace.durationMs,
      { plan, strategyTrace: trace },
      scope,
      options.correlationId,
    );

    return { plan, trace };
  }

  async forgetStale(
    scope: MemoryScope,
    options: { dryRun?: boolean; correlationId?: string } = {},
  ): Promise<{ decisions: ForgettingDecision[]; trace: StrategyStageTrace }> {
    if (!this.forgetter) {
      throw new CortexConfigError("No forgetter strategy configured on Cortex.");
    }
    const start = performance.now();
    const memories = await this.listAcrossScopes(scope);
    const decisions = await this.forgetter.evaluate(memories, {
      now: this.now(),
      scope,
      embedder: this.embedder,
    });

    if (options.dryRun === false) {
      const at = this.now();
      for (const decision of decisions) {
        if (decision.action === "keep") continue;
        const prevStatus = decision.memory.status ?? "active";
        const nextStatus: MemoryStatus =
          decision.action === "expire"
            ? "expired"
            : decision.action === "decay"
              ? "decayed"
              : "archived";
        await this.store.update(decision.memory.id, {
          status: nextStatus,
          strength: decision.strength,
          history: [
            ...(decision.memory.history ?? []),
            {
              event:
                decision.action === "expire"
                  ? "expired"
                  : decision.action === "decay"
                    ? "decayed"
                    : "archived",
              at,
              version: (decision.memory.version ?? 1) + 1,
              fromStatus: prevStatus,
              toStatus: nextStatus,
              strategy: this.forgetter.name,
              reason: decision.reason,
            },
          ],
          updatedAt: at,
        });
      }
    }

    const trace: StrategyStageTrace = {
      stage: "forgetting",
      strategy: this.forgetter.name,
      config: this.forgetter.config ?? {},
      inputCount: memories.length,
      selectedIds: decisions
        .filter((d) => d.action === "keep")
        .map((d) => d.memory.id),
      rejectedIds: decisions
        .filter((d) => d.action !== "keep")
        .map((d) => d.memory.id),
      scores: decisions.map((d) => ({
        memoryId: d.memory.id,
        score: d.strength,
        reason: d.reason,
      })),
      durationMs: performance.now() - start,
      output: {
        kept: decisions.filter((d) => d.action === "keep").length,
        decayed: decisions.filter((d) => d.action === "decay").length,
        archived: decisions.filter((d) => d.action === "archive").length,
        expired: decisions.filter((d) => d.action === "expire").length,
        dryRun: options.dryRun !== false,
      },
    };

    await this.emitTrace(
      "decay",
      `Forgetting (${this.forgetter.name}): kept ${decisions.filter((d) => d.action === "keep").length}, flagged ${decisions.filter((d) => d.action !== "keep").length}.`,
      trace.durationMs,
      { decisions, strategyTrace: trace },
      scope,
      options.correlationId,
    );

    return { decisions, trace };
  }

  async selectContext(
    query: string,
    memories: Memory[],
    tokenBudget: number,
    options: { scope?: MemoryScope; correlationId?: string } = {},
  ): Promise<ContextSelectionResult & { trace: StrategyStageTrace }> {
    const start = performance.now();
    const hits: RankedHit[] = memories.map((memory) => ({
      memory,
      score: memory.importance,
    }));

    let result: ContextSelectionResult;
    if (this.contextSelector) {
      result = await this.contextSelector.select(query, hits, tokenBudget, {
        now: this.now(),
        scope: options.scope,
        embedder: this.embedder,
      });
    } else {
      const selected: RankedHit[] = [];
      const dropped: ContextSelectionResult["dropped"] = [];
      let tokensUsed = 0;
      for (const hit of hits) {
        const tokens = roughTokens(hit.memory.content);
        if (tokensUsed + tokens <= tokenBudget) {
          selected.push(hit);
          tokensUsed += tokens;
        } else {
          dropped.push({
            hit,
            tokens,
            reason: `Exceeds token budget (${tokenBudget}).`,
          });
        }
      }
      result = { selected, dropped, tokensUsed, tokenBudget };
    }

    const trace: StrategyStageTrace = {
      stage: "context_selection",
      strategy: this.contextSelector?.name ?? "token-budget-default",
      config: this.contextSelector?.config ?? { tokenBudget },
      inputCount: memories.length,
      selectedIds: result.selected.map((h) => h.memory.id),
      rejectedIds: result.dropped.map((d) => d.hit.memory.id),
      scores: result.selected.map((h) => ({
        memoryId: h.memory.id,
        score: h.score,
        reason: h.reason,
      })),
      durationMs: performance.now() - start,
      tokenUsage: result.tokensUsed,
      output: {
        tokensUsed: result.tokensUsed,
        tokenBudget: result.tokenBudget,
        selectedCount: result.selected.length,
        droppedCount: result.dropped.length,
      },
    };

    await this.emitTrace(
      "context",
      `Context selection (${trace.strategy}): ${result.selected.length}/${memories.length} items, ${result.tokensUsed}/${tokenBudget} tok.`,
      trace.durationMs,
      { result, strategyTrace: trace },
      options.scope,
      options.correlationId,
    );

    return { ...result, trace };
  }

  async forget(memoryId: string): Promise<boolean> {
    const startedAt = performance.now();
    const existing = await this.store.get(memoryId);
    const deleted = await this.store.delete(memoryId);

    await this.emitTrace<"storage", StorageTracePayload>(
      "storage",
      deleted
        ? `Deleted memory ${memoryId}.`
        : `Delete attempted for missing memory ${memoryId}.`,
      performance.now() - startedAt,
      {
        operation: "delete",
        memoryId,
        ok: deleted,
        reason: deleted
          ? "Removed from storage."
          : "Memory ID not found in storage.",
      },
      existing?.scope,
    );

    return deleted;
  }
}
