import type {
  FormationCandidateTrace,
  FormationTrace,
  MemoryCandidate,
  MemoryFormer,
  MemoryInput,
} from "../formation";
import type { Memory, MemoryMetadata, MemoryScope } from "../representation";
import type { RetrievalQuery, RetrievalResult, Retriever } from "../retrieval";
import type { MemoryStore } from "../storage";

export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever: Retriever;
  idGenerator?: () => string;
  now?: () => Date;
}

export interface RememberResult {
  memories: Memory[];
  trace: FormationTrace;
}

export type RecallResult = RetrievalResult;

let fallbackIdCounter = 0;

function defaultIdGenerator(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `mem_${globalThis.crypto.randomUUID()}`;
  }

  fallbackIdCounter += 1;
  return `mem_${Date.now()}_${fallbackIdCounter}`;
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

export class Cortex {
  private readonly store: MemoryStore;
  private readonly former: MemoryFormer;
  private readonly retriever: Retriever;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;

  constructor(options: CortexOptions) {
    this.store = options.store;
    this.former = options.former;
    this.retriever = options.retriever;
    this.idGenerator = options.idGenerator ?? defaultIdGenerator;
    this.now = options.now ?? (() => new Date());
  }

  async remember(input: MemoryInput): Promise<RememberResult> {
    const startedAt = performance.now();

    const formation = await this.former.form(input);
    const existingInScope = await this.store.list({
      userId: input.scope.userId,
      agentId: input.scope.agentId,
      sessionId: input.scope.sessionId,
    });

    const existingByNormalized = new Map<string, string>();
    for (const memory of existingInScope) {
      if (!scopesEqual(memory.scope, input.scope)) {
        continue;
      }

      const key = normalizeContent(memory.content);
      if (key && !existingByNormalized.has(key)) {
        existingByNormalized.set(key, memory.id);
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
      const existingId = normalized
        ? existingByNormalized.get(normalized)
        : undefined;

      if (existingId) {
        finalTraceCandidates.push({
          ...baseTrace,
          content,
          type: candidate.type,
          importance: clamp(candidate.importance),
          confidence: clamp(candidate.confidence),
          decision: "skip",
          reason: `Duplicate of existing memory "${existingId}".`,
          duplicateOfMemoryId: existingId,
          metadata: mergeMetadata(input.metadata, candidate.metadata),
        });
        return;
      }

      const timestamp = this.now();
      const metadata = mergeMetadata(input.metadata, candidate.metadata);

      const memory: Memory = {
        id: this.idGenerator(),
        content,
        type: candidate.type,
        scope: { ...input.scope },
        importance: clamp(candidate.importance),
        confidence: clamp(candidate.confidence),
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

      if (normalized) {
        existingByNormalized.set(normalized, stored.id);
      }

      finalTraceCandidates.push({
        ...baseTrace,
        content: stored.content,
        type: stored.type,
        importance: stored.importance,
        confidence: stored.confidence,
        decision: "store",
        reason: baseTrace?.reason ?? "Accepted and stored as memory.",
        memoryId: stored.id,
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

    const trace: FormationTrace = {
      input: input.content,
      candidateCount: finalTraceCandidates.length,
      acceptedCount,
      skippedCount: finalTraceCandidates.length - acceptedCount,
      candidates: finalTraceCandidates,
      durationMs: performance.now() - startedAt,
    };

    return {
      memories: createdMemories,
      trace,
    };
  }

  async recall(query: RetrievalQuery): Promise<RetrievalResult> {
    return this.retriever.retrieve(query);
  }

  async forget(memoryId: string): Promise<boolean> {
    return this.store.delete(memoryId);
  }
}
