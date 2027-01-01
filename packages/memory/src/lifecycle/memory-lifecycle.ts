import type {
  LifecycleTracePayload,
  Memory,
  MemoryHistoryEntry,
  MemoryScope,
  MemoryStore,
  TraceStore,
} from "@abhilov/cortex-core";

export type ConflictResolutionMode =
  | "supersede"
  | "archive-other"
  | "keep-both";

export interface ConflictPair {
  memoryA: Memory;
  memoryB: Memory;
  reason: string;
}

export interface MemoryLifecycleOptions {
  store: MemoryStore;
  traceStore?: TraceStore;
  now?: () => Date;
}

let traceSeq = 0;

function makeTraceId(): string {
  traceSeq += 1;
  return `tr_lc_${Date.now()}_${traceSeq}`;
}

export class MemoryLifecycle {
  private readonly store: MemoryStore;
  private readonly traceStore?: TraceStore;
  private readonly now: () => Date;

  constructor(options: MemoryLifecycleOptions) {
    this.store = options.store;
    this.traceStore = options.traceStore;
    this.now = options.now ?? (() => new Date());
  }

  private async emit(
    summary: string,
    payload: LifecycleTracePayload,
    memory: Memory,
  ): Promise<void> {
    if (!this.traceStore) return;
    await this.traceStore.record({
      id: makeTraceId(),
      kind: "lifecycle",
      timestamp: this.now(),
      durationMs: 0,
      summary,
      scope: { ...memory.scope },
      payload,
    });
  }

  async update(
    id: string,
    nextContent: string,
    reason = "Manual content update.",
  ): Promise<Memory | null> {
    const existing = await this.store.get(id);
    if (!existing) return null;

    const trimmed = nextContent.trim();
    if (!trimmed) return existing;

    const at = this.now();
    const version = (existing.version ?? 1) + 1;
    const entry: MemoryHistoryEntry = {
      event: "updated",
      at,
      version,
      reason,
      previousContent: existing.content,
      nextContent: trimmed,
    };

    const updated = await this.store.update(id, {
      content: trimmed,
      version,
      history: [...(existing.history ?? []), entry],
    });

    if (updated) {
      await this.emit(
        `Updated memory ${id} to v${version}.`,
        {
          memoryId: id,
          event: "updated",
          reason,
          version,
        },
        updated,
      );
    }

    return updated;
  }

  async archive(
    id: string,
    reason = "Archived by developer or policy.",
  ): Promise<Memory | null> {
    const existing = await this.store.get(id);
    if (!existing) return null;

    const previousStatus = existing.status ?? "active";
    const at = this.now();
    const version = (existing.version ?? 1) + 1;
    const entry: MemoryHistoryEntry = {
      event: "archived",
      at,
      version,
      reason,
    };

    const updated = await this.store.update(id, {
      status: "archived",
      validUntil: at,
      version,
      history: [...(existing.history ?? []), entry],
    });

    if (updated) {
      await this.emit(
        `Archived memory ${id}.`,
        {
          memoryId: id,
          event: "archived",
          reason,
          version,
          previousStatus,
          nextStatus: "archived",
        },
        updated,
      );
    }

    return updated;
  }

  async supersede(
    oldId: string,
    newId: string,
    reason = "Replaced by newer memory.",
  ): Promise<{ superseded: Memory; replacement: Memory } | null> {
    if (oldId === newId) return null;

    const oldMem = await this.store.get(oldId);
    const newMem = await this.store.get(newId);
    if (!oldMem || !newMem) return null;

    const at = this.now();
    const oldPreviousStatus = oldMem.status ?? "active";
    const oldVersion = (oldMem.version ?? 1) + 1;
    const newVersion = (newMem.version ?? 1) + 1;

    const oldConflicts = (oldMem.conflictsWith ?? []).filter((id) => id !== newId);
    const newConflicts = (newMem.conflictsWith ?? []).filter((id) => id !== oldId);

    const updatedOld = await this.store.update(oldId, {
      status: "superseded",
      supersededBy: newId,
      validUntil: at,
      conflictsWith: oldConflicts.length > 0 ? oldConflicts : undefined,
      version: oldVersion,
      history: [
        ...(oldMem.history ?? []),
        {
          event: "superseded",
          at,
          version: oldVersion,
          relatedMemoryId: newId,
          reason: `${reason} Superseded by "${newId}".`,
        },
      ],
    });

    const updatedNew = await this.store.update(newId, {
      status: "active",
      supersedes: oldId,
      conflictsWith: newConflicts.length > 0 ? newConflicts : undefined,
      version: newVersion,
      history: [
        ...(newMem.history ?? []),
        {
          event: "updated",
          at,
          version: newVersion,
          relatedMemoryId: oldId,
          reason: `Marked as superseding "${oldId}".`,
        },
      ],
    });

    if (!updatedOld || !updatedNew) return null;

    await this.emit(
      `Superseded memory ${oldId} with ${newId}.`,
      {
        memoryId: oldId,
        event: "superseded",
        reason,
        version: oldVersion,
        relatedMemoryId: newId,
        previousStatus: oldPreviousStatus,
        nextStatus: "superseded",
      },
      updatedOld,
    );

    return {
      superseded: updatedOld,
      replacement: updatedNew,
    };
  }

  async resolveConflict(
    keepId: string,
    otherId: string,
    mode: ConflictResolutionMode,
    reason?: string,
  ): Promise<{ kept: Memory; other: Memory } | null> {
    if (keepId === otherId) return null;

    if (mode === "supersede") {
      const result = await this.supersede(
        otherId,
        keepId,
        reason ?? `Conflict resolved in favor of "${keepId}".`,
      );
      return result
        ? { kept: result.replacement, other: result.superseded }
        : null;
    }

    const keepMem = await this.store.get(keepId);
    const otherMem = await this.store.get(otherId);
    if (!keepMem || !otherMem) return null;

    const at = this.now();
    const keepConflicts = (keepMem.conflictsWith ?? []).filter(
      (id) => id !== otherId,
    );
    const otherConflicts = (otherMem.conflictsWith ?? []).filter(
      (id) => id !== keepId,
    );

    if (mode === "archive-other") {
      const resolvedReason =
        reason ?? `Conflict resolved by archiving "${otherId}".`;
      const updatedKeep = await this.store.update(keepId, {
        version: (keepMem.version ?? 1) + 1,
        conflictsWith: keepConflicts.length > 0 ? keepConflicts : undefined,
        history: [
          ...(keepMem.history ?? []),
          {
            event: "resolved",
            at,
            version: (keepMem.version ?? 1) + 1,
            relatedMemoryId: otherId,
            reason: resolvedReason,
          },
        ],
      });
      const updatedOther = await this.archive(otherId, resolvedReason);
      return updatedKeep && updatedOther
        ? { kept: updatedKeep, other: updatedOther }
        : null;
    }

    // "keep-both": both memories remain active (context-dependent facts)
    const keepBothReason =
      reason ?? "Conflict resolved as context-dependent; both kept active.";
    const vKeep = (keepMem.version ?? 1) + 1;
    const vOther = (otherMem.version ?? 1) + 1;

    const updatedKeep = await this.store.update(keepId, {
      version: vKeep,
      conflictsWith: keepConflicts.length > 0 ? keepConflicts : undefined,
      history: [
        ...(keepMem.history ?? []),
        {
          event: "resolved",
          at,
          version: vKeep,
          relatedMemoryId: otherId,
          reason: keepBothReason,
        },
      ],
    });
    const updatedOther = await this.store.update(otherId, {
      version: vOther,
      conflictsWith: otherConflicts.length > 0 ? otherConflicts : undefined,
      history: [
        ...(otherMem.history ?? []),
        {
          event: "resolved",
          at,
          version: vOther,
          relatedMemoryId: keepId,
          reason: keepBothReason,
        },
      ],
    });

    if (!updatedKeep || !updatedOther) return null;

    await this.emit(
      `Resolved conflict between ${keepId} and ${otherId} (kept both).`,
      {
        memoryId: keepId,
        event: "resolved",
        reason: keepBothReason,
        version: vKeep,
        relatedMemoryId: otherId,
      },
      updatedKeep,
    );

    return { kept: updatedKeep, other: updatedOther };
  }

  async listConflicts(scope: MemoryScope): Promise<ConflictPair[]> {
    const allMemories = await this.store.list({
      organizationId: scope.organizationId,
      applicationId: scope.applicationId,
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });
    const memories = allMemories.filter((m) => {
      const st = m.status ?? "active";
      return st === "active" || st === "reinforced" || st === "consolidated";
    });

    const byId = new Map(memories.map((m) => [m.id, m]));
    const seen = new Set<string>();
    const pairs: ConflictPair[] = [];

    for (const mem of memories) {
      for (const otherId of mem.conflictsWith ?? []) {
        const other = byId.get(otherId);
        if (!other) continue;

        const key = [mem.id, otherId].sort().join("::");
        if (seen.has(key)) continue;
        seen.add(key);

        const conflictEntry = [...(mem.history ?? [])]
          .reverse()
          .find(
            (h) => h.event === "conflicted" && h.relatedMemoryId === otherId,
          );

        pairs.push({
          memoryA: mem,
          memoryB: other,
          reason:
            conflictEntry?.reason ??
            `Conflicting active memories "${mem.id}" and "${other.id}".`,
        });
      }
    }

    return pairs;
  }
}
