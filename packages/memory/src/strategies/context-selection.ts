import type {
  ContextSelectionDrop,
  ContextSelectionResult,
  ContextSelectionStrategy,
  RankedHit,
  StrategyContext,
} from "@abhilov/cortex-core";
import { estimateTokens } from "../context";
import { cosineSimilarity, LocalHashEmbedder } from "../retrieval";

const defaultEmbedder = new LocalHashEmbedder(128);

export class RelevanceFirstSelector implements ContextSelectionStrategy {
  readonly name = "relevance-first";
  readonly config: Readonly<Record<string, unknown>> = {};

  async select(
    _query: string,
    hits: RankedHit[],
    tokenBudget: number,
  ): Promise<ContextSelectionResult> {
    const ordered = [...hits].sort((a, b) => b.score - a.score);
    const selected: RankedHit[] = [];
    const dropped: ContextSelectionDrop[] = [];
    let tokensUsed = 0;

    for (const hit of ordered) {
      const tokens = estimateTokens(hit.memory.content);
      if (tokensUsed + tokens <= tokenBudget) {
        selected.push(hit);
        tokensUsed += tokens;
      } else {
        dropped.push({
          hit,
          tokens,
          reason: `Exceeds token budget (${tokensUsed + tokens} > ${tokenBudget}).`,
        });
      }
    }
    return { selected, dropped, tokensUsed, tokenBudget };
  }
}

export class TokenBudgetGreedySelector implements ContextSelectionStrategy {
  readonly name = "token-budget-greedy";
  readonly config: Readonly<Record<string, unknown>> = {};

  async select(
    _query: string,
    hits: RankedHit[],
    tokenBudget: number,
  ): Promise<ContextSelectionResult> {
    // Maximize value density (score per token) within the budget
    const ordered = [...hits]
      .map((hit) => {
        const tokens = Math.max(1, estimateTokens(hit.memory.content));
        return { hit, tokens, density: hit.score / tokens };
      })
      .sort((a, b) => b.density - a.density);

    const selected: RankedHit[] = [];
    const dropped: ContextSelectionDrop[] = [];
    let tokensUsed = 0;

    for (const item of ordered) {
      if (tokensUsed + item.tokens <= tokenBudget) {
        selected.push(item.hit);
        tokensUsed += item.tokens;
      } else {
        dropped.push({
          hit: item.hit,
          tokens: item.tokens,
          reason: `Greedy density ${item.density.toFixed(4)} did not fit (${tokensUsed + item.tokens} > ${tokenBudget}).`,
        });
      }
    }
    return { selected, dropped, tokensUsed, tokenBudget };
  }
}

export interface DiversityAwareSelectorOptions {
  maxSimilarity?: number;
}

export class DiversityAwareSelector implements ContextSelectionStrategy {
  readonly name = "diversity-aware";
  readonly config: Readonly<Record<string, unknown>>;
  private readonly maxSimilarity: number;

  constructor(options: DiversityAwareSelectorOptions = {}) {
    this.maxSimilarity = options.maxSimilarity ?? 0.82;
    this.config = { maxSimilarity: this.maxSimilarity };
  }

  async select(
    _query: string,
    hits: RankedHit[],
    tokenBudget: number,
    context: StrategyContext,
  ): Promise<ContextSelectionResult> {
    const embedder = context.embedder ?? defaultEmbedder;
    const vecs = new Map<string, number[]>();
    for (const hit of hits) {
      vecs.set(
        hit.memory.id,
        hit.memory.embedding ?? (await embedder.embed(hit.memory.content)),
      );
    }

    const ordered = [...hits].sort((a, b) => b.score - a.score);
    const selected: RankedHit[] = [];
    const dropped: ContextSelectionDrop[] = [];
    let tokensUsed = 0;

    for (const hit of ordered) {
      const tokens = estimateTokens(hit.memory.content);
      const vec = vecs.get(hit.memory.id)!;
      const tooSimilar = selected.some(
        (s) => cosineSimilarity(vec, vecs.get(s.memory.id)!) >= this.maxSimilarity,
      );
      if (tooSimilar) {
        dropped.push({
          hit,
          tokens,
          reason: `Skipped for diversity (cosine >= ${this.maxSimilarity} to already selected item).`,
        });
        continue;
      }
      if (tokensUsed + tokens <= tokenBudget) {
        selected.push(hit);
        tokensUsed += tokens;
      } else {
        dropped.push({
          hit,
          tokens,
          reason: `Exceeds token budget (${tokensUsed + tokens} > ${tokenBudget}).`,
        });
      }
    }

    return { selected, dropped, tokensUsed, tokenBudget };
  }
}
