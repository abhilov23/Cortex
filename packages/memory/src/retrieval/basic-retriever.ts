import type {
  Memory,
  RetrievalQuery,
  RetrievalResult,
  Retriever,
  RetrievalCandidateTrace,
} from "@abhilov/cortex-core";

import type { MemoryStore } from "@abhilov/cortex-storage";

import { lexicalScore } from "./lexical-scorer";
import { recencyScore } from "./recency-scorer";

export class BasicRetriever implements Retriever {
  constructor(private readonly store: MemoryStore) {}

  async retrieve(query: RetrievalQuery): Promise<RetrievalResult> {
    const startedAt = performance.now();

    const candidates = await this.store.list({
      organizationId: query.scope.organizationId,
      applicationId: query.scope.applicationId,
      namespace: query.scope.namespace,
      userId: query.scope.userId,
      agentId: query.scope.agentId,
      sessionId: query.scope.sessionId,
    });

    const isRecallable = (m: Memory) => {
      const s = m.status ?? "active";
      return s === "active" || s === "reinforced" || s === "consolidated";
    };

    const scored = candidates.map((memory) => {
      return this.scoreMemory(query.query, memory);
    });

    scored.sort((a, b) => {
      const aActive = isRecallable(a.memory);
      const bActive = isRecallable(b.memory);
      if (aActive !== bActive) {
        return aActive ? -1 : 1;
      }
      return b.trace.finalScore - a.trace.finalScore;
    });

    const limit = Math.max(0, query.limit ?? 5);
    const activeScored = scored.filter(({ memory }) => isRecallable(memory));
    const selected = activeScored.slice(0, limit);

    const selectedIds = new Set(selected.map(({ memory }) => memory.id));

    const traces: RetrievalCandidateTrace[] = scored.map(
      ({ memory, trace }, index) => {
        const status = memory.status ?? "active";
        const isSelected = selectedIds.has(memory.id);

        let reason: string;
        if (!isRecallable(memory)) {
          reason = `Excluded: memory status is ${status}.`;
        } else if (isSelected) {
          reason = "Selected within retrieval limit.";
        } else {
          reason = "Excluded by retrieval limit.";
        }

        return {
          ...trace,
          status,
          rank: index + 1,
          selected: isSelected,
          reason,
        };
      },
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
        status: memory.status ?? "active",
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
