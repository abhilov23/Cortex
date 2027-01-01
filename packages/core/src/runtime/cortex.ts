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
import { CortexConfigError } from "./resilience";

export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever?: Retriever | SelectionStrategy;
  searcher?: SearchStrategy;
  ranker?: RankingStrategy;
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
