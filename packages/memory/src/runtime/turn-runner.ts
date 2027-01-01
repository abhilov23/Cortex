import type {
  Cortex,
  MemoryScope,
  ModelCallTracePayload,
  RetrievalStrategy,
  TraceStore,
} from "@abhilov/cortex-core";
import {
  ContextEngine,
  type ContextEngineItem,
  type ContextEngineResult,
  type ContextSourceAdapter,
} from "../context";

export interface CortexTurnRunnerOptions {
  cortex: Cortex;
  contextEngine?: ContextEngine;
  traceStore?: TraceStore;
  defaultTokenBudget?: number;
  defaultStrategy?: RetrievalStrategy;
  defaultLimit?: number;
}

export interface BeforeTurnRequest {
  query: string;
  scope: MemoryScope;
  correlationId?: string;
  tokenBudget?: number;
  maxMemories?: number;
  strategy?: RetrievalStrategy;
  systemPrompt?: string;
  staticItems?: ContextEngineItem[];
  sources?: ContextSourceAdapter[];
  deduplicate?: boolean;
  compress?: boolean;
}

export interface BeforeTurnResult {
  correlationId: string;
  prompt: string;
  context: ContextEngineResult;
}

export interface AfterTurnRequest {
  correlationId: string;
  scope: MemoryScope;
  userMessage?: string;
  assistantMessage?: string;
  provider?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  costUsd?: number;
  latencyMs?: number;
  error?: string;
}

export function createCortexTurnRunner(options: CortexTurnRunnerOptions) {
  const contextEngine =
    options.contextEngine ??
    new ContextEngine({ traceStore: options.traceStore });
  const defaultBudget = options.defaultTokenBudget ?? 240;
  const defaultStrategy = options.defaultStrategy ?? "hybrid";
  const defaultLimit = options.defaultLimit ?? 5;

  return {
    async beforeTurn(request: BeforeTurnRequest): Promise<BeforeTurnResult> {
      const correlationId =
        request.correlationId ??
        `turn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const recalled = await options.cortex.recall({
        query: request.query,
        scope: request.scope,
        limit: request.maxMemories ?? defaultLimit,
        strategy: request.strategy ?? defaultStrategy,
      });

      if (options.traceStore) {
        await options.traceStore.record({
          id: `tr_turn_ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: "retrieval",
          timestamp: new Date(),
          durationMs: recalled.trace.durationMs,
          correlationId,
          summary: `Turn recalled ${recalled.trace.selectedCount}/${recalled.trace.candidateCount} memory(ies).`,
          scope: { ...request.scope },
          payload: recalled.trace,
        });
      }

      const items: ContextEngineItem[] = [];
      if (request.systemPrompt?.trim()) {
        items.push({
          id: "sys_prompt",
          sourceKind: "system",
          label: "System Instructions",
          content: request.systemPrompt.trim(),
          priority: 100,
        });
      }
      for (const candidate of recalled.trace.candidates) {
        if (!candidate.selected) continue;
        items.push({
          id: candidate.memoryId,
          sourceKind: "memory",
          label: `Memory (${candidate.memoryType ?? "semantic"})`,
          content: candidate.content ?? candidate.memoryId,
          priority: 80,
          score: candidate.finalScore,
        });
      }
      if (request.staticItems?.length) {
        items.push(...request.staticItems);
      }

      const context = await contextEngine.assemble({
        query: request.query,
        scope: request.scope,
        correlationId,
        tokenBudget: request.tokenBudget ?? defaultBudget,
        deduplicate: request.deduplicate ?? true,
        compress: request.compress ?? false,
        staticItems: items,
        sources: request.sources,
      });

      return {
        correlationId,
        prompt: context.prompt,
        context,
      };
    },

    async afterTurn(request: AfterTurnRequest): Promise<void> {
      if (request.userMessage?.trim()) {
        await options.cortex.remember({
          content: request.userMessage,
          scope: request.scope,
          source: "turn-runner",
          correlationId: request.correlationId,
        });
      }

      if (options.traceStore && (request.provider || request.model || request.latencyMs !== undefined)) {
        const payload: ModelCallTracePayload = {
          provider: request.provider ?? "unknown",
          model: request.model ?? "unknown",
          ...(request.promptTokens !== undefined
            ? { promptTokens: request.promptTokens }
            : {}),
          ...(request.completionTokens !== undefined
            ? { completionTokens: request.completionTokens }
            : {}),
          ...(request.costUsd !== undefined ? { costUsd: request.costUsd } : {}),
          latencyMs: request.latencyMs ?? 0,
          status: request.error ? "error" : "ok",
          ...(request.error ? { error: request.error } : {}),
        };
        await options.traceStore.record({
          id: `tr_turn_mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: "model_call",
          timestamp: new Date(),
          durationMs: payload.latencyMs,
          correlationId: request.correlationId,
          summary: request.error
            ? `Model call failed (${payload.provider}/${payload.model}): ${request.error}`
            : `Model call ${payload.provider}/${payload.model} (${payload.promptTokens ?? 0}+${payload.completionTokens ?? 0} tok).`,
          scope: { ...request.scope },
          ...(request.error ? { error: request.error } : {}),
          payload,
        });
      }
    },
  };
}
