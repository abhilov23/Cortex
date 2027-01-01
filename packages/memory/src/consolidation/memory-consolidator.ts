import {
  detectConflicts,
  type EmbeddingProvider,
  type Memory,
  type MemoryScope,
  type MemoryStore,
  type TraceStore,
} from "@abhilov/cortex-core";
import { cosineSimilarity, LocalHashEmbedder } from "../retrieval";

export interface ConsolidationCluster {
  canonicalId: string;
  canonicalContent: string;
  mergedIds: string[];
  mergedContents: string[];
  similarity: number;
  reason: string;
}

export interface ConsolidationSkippedPair {
  memoryAId: string;
  memoryBId: string;
  similarity: number;
  reason: string;
}

export interface ConsolidationResult {
  dryRun: boolean;
  evaluatedCount: number;
  clusters: ConsolidationCluster[];
  skippedConflicts: ConsolidationSkippedPair[];
  mergedCount: number;
  durationMs: number;
}

export interface ConsolidationOptions {
  similarityThreshold?: number;
  dryRun?: boolean;
}

export interface MemoryConsolidatorOptions {
  store: MemoryStore;
  embedder?: EmbeddingProvider;
  traceStore?: TraceStore;
  now?: () => Date;
}

let consolTraceSeq = 0;

export class MemoryConsolidator {
  private readonly store: MemoryStore;
  private readonly embedder: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly now: () => Date;

  constructor(options: MemoryConsolidatorOptions) {
    this.store = options.store;
    this.embedder = options.embedder ?? new LocalHashEmbedder();
    this.traceStore = options.traceStore;
    this.now = options.now ?? (() => new Date());
  }

  async consolidate(
    scope: MemoryScope,
    options: ConsolidationOptions = {},
  ): Promise<ConsolidationResult> {
    const startedAt = performance.now();
    const threshold = Math.max(0.1, Math.min(1, options.similarityThreshold ?? 0.72));
    const dryRun = options.dryRun ?? false;
    const at = this.now();

    const scopedAll = await this.store.list({
      organizationId: scope.organizationId,
      applicationId: scope.applicationId,
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });
    const active = scopedAll.filter((m) => {
      const s = m.status ?? "active";
      return s === "active" || s === "reinforced" || s === "consolidated";
    });

    const vectors = new Map<string, number[]>();
    for (const memory of active) {
      vectors.set(
        memory.id,
        memory.embedding ?? (await this.embedder.embed(memory.content)),
      );
    }

    const assigned = new Set<string>();
    const clusters: ConsolidationCluster[] = [];
    const skippedConflicts: ConsolidationSkippedPair[] = [];

    // Prefer highest importance, then reinforcement, then earliest established record as canonical anchor
    const sorted = [...active].sort((a, b) => {
      if (b.importance !== a.importance) return b.importance - a.importance;
      if ((b.reinforcementCount ?? 0) !== (a.reinforcementCount ?? 0)) {
        return (b.reinforcementCount ?? 0) - (a.reinforcementCount ?? 0);
      }
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    for (let i = 0; i < sorted.length; i += 1) {
      const anchor = sorted[i]!;
      if (assigned.has(anchor.id)) continue;

      const anchorVec = vectors.get(anchor.id) ?? [];
      const toMerge: Array<{ memory: Memory; similarity: number }> = [];

      for (let j = i + 1; j < sorted.length; j += 1) {
        const candidate = sorted[j]!;
        if (assigned.has(candidate.id)) continue;

        const sim = cosineSimilarity(anchorVec, vectors.get(candidate.id) ?? []);
        if (sim < threshold) continue;

        const conflicts = detectConflicts(candidate.content, [anchor]);
        const alreadyConflicted =
          Boolean(anchor.conflictsWith?.includes(candidate.id)) ||
          Boolean(candidate.conflictsWith?.includes(anchor.id));

        if (conflicts.length > 0 || alreadyConflicted) {
          skippedConflicts.push({
            memoryAId: anchor.id,
            memoryBId: candidate.id,
            similarity: sim,
            reason: `Skipped merge (similarity ${sim.toFixed(2)}): memories contradict each other.`,
          });
          continue;
        }

        toMerge.push({ memory: candidate, similarity: sim });
      }

      if (toMerge.length === 0) continue;

      assigned.add(anchor.id);
      for (const item of toMerge) {
        assigned.add(item.memory.id);
      }

      const avgSim =
        toMerge.reduce((sum, item) => sum + item.similarity, 0) / toMerge.length;
      const mergedIds = toMerge.map((item) => item.memory.id);

      const cluster: ConsolidationCluster = {
        canonicalId: anchor.id,
        canonicalContent: anchor.content,
        mergedIds,
        mergedContents: toMerge.map((item) => item.memory.content),
        similarity: avgSim,
        reason: `Consolidated ${mergedIds.length} related memory(ies) into "${anchor.id}" (avg similarity ${avgSim.toFixed(2)} >= ${threshold.toFixed(2)}).`,
      };
      clusters.push(cluster);

      if (!dryRun) {
        const combinedImportance = Math.max(
          anchor.importance,
          ...toMerge.map((item) => item.memory.importance),
        );
        const combinedConfidence = Math.max(
          anchor.confidence,
          ...toMerge.map((item) => item.memory.confidence),
        );
        const combinedReinforcement =
          (anchor.reinforcementCount ?? 0) +
          toMerge.reduce(
            (sum, item) => sum + (item.memory.reinforcementCount ?? 0) + 1,
            0,
          );
        const nextVersion = (anchor.version ?? 1) + 1;
        const mergedFrom = Array.from(
          new Set([...(anchor.mergedFrom ?? []), ...mergedIds]),
        );

        await this.store.update(anchor.id, {
          importance: combinedImportance,
          confidence: combinedConfidence,
          reinforcementCount: combinedReinforcement,
          strength: 1,
          mergedFrom,
          version: nextVersion,
          lastReinforcedAt: at,
          history: [
            ...(anchor.history ?? []),
            {
              event: "merged",
              at,
              version: nextVersion,
              reason: cluster.reason,
              relatedMemoryId: mergedIds[0],
            },
          ],
        });

        for (const item of toMerge) {
          const v = (item.memory.version ?? 1) + 1;
          await this.store.update(item.memory.id, {
            status: "superseded",
            supersededBy: anchor.id,
            validUntil: at,
            version: v,
            history: [
              ...(item.memory.history ?? []),
              {
                event: "superseded",
                at,
                version: v,
                relatedMemoryId: anchor.id,
                reason: `Consolidated into "${anchor.id}" (similarity ${item.similarity.toFixed(2)}).`,
              },
            ],
          });
        }
      }
    }

    const mergedCount = clusters.reduce((sum, c) => sum + c.mergedIds.length, 0);
    const result: ConsolidationResult = {
      dryRun,
      evaluatedCount: active.length,
      clusters,
      skippedConflicts,
      mergedCount,
      durationMs: performance.now() - startedAt,
    };

    if (this.traceStore && !dryRun) {
      consolTraceSeq += 1;
      await this.traceStore.record({
        id: `tr_con_${Date.now()}_${consolTraceSeq}`,
        kind: "consolidation",
        timestamp: at,
        durationMs: result.durationMs,
        summary: `Consolidated ${mergedCount} memory(ies) across ${clusters.length} cluster(s); skipped ${skippedConflicts.length} conflict(s).`,
        scope: { ...scope },
        payload: result,
      });
    }

    return result;
  }
}
