import type {
  ConflictResolutionDecision,
  ConflictResolverStrategy,
  Memory,
  StrategyContext,
} from "@abhilov/cortex-core";

export class KeepBothResolver implements ConflictResolverStrategy {
  readonly name = "keep_both";
  readonly config: Readonly<Record<string, unknown>> = {};

  async resolve(
    _incoming: Memory,
    _existing: Memory,
    slot: string,
  ): Promise<ConflictResolutionDecision> {
    return {
      strategy: "keep_both",
      winner: "both",
      reason: `Kept both active claims on slot "${slot}" with mutual conflict links.`,
    };
  }
}

export class SupersedeOldResolver implements ConflictResolverStrategy {
  readonly name = "supersede_old";
  readonly config: Readonly<Record<string, unknown>> = {};

  async resolve(
    incoming: Memory,
    existing: Memory,
    slot: string,
  ): Promise<ConflictResolutionDecision> {
    return {
      strategy: "supersede_old",
      winner: "incoming",
      reason: `Incoming memory "${incoming.id}" supersedes "${existing.id}" on slot "${slot}".`,
    };
  }
}

export class PreferRecentResolver implements ConflictResolverStrategy {
  readonly name = "prefer_recent";
  readonly config: Readonly<Record<string, unknown>> = {};

  async resolve(
    incoming: Memory,
    existing: Memory,
    slot: string,
  ): Promise<ConflictResolutionDecision> {
    const incomingTime = incoming.createdAt.getTime();
    const existingTime = existing.createdAt.getTime();
    const winner = incomingTime >= existingTime ? "incoming" : "existing";
    return {
      strategy: "prefer_recent",
      winner,
      reason: `Selected more recent memory (${winner}) on slot "${slot}".`,
    };
  }
}

export class PreferHighConfidenceResolver implements ConflictResolverStrategy {
  readonly name = "prefer_high_confidence";
  readonly config: Readonly<Record<string, unknown>> = {};

  async resolve(
    incoming: Memory,
    existing: Memory,
    slot: string,
  ): Promise<ConflictResolutionDecision> {
    const winner =
      incoming.confidence >= existing.confidence ? "incoming" : "existing";
    return {
      strategy: "prefer_high_confidence",
      winner,
      reason: `Selected higher confidence (${incoming.confidence.toFixed(2)} vs ${existing.confidence.toFixed(2)}) on slot "${slot}".`,
    };
  }
}

export class CustomConflictResolver implements ConflictResolverStrategy {
  readonly name = "custom";
  readonly config: Readonly<Record<string, unknown>> = {};
  private readonly fn: (
    incoming: Memory,
    existing: Memory,
    slot: string,
    context: StrategyContext,
  ) => Promise<ConflictResolutionDecision> | ConflictResolutionDecision;

  constructor(
    fn: (
      incoming: Memory,
      existing: Memory,
      slot: string,
      context: StrategyContext,
    ) => Promise<ConflictResolutionDecision> | ConflictResolutionDecision,
  ) {
    this.fn = fn;
  }

  async resolve(
    incoming: Memory,
    existing: Memory,
    slot: string,
    context: StrategyContext,
  ): Promise<ConflictResolutionDecision> {
    return this.fn(incoming, existing, slot, context);
  }
}
