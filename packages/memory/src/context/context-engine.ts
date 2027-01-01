import type {
  EmbeddingProvider,
  MemoryScope,
  TraceStore,
} from "@abhilov/cortex-core";
import { cosineSimilarity, LocalHashEmbedder } from "../retrieval";
import { compressMemoryText, estimateTokens } from "./basic-context-builder";

export type ContextSourceKind =
  | "system"
  | "agent_state"
  | "memory"
  | "rag"
  | "tool_result"
  | "conversation"
  | "application"
  | "custom";

export interface ContextEngineItem {
  id: string;
  sourceKind: ContextSourceKind;
  label: string;
  content: string;
  priority: number; // higher = kept first under budget pressure
  score?: number;
  metadata?: Record<string, unknown>;
}

export interface ContextSourceAdapter {
  readonly id: string;
  readonly kind: ContextSourceKind;
  readonly label: string;
  fetch(query: string, scope: MemoryScope): Promise<ContextEngineItem[]>;
}

export interface ContextEngineTraceItem {
  id: string;
  sourceKind: ContextSourceKind;
  label: string;
  originalContent: string;
  renderedContent: string;
  originalTokens: number;
  tokens: number;
  compressed: boolean;
  included: boolean;
  priority: number;
  score?: number;
  duplicateOfId?: string;
  reason: string;
}

export interface ContextEngineTrace {
  query: string;
  correlationId?: string;
  tokenBudget: number;
  tokensUsed: number;
  tokensRemaining: number;
  tokensSaved: number;
  totalItems: number;
  includedCount: number;
  droppedCount: number;
  deduplicatedCount: number;
  compressedCount: number;
  sourceCounts: Record<string, { total: number; included: number }>;
  sourceErrors: Array<{ sourceId: string; kind: ContextSourceKind; error: string }>;
  items: ContextEngineTraceItem[];
  durationMs: number;
}

export interface ContextEngineRequest {
  query: string;
  scope: MemoryScope;
  tokenBudget: number;
  correlationId?: string;
  deduplicate?: boolean;
  compress?: boolean;
  staticItems?: ContextEngineItem[];
  sources?: ContextSourceAdapter[];
  sectionOrder?: ContextSourceKind[];
}

export interface ContextEngineResult {
  prompt: string;
  includedItems: ContextEngineItem[];
  trace: ContextEngineTrace;
}

const DEFAULT_SECTION_ORDER: ContextSourceKind[] = [
  "system",
  "agent_state",
  "memory",
  "rag",
  "tool_result",
  "application",
  "conversation",
  "custom",
];

const SECTION_TITLES: Record<ContextSourceKind, string> = {
  system: "System Instructions",
  agent_state: "Agent State",
  memory: "Relevant Memories",
  rag: "Knowledge Results",
  tool_result: "Tool Results",
  application: "Application Context",
  conversation: "Conversation History",
  custom: "Additional Context",
};

export interface ContextEngineOptions {
  embedder?: EmbeddingProvider;
  traceStore?: TraceStore;
  deduplicateThreshold?: number;
  now?: () => Date;
}

let ceTraceSeq = 0;

export class ContextEngine {
  private readonly embedder: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly deduplicateThreshold: number;
  private readonly now: () => Date;

  constructor(options: ContextEngineOptions = {}) {
    this.embedder = options.embedder ?? new LocalHashEmbedder();
    this.traceStore = options.traceStore;
    this.deduplicateThreshold = options.deduplicateThreshold ?? 0.88;
    this.now = options.now ?? (() => new Date());
  }

  async assemble(request: ContextEngineRequest): Promise<ContextEngineResult> {
    const startedAt = performance.now();
    const tokenBudget = Math.max(0, Math.floor(request.tokenBudget));
    const deduplicate = request.deduplicate ?? true;
    const compress = request.compress ?? false;
    const sectionOrder = request.sectionOrder ?? DEFAULT_SECTION_ORDER;

    const collected: ContextEngineItem[] = [...(request.staticItems ?? [])];
    const sourceErrors: ContextEngineTrace["sourceErrors"] = [];

    if (request.sources?.length) {
      const settled = await Promise.allSettled(
        request.sources.map((src) => src.fetch(request.query, request.scope)),
      );
      settled.forEach((outcome, index) => {
        const src = request.sources![index]!;
        if (outcome.status === "fulfilled") {
          collected.push(...outcome.value);
        } else {
          sourceErrors.push({
            sourceId: src.id,
            kind: src.kind,
            error:
              outcome.reason instanceof Error
                ? outcome.reason.message
                : "Context source failed.",
          });
        }
      });
    }

    // Prioritize highest priority first, then score
    const prioritized = [...collected].sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return (b.score ?? 0) - (a.score ?? 0);
    });

    const sourceCounts: Record<string, { total: number; included: number }> = {};
    for (const item of prioritized) {
      const bucket = sourceCounts[item.sourceKind] ?? { total: 0, included: 0 };
      bucket.total += 1;
      sourceCounts[item.sourceKind] = bucket;
    }

    let tokensUsed = 0;
    let tokensSaved = 0;
    let deduplicatedCount = 0;
    let compressedCount = 0;

    const seenVectors: Array<{ id: string; vec: number[] }> = [];
    const includedItems: ContextEngineItem[] = [];
    const traceItems: ContextEngineTraceItem[] = [];

    for (const item of prioritized) {
      const originalTokens = estimateTokens(item.content);
      let candidateVec: number[] | null = null;

      // Cross-source deduplication (skip for system instructions)
      if (
        deduplicate &&
        item.sourceKind !== "system" &&
        seenVectors.length > 0
      ) {
        candidateVec = await this.embedder.embed(item.content);
        const dup = seenVectors.find(
          (prev) =>
            cosineSimilarity(candidateVec!, prev.vec) >=
            this.deduplicateThreshold,
        );
        if (dup) {
          deduplicatedCount += 1;
          traceItems.push({
            id: item.id,
            sourceKind: item.sourceKind,
            label: item.label,
            originalContent: item.content,
            renderedContent: item.content,
            originalTokens,
            tokens: originalTokens,
            compressed: false,
            included: false,
            priority: item.priority,
            score: item.score,
            duplicateOfId: dup.id,
            reason: `Dropped: duplicate across context sources (matches "${dup.id}").`,
          });
          continue;
        }
      }

      // Never compress verbatim system instructions
      const shouldCompress = compress && item.sourceKind !== "system";
      const renderedContent = shouldCompress
        ? compressMemoryText(item.content)
        : item.content.trim();
      const tokens = estimateTokens(renderedContent);
      const wasCompressed =
        shouldCompress && renderedContent.length < item.content.trim().length;

      if (tokensUsed + tokens > tokenBudget) {
        const remaining = Math.max(0, tokenBudget - tokensUsed);
        traceItems.push({
          id: item.id,
          sourceKind: item.sourceKind,
          label: item.label,
          originalContent: item.content,
          renderedContent,
          originalTokens,
          tokens,
          compressed: wasCompressed,
          included: false,
          priority: item.priority,
          score: item.score,
          reason: `Dropped: exceeds remaining token budget (${tokens} needed, ${remaining} remaining).`,
        });
        continue;
      }

      tokensUsed += tokens;
      if (wasCompressed) {
        compressedCount += 1;
        tokensSaved += Math.max(0, originalTokens - tokens);
      }

      if (deduplicate && item.sourceKind !== "system") {
        const vec = candidateVec ?? (await this.embedder.embed(item.content));
        seenVectors.push({ id: item.id, vec });
      }

      includedItems.push({ ...item, content: renderedContent });
      sourceCounts[item.sourceKind]!.included += 1;

      traceItems.push({
        id: item.id,
        sourceKind: item.sourceKind,
        label: item.label,
        originalContent: item.content,
        renderedContent,
        originalTokens,
        tokens,
        compressed: wasCompressed,
        included: true,
        priority: item.priority,
        score: item.score,
        reason: wasCompressed
          ? `Included (compressed ${originalTokens} -> ${tokens} tokens; ${tokensUsed}/${tokenBudget}).`
          : `Included within token budget (${tokensUsed}/${tokenBudget}).`,
      });
    }

    // Assemble final model prompt grouped cleanly by sectionOrder
    const sections: string[] = [];
    for (const kind of sectionOrder) {
      const itemsInKind = includedItems.filter(
        (item) => item.sourceKind === kind,
      );
      if (itemsInKind.length === 0) continue;
      const body = itemsInKind.map((item) => `- ${item.content}`).join("\n");
      sections.push(`## ${SECTION_TITLES[kind]}\n${body}`);
    }

    const durationMs = performance.now() - startedAt;
    const trace: ContextEngineTrace = {
      query: request.query,
      correlationId: request.correlationId,
      tokenBudget,
      tokensUsed,
      tokensRemaining: Math.max(0, tokenBudget - tokensUsed),
      tokensSaved,
      totalItems: prioritized.length,
      includedCount: includedItems.length,
      droppedCount: prioritized.length - includedItems.length,
      deduplicatedCount,
      compressedCount,
      sourceCounts,
      sourceErrors,
      items: traceItems,
      durationMs,
    };

    if (this.traceStore) {
      ceTraceSeq += 1;
      await this.traceStore.record({
        id: `tr_ce_${Date.now()}_${ceTraceSeq}`,
        kind: "context",
        timestamp: this.now(),
        durationMs,
        correlationId: request.correlationId,
        summary: `ContextEngine injected ${trace.includedCount}/${trace.totalItems} items (${trace.tokensUsed}/${trace.tokenBudget} tok, ${sourceErrors.length} source error(s)).`,
        scope: { ...request.scope },
        ...(sourceErrors.length > 0
          ? { error: `${sourceErrors.length} context source(s) failed.` }
          : {}),
        payload: trace,
      });
    }

    return {
      prompt: sections.join("\n\n"),
      includedItems,
      trace,
    };
  }
}
