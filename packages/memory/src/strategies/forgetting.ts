import type {
  ForgettingDecision,
  ForgettingStrategy,
  Memory,
  StrategyContext,
} from "@abhilov/cortex-core";

const MS_PER_DAY = 86_400_000;

export class TTLForgetter implements ForgettingStrategy {
  readonly name = "ttl";
  readonly config: Readonly<Record<string, unknown>> = {};

  async evaluate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ForgettingDecision[]> {
    const nowMs = context.now.getTime();
    return memories.map((memory) => {
      if (memory.expiresAt && memory.expiresAt.getTime() <= nowMs) {
        return {
          memory,
          action: "expire",
          strength: 0,
          reason: `TTL expired at ${memory.expiresAt.toISOString()}.`,
        };
      }
      return {
        memory,
        action: "keep",
        strength: memory.strength ?? 1,
        reason: memory.expiresAt ? "Within TTL window." : "No TTL configured.",
      };
    });
  }
}

export interface LRUForgetterOptions {
  maxIdleDays?: number;
}

export class LRUForgetter implements ForgettingStrategy {
  readonly name = "lru";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly maxIdleDays: number;

  constructor(options: LRUForgetterOptions = {}) {
    this.maxIdleDays = options.maxIdleDays ?? 30;
    this.config = { maxIdleDays: this.maxIdleDays };
  }

  async evaluate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ForgettingDecision[]> {
    const nowMs = context.now.getTime();
    return memories.map((memory) => {
      const lastUsed =
        memory.lastAccessedAt ?? memory.lastReinforcedAt ?? memory.updatedAt;
      const idleDays = Math.max(0, (nowMs - lastUsed.getTime()) / MS_PER_DAY);
      const strength = Math.max(0, 1 - idleDays / (this.maxIdleDays * 2));
      if (idleDays >= this.maxIdleDays) {
        return {
          memory,
          action: "archive",
          strength,
          reason: `Idle for ${idleDays.toFixed(1)}d (>= ${this.maxIdleDays}d LRU limit).`,
        };
      }
      return {
        memory,
        action: "keep",
        strength,
        reason: `Recently used (${idleDays.toFixed(1)}d idle).`,
      };
    });
  }
}

export interface ImportanceDecayForgetterOptions {
  archiveThreshold?: number;
  expireThreshold?: number;
  halfLifeDays?: number;
}

export class ImportanceDecayForgetter implements ForgettingStrategy {
  readonly name = "importance-decay";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly archiveThreshold: number;
  private readonly expireThreshold: number;
  private readonly halfLifeDays: number;

  constructor(options: ImportanceDecayForgetterOptions = {}) {
    this.archiveThreshold = options.archiveThreshold ?? 0.3;
    this.expireThreshold = options.expireThreshold ?? 0.12;
    this.halfLifeDays = options.halfLifeDays ?? 30;
    this.config = {
      archiveThreshold: this.archiveThreshold,
      expireThreshold: this.expireThreshold,
      halfLifeDays: this.halfLifeDays,
    };
  }

  async evaluate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ForgettingDecision[]> {
    const nowMs = context.now.getTime();
    return memories.map((memory) => {
      const ageDays = Math.max(0, (nowMs - memory.updatedAt.getTime()) / MS_PER_DAY);
      const decayFactor = Math.pow(0.5, ageDays / this.halfLifeDays);
      const strength = Math.min(1, memory.importance * decayFactor * 1.15);
      if (strength <= this.expireThreshold) {
        return {
          memory,
          action: "expire",
          strength,
          reason: `Decayed importance ${strength.toFixed(3)} <= expire threshold ${this.expireThreshold}.`,
        };
      }
      if (strength <= this.archiveThreshold) {
        return {
          memory,
          action: "archive",
          strength,
          reason: `Decayed importance ${strength.toFixed(3)} <= archive threshold ${this.archiveThreshold}.`,
        };
      }
      return {
        memory,
        action: "keep",
        strength,
        reason: `Retained (importance-decayed strength ${strength.toFixed(3)}).`,
      };
    });
  }
}

export interface TemporalDecayForgetterOptions {
  halfLifeDays?: number;
  minStrength?: number;
}

export class TemporalDecayForgetter implements ForgettingStrategy {
  readonly name = "temporal-decay";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly halfLifeDays: number;
  private readonly minStrength: number;

  constructor(options: TemporalDecayForgetterOptions = {}) {
    this.halfLifeDays = options.halfLifeDays ?? 21;
    this.minStrength = options.minStrength ?? 0.25;
    this.config = {
      halfLifeDays: this.halfLifeDays,
      minStrength: this.minStrength,
    };
  }

  async evaluate(
    memories: Memory[],
    context: StrategyContext,
  ): Promise<ForgettingDecision[]> {
    const nowMs = context.now.getTime();
    return memories.map((memory) => {
      const ageDays = Math.max(
        0,
        (nowMs - (memory.lastReinforcedAt ?? memory.createdAt).getTime()) /
          MS_PER_DAY,
      );
      const strength = Math.pow(0.5, ageDays / this.halfLifeDays);
      if (strength < this.minStrength) {
        return {
          memory,
          action: "archive",
          strength,
          reason: `Temporal strength ${strength.toFixed(3)} < ${this.minStrength} after ${ageDays.toFixed(1)}d.`,
        };
      }
      return {
        memory,
        action: "keep",
        strength,
        reason: `Temporal strength ${strength.toFixed(3)} healthy.`,
      };
    });
  }
}
