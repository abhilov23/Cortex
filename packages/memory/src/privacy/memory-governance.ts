import type {
  Memory,
  MemoryScope,
  MemoryStore,
  StorageTracePayload,
  TraceStore,
} from "@cortex/core";

export interface MemoryExportBundle {
  exportedAt: string;
  scope: MemoryScope;
  count: number;
  memories: Memory[];
}

export interface MemoryGovernanceOptions {
  store: MemoryStore;
  traceStore?: TraceStore;
  now?: () => Date;
}

let govTraceSeq = 0;

export class MemoryGovernance {
  private readonly store: MemoryStore;
  private readonly traceStore?: TraceStore;
  private readonly now: () => Date;

  constructor(options: MemoryGovernanceOptions) {
    this.store = options.store;
    this.traceStore = options.traceStore;
    this.now = options.now ?? (() => new Date());
  }

  private async emitAudit(
    operation: StorageTracePayload["operation"],
    summary: string,
    scope: MemoryScope,
    memoryId: string,
    reason: string,
  ): Promise<void> {
    if (!this.traceStore) return;
    govTraceSeq += 1;
    await this.traceStore.record({
      id: `tr_gov_${Date.now()}_${govTraceSeq}`,
      kind: "storage",
      timestamp: this.now(),
      durationMs: 0,
      summary,
      scope: { ...scope },
      payload: {
        operation,
        memoryId,
        ok: true,
        reason,
      } satisfies StorageTracePayload,
    });
  }

  async exportMemories(scope: MemoryScope): Promise<MemoryExportBundle> {
    const memories = await this.store.list({
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });

    await this.emitAudit(
      "export",
      `Exported ${memories.length} memory(ies).`,
      scope,
      "*",
      "Developer/user data export requested.",
    );

    return {
      exportedAt: this.now().toISOString(),
      scope: { ...scope },
      count: memories.length,
      memories,
    };
  }

  async purgeExpired(scope: MemoryScope): Promise<string[]> {
    const at = this.now();
    const memories = await this.store.list({
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });

    const deletedIds: string[] = [];
    for (const memory of memories) {
      if (memory.expiresAt && memory.expiresAt.getTime() <= at.getTime()) {
        const deleted = await this.store.delete(memory.id);
        if (deleted) {
          deletedIds.push(memory.id);
          await this.emitAudit(
            "purge",
            `Purged expired memory ${memory.id}.`,
            scope,
            memory.id,
            `TTL expired at ${memory.expiresAt.toISOString()}.`,
          );
        }
      }
    }

    return deletedIds;
  }

  async purgeScope(scope: MemoryScope): Promise<number> {
    const memories = await this.store.list({
      namespace: scope.namespace,
      userId: scope.userId,
      agentId: scope.agentId,
      sessionId: scope.sessionId,
    });

    let count = 0;
    for (const memory of memories) {
      if (await this.store.delete(memory.id)) {
        count += 1;
      }
    }

    await this.emitAudit(
      "purge",
      `Purged ${count} memory(ies) for scope deletion request.`,
      scope,
      "*",
      "Privacy/tenant purge executed.",
    );

    return count;
  }
}
