import type {
  FormationCandidateTrace,
  FormationTrace,
  MemoryCandidate,
  MemoryFormer,
  MemoryInput,
} from "../formation";
import type {
  LifecycleTracePayload,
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
  ConsolidationPlan,
  ConsolidationStrategy,
  ContextSelectionResult,
  ContextSelectionStrategy,
  DeduplicationStrategy,
  ForgettingDecision,
  ForgettingStrategy,
  RankedHit,
  RankingStrategy,
  SearchHit,
  SearchStrategy,
  SelectionStrategy,
  StrategyContext,
  StrategyStageTrace,
} from "../strategies";
import { detectConflicts } from "./conflict-detector";
import { CortexConfigError } from "./resilience";

export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever?: Retriever | SelectionStrategy;
  searcher?: SearchStrategy;
  ranker?: RankingStrategy;
  deduplicator?: DeduplicationStrategy;
  consolidator?: ConsolidationStrategy;
  forgetter?: ForgettingStrategy;
  contextSelector?: ContextSelectionStrategy;
  embedder?: EmbeddingProvider;
  traceStore?: TraceStore;
  redactor?: (text: string) => string;
  defaultTtlMs?: number;
  idGenerator?: () => string;
  now?: () => Date;
}

function isFullRetriever(
  value: Retriever | SelectionStrategy | undefined,
): value is Retriever {
  return Boolean(value && "retrieve" in value && typeof value.retrieve === "function");
}

function roughTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export interface RememberResult {
  memories: Memory[];
  trace: FormationTrace;
}

export type RecallResult = RetrievalResult;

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
  private readonly consolidator?: ConsolidationStrategy;
  private readonly forgetter?: ForgettingStrategy;
  private readonly contextSelector?: ContextSelectionStrategy;
  private readonly embedder?: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly redactor?: (text: string) => string;
  private readonly defaultTtlMs?: number;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;
  private readonly idempotencyCache = new Map<string, RememberResult>();

  constructor(options: CortexOptions) {
    if (
      !options ||
      !options.store ||
      !options.former ||
      (!options.retriever && !options.searcher)
    ) {
      throw new CortexConfigError(
        "Cortex requires store, former, and either retriever or searcher.",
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
    }
    this.searcher = options.searcher;
    this.ranker = options.ranker;
    this.deduplicator = options.deduplicator;
    this.consolidator = options.consolidator;
    this.forgetter = options.forgetter;
    this.contextSelector = options.contextSelector;
    this.embedder = options.embedder;
    this.traceStore = options.traceStore;
    this.redactor = options.redactor;
    this.defaultTtlMs = options.defaultTtlMs;
    this.idGenerator = options.idGenerator ?? defaultIdGenerator;
    this.now = options.now ?? (() => new Date());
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

  async remember(input: MemoryInput): Promise<RememberResult> {
    if (input.idempotencyKey) {
      const cached = this.idempotencyCache.get(input.idempotencyKey);
      if (cached) {
        return cached;
      }
    }

    const startedAt = performance.now();
    const rawContent = input.content;
    const redactedContent = this.redactor
      ? this.redactor(rawContent)
      : rawContent;
    const wasRedacted = redactedContent !== rawContent;
    const sanitizedInput: MemoryInput = wasRedacted
      ? { ...input, content: redactedContent }
      : input;

    const formation = await this.former.form(sanitizedInput);
    const existingInScope = await this.store.list({
      namespace: input.scope.namespace,
      userId: input.scope.userId,
      agentId: input.scope.agentId,
      sessionId: input.scope.sessionId,
    });

    const activeInExactScope = existingInScope.filter(
      (memory) =>
        scopesEqual(memory.scope, input.scope) &&
        (memory.status ?? "active") === "active",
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
          { now: this.now(), scope: input.scope, embedder: this.embedder },
        );
        if (dupMatch) {
          existing = dupMatch.memory;
          dedupReason = `${this.deduplicator.name}: ${dupMatch.reason}`;
        }
      }

      if (existing) {
        const at = this.now();
        const nextVersion = (existing.version ?? 1) + 1;
        const nextReinforcement = (existing.reinforcementCount ?? 0) + 1;
        const entry: MemoryHistoryEntry = {
          event: "reinforced",
          at,
          version: nextVersion,
          reason:
            dedupReason ??
            "Matching statement observed again in the same scope.",
        };

        const updated = await this.store.update(existing.id, {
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
          `Reinforced memory ${existing.id} (count ${nextReinforcement}).`,
          0,
          {
            memoryId: existing.id,
            event: "reinforced",
            reason: entry.reason,
            version: nextVersion,
          },
          input.scope,
          input.correlationId,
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
          metadata: mergeMetadata(input.metadata, candidate.metadata),
        });
        return;
      }

      const conflicts = detectConflicts(content, activeInExactScope);
      const timestamp = this.now();
      const metadata = mergeMetadata(input.metadata, candidate.metadata);
      const newId = this.idGenerator();

      const history: MemoryHistoryEntry[] = [
        {
          event: "created",
          at: timestamp,
          version: 1,
          nextContent: content,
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

      const ttlMs = input.ttlMs ?? this.defaultTtlMs;
      const expiresAt =
        ttlMs !== undefined && Number.isFinite(ttlMs) && ttlMs > 0
          ? new Date(timestamp.getTime() + ttlMs)
          : undefined;

      const memory: Memory = {
        id: newId,
        content,
        type: candidate.type,
        scope: { ...input.scope },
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
          source: input.source ?? "conversation",
          createdBy: input.createdBy ?? this.former.name ?? "formation",
          ...(input.interactionId !== undefined
            ? { interactionId: input.interactionId }
            : {}),
          ...(input.messageId !== undefined
            ? { messageId: input.messageId }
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
        input.correlationId,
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

        const updatedExisting = await this.store.update(conflict.memory.id, {
          version: nextVersion,
          conflictsWith: appendUnique(conflict.memory.conflictsWith, stored.id),
          history: [...(conflict.memory.history ?? []), conflictEntry],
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
          `Flagged conflict between ${conflict.memory.id} and ${stored.id} (${conflict.slot}).`,
          0,
          {
            memoryId: conflict.memory.id,
            event: "conflicted",
            reason: conflictEntry.reason,
            version: nextVersion,
            relatedMemoryId: stored.id,
          },
          input.scope,
          input.correlationId,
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

    const trace: FormationTrace = {
      input: sanitizedInput.content,
      candidateCount: finalTraceCandidates.length,
      acceptedCount,
      skippedCount: finalTraceCandidates.length - acceptedCount,
      candidates: finalTraceCandidates,
      deduplicationStrategy: this.deduplicator?.name ?? "exact-hash",
      deduplicationConfig: this.deduplicator?.config ?? {},
      durationMs,
    };

    await this.emitTrace<"formation", FormationTrace>(
      "formation",
      `Formed ${acceptedCount} memory(ies), skipped ${trace.skippedCount}.`,
      durationMs,
      trace,
      input.scope,
      input.correlationId,
    );

    const rememberResult: RememberResult = {
      memories: createdMemories,
      trace,
    };

    if (input.idempotencyKey) {
      this.idempotencyCache.set(input.idempotencyKey, rememberResult);
    }

    return rememberResult;
  }

  async recall(query: RetrievalQuery): Promise<RetrievalResult> {
    // Backwards-compatible full Retriever fast-path when no custom searcher/ranker overrides it
    if (this.retriever && !this.searcher && !this.ranker) {
      const result = await this.retriever.retrieve(query);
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

    const allInScope = await this.store.list({
      namespace: query.scope.namespace,
      userId: query.scope.userId,
      agentId: query.scope.agentId,
      sessionId: query.scope.sessionId,
    });
    const temporallyValid = allInScope.filter((m) => {
      const fromOk = !m.validFrom || m.validFrom.getTime() <= asOf.getTime();
      const untilOk = !m.validUntil || m.validUntil.getTime() > asOf.getTime();
      const ttlOk = !m.expiresAt || m.expiresAt.getTime() > asOf.getTime();
      return fromOk && untilOk && ttlOk;
    });
    const active = temporallyValid.filter((m) => (m.status ?? "active") === "active");

    const pipeline: StrategyStageTrace[] = [];

    // 1. Search stage
    const searchStart = performance.now();
    let searchHits: SearchHit[];
    if (this.searcher) {
      searchHits = await this.searcher.search(query.query, active, ctx);
    } else if (this.retriever) {
      const base = await this.retriever.retrieve({ ...query, limit: active.length || 1 });
      const byId = new Map(base.trace.candidates.map((c) => [c.memoryId, c]));
      searchHits = active.map((memory) => {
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
      searchHits = active.map((memory) => ({
        memory,
        score: memory.importance,
        reason: "Default importance pass-through.",
      }));
    }
    pipeline.push({
      stage: "search",
      strategy: this.searcher?.name ?? "retriever-passthrough",
      config: this.searcher?.config ?? {},
      inputCount: active.length,
      selectedIds: searchHits.map((h) => h.memory.id),
      rejectedIds: active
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

    // 2. Ranking stage
    const rankStart = performance.now();
    let rankedHits: RankedHit[];
    if (this.ranker) {
      rankedHits = await this.ranker.rank(searchHits, query.query, ctx);
    } else {
      rankedHits = [...searchHits]
        .sort((a, b) => b.score - a.score)
        .map((h) => ({ ...h, preRankScore: h.score }));
    }
    pipeline.push({
      stage: "ranking",
      strategy: this.ranker?.name ?? "score-sort",
      config: this.ranker?.config ?? {},
      inputCount: searchHits.length,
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

    // 3. Retrieval / selection stage
    const selectStart = performance.now();
    let selected: RankedHit[];
    let rejected: Array<{ hit: RankedHit; reason: string }>;
    if (this.selectionStrategy) {
      const sel = await this.selectionStrategy.select(
        rankedHits,
        query.query,
        limit,
        ctx,
      );
      selected = sel.selected;
      rejected = sel.rejected;
    } else {
      selected = rankedHits.slice(0, limit);
      rejected = rankedHits.slice(limit).map((hit) => ({
        hit,
        reason: `Excluded by retrieval limit (${limit}).`,
      }));
    }
    pipeline.push({
      stage: "retrieval",
      strategy: this.selectionStrategy?.name ?? "top-k",
      config: this.selectionStrategy?.config ?? { limit },
      inputCount: rankedHits.length,
      selectedIds: selected.map((h) => h.memory.id),
      rejectedIds: rejected.map((r) => r.hit.memory.id),
      scores: [
        ...selected.map((h) => ({ memoryId: h.memory.id, score: h.score, reason: h.reason })),
        ...rejected.map((r) => ({ memoryId: r.hit.memory.id, score: r.hit.score, reason: r.reason })),
      ],
      durationMs: performance.now() - selectStart,
      output: { selectedCount: selected.length, rejectedCount: rejected.length },
    });

    const selectedSet = new Set(selected.map((h) => h.memory.id));
    const rejectedReasonById = new Map(
      rejected.map((r) => [r.hit.memory.id, r.reason]),
    );
    const orderedAll = [
      ...selected,
      ...rejected.map((r) => r.hit),
    ];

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
        rerankAdjustment:
          hit.preRankScore !== undefined ? hit.score - hit.preRankScore : 0,
        finalScore: hit.score,
        selected: isSelected,
        reason: isSelected
          ? (hit.reason ?? "Selected by strategy pipeline.")
          : (rejectedReasonById.get(hit.memory.id) ?? "Excluded by selection strategy."),
      };
    });

    const trace: RetrievalTrace = {
      query: query.query,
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
      pipeline,
      durationMs: performance.now() - totalStart,
    };

    await this.emitTrace(
      "retrieval",
      `Pipeline recalled ${selected.length}/${active.length} using ${this.searcher?.name ?? "passthrough"} → ${this.ranker?.name ?? "sort"} → ${this.selectionStrategy?.name ?? "top-k"}.`,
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
      throw new CortexConfigError("No consolidator strategy configured on Cortex.");
    }
    const start = performance.now();
    const memories = await this.store.list({
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });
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
        await this.store.update(group.primary.id, {
          version: (group.primary.version ?? 1) + 1,
          mergedFrom,
          updatedAt: at,
        });
        for (const other of group.merged) {
          await this.store.update(other.id, {
            status: "superseded",
            supersededBy: group.primary.id,
            validUntil: at,
            updatedAt: at,
          });
        }
      }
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
    const memories = await this.store.list({
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });
    const decisions = await this.forgetter.evaluate(memories, {
      now: this.now(),
      scope,
      embedder: this.embedder,
    });

    if (options.dryRun === false) {
      const at = this.now();
      for (const decision of decisions) {
        if (decision.action === "keep") continue;
        await this.store.update(decision.memory.id, {
          status: decision.action === "expire" ? "expired" : "archived",
          strength: decision.strength,
          updatedAt: at,
        });
      }
    }

    const trace: StrategyStageTrace = {
      stage: "forgetting",
      strategy: this.forgetter.name,
      config: this.forgetter.config ?? {},
      inputCount: memories.length,
      selectedIds: decisions.filter((d) => d.action === "keep").map((d) => d.memory.id),
      rejectedIds: decisions.filter((d) => d.action !== "keep").map((d) => d.memory.id),
      scores: decisions.map((d) => ({
        memoryId: d.memory.id,
        score: d.strength,
        reason: d.reason,
      })),
      durationMs: performance.now() - start,
      output: {
        kept: decisions.filter((d) => d.action === "keep").length,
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
          dropped.push({ hit, tokens, reason: `Exceeds token budget (${tokenBudget}).` });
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
