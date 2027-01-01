import type {
  ContextBuilder,
  ContextFormat,
  ContextItemTrace,
  ContextPriorityOrder,
  ContextRequest,
  ContextResult,
  ContextTrace,
  EmbeddingProvider,
  Memory,
  MemoryStore,
  Retriever,
  TraceStore,
} from "@abhilov/cortex-core";
import { cosineSimilarity, LocalHashEmbedder } from "../retrieval";

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}

const FILLER_PREFIXES = [
  /^(?:just so you know,?\s*)/i,
  /^(?:actually,?\s*)/i,
  /^(?:basically,?\s*)/i,
  /^(?:i think\s+(?:that\s+)?)/i,
  /^(?:to be honest,?\s*)/i,
  /^(?:please remember that\s+)/i,
  /^(?:remember that\s+)/i,
  /^(?:note that\s+)/i,
];

export function compressMemoryText(text: string): string {
  let result = text.replace(/\s+/g, " ").trim();

  for (const pattern of FILLER_PREFIXES) {
    result = result.replace(pattern, "");
  }

  result = result
    .replace(/\bprimarily\s+/gi, "")
    .replace(/\bautomated\s+/gi, "")
    .replace(/\bin order to\b/gi, "to")
    .replace(/\s+because of the fact that\b/gi, " because")
    .replace(/\.+$/, "")
    .trim();

  if (result.length > 0 && /^[a-z]/.test(result)) {
    result = result[0]!.toUpperCase() + result.slice(1);
  }

  return result;
}

function formatLines(lines: string[], format: ContextFormat): string {
  if (lines.length === 0) return "";
  if (format === "numbered") {
    return lines.map((line, index) => `${index + 1}. ${line}`).join("\n");
  }
  if (format === "plain") {
    return lines.join("\n");
  }
  return lines.map((line) => `- ${line}`).join("\n");
}

export interface BasicContextBuilderOptions {
  store: MemoryStore;
  retriever: Retriever;
  embedder?: EmbeddingProvider;
  traceStore?: TraceStore;
  deduplicateThreshold?: number;
  now?: () => Date;
}

let ctxTraceSeq = 0;

export class BasicContextBuilder implements ContextBuilder {
  private readonly store: MemoryStore;
  private readonly retriever: Retriever;
  private readonly embedder: EmbeddingProvider;
  private readonly traceStore?: TraceStore;
  private readonly deduplicateThreshold: number;
  private readonly now: () => Date;

  constructor(options: BasicContextBuilderOptions) {
    this.store = options.store;
    this.retriever = options.retriever;
    this.embedder = options.embedder ?? new LocalHashEmbedder();
    this.traceStore = options.traceStore;
    this.deduplicateThreshold = options.deduplicateThreshold ?? 0.85;
    this.now = options.now ?? (() => new Date());
  }

  async build(request: ContextRequest): Promise<ContextResult> {
    const startedAt = performance.now();

    const available = await this.store.list({
      organizationId: request.scope.organizationId,
      applicationId: request.scope.applicationId,
      namespace: request.scope.namespace,
      userId: request.scope.userId,
      agentId: request.scope.agentId,
      sessionId: request.scope.sessionId,
    });

    const retrieval = await this.retriever.retrieve({
      query: request.query,
      scope: request.scope,
      limit: request.maxMemories,
      strategy: request.strategy,
      asOf: request.asOf,
    });

    const memoryById = new Map<string, Memory>();
    for (const memory of available) {
      memoryById.set(memory.id, memory);
    }

    const tokenBudget = Math.max(0, Math.floor(request.tokenBudget));
    const minScore = request.minScore ?? 0;
    const format: ContextFormat = request.format ?? "bullets";
    const deduplicate = request.deduplicate ?? true;
    const compress = request.compress ?? false;
    const priorityOrder: ContextPriorityOrder = request.priorityOrder ?? "score";

    const orderedCandidates = [...retrieval.trace.candidates];
    if (priorityOrder === "recency") {
      orderedCandidates.sort((a, b) => {
        if (a.selected !== b.selected) return a.selected ? -1 : 1;
        return b.recencyScore - a.recencyScore;
      });
    } else if (priorityOrder === "importance") {
      orderedCandidates.sort((a, b) => {
        if (a.selected !== b.selected) return a.selected ? -1 : 1;
        return b.importanceScore - a.importanceScore;
      });
    }

    let tokensUsed = 0;
    let tokensSaved = 0;
    let deduplicatedCount = 0;
    let compressedCount = 0;

    const injectedMemories: Memory[] = [];
    const injectedLines: string[] = [];
    const injectedVectors: Array<{ id: string; vec: number[] }> = [];
    const items: ContextItemTrace[] = [];

    for (const candidate of orderedCandidates) {
      const memory = memoryById.get(candidate.memoryId);
      const rawContent =
        candidate.content ?? memory?.content ?? candidate.memoryId;
      const originalTokens = estimateTokens(rawContent);

      if (!candidate.selected) {
        items.push({
          memoryId: candidate.memoryId,
          content: rawContent,
          memoryType: candidate.memoryType ?? memory?.type,
          status: candidate.status ?? memory?.status ?? "active",
          score: candidate.finalScore,
          estimatedTokens: originalTokens,
          originalTokens,
          compressed: false,
          stage: "excluded",
          retrieved: true,
          selected: false,
          injected: false,
          reason: candidate.reason ?? "Excluded during retrieval.",
        });
        continue;
      }

      if (candidate.finalScore < minScore) {
        items.push({
          memoryId: candidate.memoryId,
          content: rawContent,
          memoryType: candidate.memoryType ?? memory?.type,
          status: candidate.status ?? memory?.status ?? "active",
          score: candidate.finalScore,
          estimatedTokens: originalTokens,
          originalTokens,
          compressed: false,
          stage: "excluded",
          retrieved: true,
          selected: true,
          injected: false,
          reason: `Excluded: score (${candidate.finalScore.toFixed(2)}) below minScore (${minScore.toFixed(2)}).`,
        });
        continue;
      }

      let candidateVec: number[] | null = null;
      if (deduplicate && injectedVectors.length > 0) {
        candidateVec =
          memory?.embedding ?? (await this.embedder.embed(rawContent));
        let duplicateOf: { id: string; sim: number } | null = null;

        for (const existing of injectedVectors) {
          const sim = cosineSimilarity(candidateVec, existing.vec);
          if (sim >= this.deduplicateThreshold) {
            duplicateOf = { id: existing.id, sim };
            break;
          }
        }

        if (duplicateOf) {
          deduplicatedCount += 1;
          items.push({
            memoryId: candidate.memoryId,
            content: rawContent,
            memoryType: candidate.memoryType ?? memory?.type,
            status: candidate.status ?? memory?.status ?? "active",
            score: candidate.finalScore,
            estimatedTokens: originalTokens,
            originalTokens,
            compressed: false,
            duplicateOfMemoryId: duplicateOf.id,
            stage: "excluded",
            retrieved: true,
            selected: true,
            injected: false,
            reason: `Excluded: near-duplicate of "${duplicateOf.id}" (similarity ${duplicateOf.sim.toFixed(2)}).`,
          });
          continue;
        }
      }

      const renderedContent = compress
        ? compressMemoryText(rawContent)
        : rawContent;
      const estimatedTokens = estimateTokens(renderedContent);
      const wasCompressed =
        compress && renderedContent.length < rawContent.length;

      if (tokensUsed + estimatedTokens > tokenBudget) {
        const remaining = Math.max(0, tokenBudget - tokensUsed);
        items.push({
          memoryId: candidate.memoryId,
          content: rawContent,
          renderedContent,
          memoryType: candidate.memoryType ?? memory?.type,
          status: candidate.status ?? memory?.status ?? "active",
          score: candidate.finalScore,
          estimatedTokens,
          originalTokens,
          compressed: wasCompressed,
          stage: "excluded",
          retrieved: true,
          selected: true,
          injected: false,
          reason: `Excluded: exceeds remaining token budget (${estimatedTokens} needed, ${remaining} remaining).`,
        });
        continue;
      }

      tokensUsed += estimatedTokens;
      if (wasCompressed) {
        compressedCount += 1;
        tokensSaved += Math.max(0, originalTokens - estimatedTokens);
      }

      if (deduplicate) {
        const vec =
          candidateVec ??
          memory?.embedding ??
          (await this.embedder.embed(rawContent));
        injectedVectors.push({ id: candidate.memoryId, vec });
      }

      if (memory) {
        injectedMemories.push(memory);
      }
      injectedLines.push(renderedContent);

      items.push({
        memoryId: candidate.memoryId,
        content: rawContent,
        renderedContent,
        memoryType: candidate.memoryType ?? memory?.type,
        status: candidate.status ?? memory?.status ?? "active",
        score: candidate.finalScore,
        estimatedTokens,
        originalTokens,
        compressed: wasCompressed,
        stage: "injected",
        retrieved: true,
        selected: true,
        injected: true,
        reason: wasCompressed
          ? `Injected (compressed ${originalTokens} -> ${estimatedTokens} tokens; ${tokensUsed} / ${tokenBudget} used).`
          : `Injected within token budget (${tokensUsed} / ${tokenBudget} tokens).`,
      });
    }

    const durationMs = performance.now() - startedAt;
    const trace: ContextTrace = {
      query: request.query,
      tokenBudget,
      tokensUsed,
      tokensRemaining: Math.max(0, tokenBudget - tokensUsed),
      tokensSaved,
      deduplicatedCount,
      compressedCount,
      priorityOrder,
      strategy: retrieval.trace.strategy,
      availableCount: available.length,
      retrievedCount: retrieval.trace.candidateCount,
      selectedCount: retrieval.trace.selectedCount,
      injectedCount: injectedLines.length,
      excludedCount: items.length - injectedLines.length,
      items,
      durationMs,
    };

    if (this.traceStore) {
      ctxTraceSeq += 1;
      await this.traceStore.record({
        id: `tr_ctx_${Date.now()}_${ctxTraceSeq}`,
        kind: "context",
        timestamp: this.now(),
        durationMs,
        summary: `Injected ${trace.injectedCount}/${trace.availableCount} (${trace.tokensUsed}/${trace.tokenBudget} tok, ${deduplicatedCount} deduped, ${tokensSaved} saved).`,
        scope: { ...request.scope },
        payload: trace,
      });
    }

    return {
      text: formatLines(injectedLines, format),
      memories: injectedMemories,
      trace,
    };
  }
}
