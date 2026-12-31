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
  RetrievalQuery,
  RetrievalResult,
  Retriever,
} from "../retrieval";
import type { MemoryStore } from "../storage";
import { detectConflicts } from "./conflict-detector";
import { CortexConfigError } from "./resilience";

export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever: Retriever;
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
  private readonly retriever: Retriever;
  private readonly embedder?: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly redactor?: (text: string) => string;
  private readonly defaultTtlMs?: number;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;
  private readonly idempotencyCache = new Map<string, RememberResult>();

  constructor(options: CortexOptions) {
    if (!options || !options.store || !options.former || !options.retriever) {
      throw new CortexConfigError(
        "Cortex requires store, former, and retriever instances.",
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
    this.retriever = options.retriever;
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
      const existing = normalized
        ? existingByNormalized.get(normalized)
        : undefined;

      if (existing) {
        const at = this.now();
        const nextVersion = (existing.version ?? 1) + 1;
        const nextReinforcement = (existing.reinforcementCount ?? 0) + 1;
        const entry: MemoryHistoryEntry = {
          event: "reinforced",
          at,
          version: nextVersion,
          reason: "Matching statement observed again in the same scope.",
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

        await this.emitTrace< "lifecycle", LifecycleTracePayload>(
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
          reason: `Duplicate of existing memory "${existing.id}". Reinforced existing record (${nextReinforcement}x).`,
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
