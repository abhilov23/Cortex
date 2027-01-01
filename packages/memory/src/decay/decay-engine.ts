import type {
  Memory,
  MemoryScope,
  MemoryStore,
  MemoryType,
  TraceStore,
} from "@abhilov/cortex-core";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DecayPolicy {
  halfLifeDays?: number;
  minAgeDays?: number;
  archiveThreshold?: number;
  expireThreshold?: number;
  protectTypes?: MemoryType[];
}

export type DecayAction = "keep" | "decay" | "archive" | "expire";

export interface DecayDecision {
  memoryId: string;
  content: string;
  type: MemoryType;
  ageDays: number;
  previousStrength: number;
  nextStrength: number;
  action: DecayAction;
  reason: string;
}

export interface DecayReport {
  dryRun: boolean;
  evaluatedCount: number;
  decayedCount: number;
  archivedCount: number;
  expiredCount: number;
  keptCount: number;
  policy: Required<DecayPolicy>;
  decisions: DecayDecision[];
  durationMs: number;
}

export interface MemoryDecayEngineOptions {
  store: MemoryStore;
  traceStore?: TraceStore;
  now?: () => Date;
}

const DEFAULT_POLICY: Required<DecayPolicy> = {
  halfLifeDays: 45,
  minAgeDays: 7,
  archiveThreshold: 0.35,
  expireThreshold: 0.2,
  protectTypes: [],
};

let decayTraceSeq = 0;

function round2(value: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;
}

export class MemoryDecayEngine {
  private readonly store: MemoryStore;
  private readonly traceStore?: TraceStore;
  private readonly now: () => Date;

  constructor(options: MemoryDecayEngineOptions) {
    this.store = options.store;
    this.traceStore = options.traceStore;
    this.now = options.now ?? (() => new Date());
  }

  private evaluateMemory(
    memory: Memory,
    policy: Required<DecayPolicy>,
    at: Date,
  ): DecayDecision {
    const reference =
      memory.lastReinforcedAt ?? memory.lastAccessedAt ?? memory.createdAt;
    const ageDays = Math.max(0, (at.getTime() - reference.getTime()) / DAY_MS);
    const previousStrength = round2(memory.strength ?? 1);

    if (policy.protectTypes.includes(memory.type)) {
      return {
        memoryId: memory.id,
        content: memory.content,
        type: memory.type,
        ageDays: Math.round(ageDays * 10) / 10,
        previousStrength,
        nextStrength: previousStrength,
        action: "keep",
        reason: `Protected memory type "${memory.type}".`,
      };
    }

    if (ageDays < policy.minAgeDays) {
      return {
        memoryId: memory.id,
        content: memory.content,
        type: memory.type,
        ageDays: Math.round(ageDays * 10) / 10,
        previousStrength,
        nextStrength: previousStrength,
        action: "keep",
        reason: `Age (${ageDays.toFixed(1)}d) is below minAgeDays (${policy.minAgeDays}d).`,
      };
    }

    // Important and frequently reinforced memories decay significantly slower.
    const stabilityBoost =
      1 + memory.importance * 0.8 + Math.min(memory.reinforcementCount ?? 0, 5) * 0.35;
    const effectiveHalfLife = Math.max(1, policy.halfLifeDays * stabilityBoost);
    const nextStrength = round2(Math.pow(0.5, ageDays / effectiveHalfLife));

    let action: DecayAction = "keep";
    let reason: string;

    if (nextStrength < policy.expireThreshold) {
      action = "expire";
      reason = `Strength decayed (${previousStrength.toFixed(2)} -> ${nextStrength.toFixed(2)}) below expireThreshold (${policy.expireThreshold.toFixed(2)}) after ${ageDays.toFixed(1)}d.`;
    } else if (nextStrength < policy.archiveThreshold) {
      action = "archive";
      reason = `Strength decayed (${previousStrength.toFixed(2)} -> ${nextStrength.toFixed(2)}) below archiveThreshold (${policy.archiveThreshold.toFixed(2)}) after ${ageDays.toFixed(1)}d.`;
    } else if (nextStrength < previousStrength - 0.01) {
      action = "decay";
      reason = `Strength updated (${previousStrength.toFixed(2)} -> ${nextStrength.toFixed(2)}) over ${ageDays.toFixed(1)}d (effective half-life ${effectiveHalfLife.toFixed(1)}d).`;
    } else {
      action = "keep";
      reason = `Strength remains healthy (${nextStrength.toFixed(2)}).`;
    }

    return {
      memoryId: memory.id,
      content: memory.content,
      type: memory.type,
      ageDays: Math.round(ageDays * 10) / 10,
      previousStrength,
      nextStrength,
      action,
      reason,
    };
  }

  async evaluate(
    scope: MemoryScope,
    policyOverrides: DecayPolicy = {},
  ): Promise<DecayReport> {
    return this.execute(scope, policyOverrides, true);
  }

  async apply(
    scope: MemoryScope,
    policyOverrides: DecayPolicy = {},
  ): Promise<DecayReport> {
    return this.execute(scope, policyOverrides, false);
  }

  private async execute(
    scope: MemoryScope,
    policyOverrides: DecayPolicy,
    dryRun: boolean,
  ): Promise<DecayReport> {
    const startedAt = performance.now();
    const at = this.now();
    const policy: Required<DecayPolicy> = {
      ...DEFAULT_POLICY,
      ...policyOverrides,
    };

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

    const decisions: DecayDecision[] = [];
    let decayedCount = 0;
    let archivedCount = 0;
    let expiredCount = 0;
    let keptCount = 0;

    for (const memory of active) {
      const decision = this.evaluateMemory(memory, policy, at);
      decisions.push(decision);

      if (decision.action === "keep") {
        keptCount += 1;
        continue;
      }

      if (decision.action === "decay") {
        decayedCount += 1;
        if (!dryRun) {
          const v = (memory.version ?? 1) + 1;
          await this.store.update(memory.id, {
            strength: decision.nextStrength,
            version: v,
            history: [
              ...(memory.history ?? []),
              { event: "decayed", at, version: v, reason: decision.reason },
            ],
          });
        }
        continue;
      }

      if (decision.action === "archive") {
        archivedCount += 1;
        if (!dryRun) {
          const v = (memory.version ?? 1) + 1;
          await this.store.update(memory.id, {
            strength: decision.nextStrength,
            status: "archived",
            validUntil: at,
            version: v,
            history: [
              ...(memory.history ?? []),
              { event: "archived", at, version: v, reason: decision.reason },
            ],
          });
        }
        continue;
      }

      expiredCount += 1;
      if (!dryRun) {
        const v = (memory.version ?? 1) + 1;
        await this.store.update(memory.id, {
          strength: decision.nextStrength,
          status: "expired",
          validUntil: at,
          version: v,
          history: [
            ...(memory.history ?? []),
            { event: "expired", at, version: v, reason: decision.reason },
          ],
        });
      }
    }

    const report: DecayReport = {
      dryRun,
      evaluatedCount: active.length,
      decayedCount,
      archivedCount,
      expiredCount,
      keptCount,
      policy,
      decisions,
      durationMs: performance.now() - startedAt,
    };

    if (this.traceStore && !dryRun) {
      decayTraceSeq += 1;
      await this.traceStore.record({
        id: `tr_dec_${Date.now()}_${decayTraceSeq}`,
        kind: "decay",
        timestamp: at,
        durationMs: report.durationMs,
        summary: `Decay evaluated ${active.length}: ${decayedCount} decayed, ${archivedCount} archived, ${expiredCount} expired, ${keptCount} kept.`,
        scope: { ...scope },
        payload: report,
      });
    }

    return report;
  }
}
