import type {
  Memory,
  RetrievalQuery,
  RetrievalResult,
  Retriever,
  RetrievalCandidateTrace,
} from "@cortex/core";

import type { MemoryStore } from "@cortex/storage";

import { lexicalScore } from "./lexical-scorer";
import { recencyScore } from "./recency-scorer";

export class BasicRetriever implements Retriever {
  constructor(private readonly store: MemoryStore) {}

  async retrieve(query: RetrievalQuery): Promise<RetrievalResult> {
    const startedAt = performance.now();

    const candidates = await this.store.list({
      userId: query.scope.userId,
      agentId: query.scope.agentId,
      sessionId: query.scope.sessionId,
    });

    const scored = candidates.map((memory) => {
      return this.scoreMemory(query.query, memory);
    });

    scored.sort((a, b) => b.trace.finalScore - a.trace.finalScore);

    const limit = Math.max(0, query.limit ?? 5);
    const selected = scored.slice(0, limit);

    const selectedIds = new Set(selected.map(({ memory }) => memory.id));

    const traces: RetrievalCandidateTrace[] = scored.map(
      ({ memory, trace }, index) => ({
        ...trace,
        rank: index + 1,
        selected: selectedIds.has(memory.id),
        reason: selectedIds.has(memory.id)
          ? "Selected within retrieval limit."
          : "Excluded by retrieval limit.",
      }),
    );

    return {
      memories: selected.map(({ memory }) => memory),

      trace: {
        query: query.query,
        candidateCount: candidates.length,
        selectedCount: selected.length,
        candidates: traces,
        durationMs: performance.now() - startedAt,
      },
    };
  }

  private scoreMemory(query: string, memory: Memory) {
    const relevance = lexicalScore(query, memory.content);
    const importance = clamp(memory.importance);
    const recency = recencyScore(memory.createdAt);

    const finalScore = relevance * 0.6 + importance * 0.25 + recency * 0.15;

    return {
      memory,

      trace: {
        memoryId: memory.id,
        content: memory.content,
        memoryType: memory.type,
        relevanceScore: relevance,
        importanceScore: importance,
        recencyScore: recency,
        finalScore,
        selected: false,
      },
    };
  }
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
