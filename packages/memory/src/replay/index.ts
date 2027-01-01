import {
  Cortex,
  type ContextSelectionStrategy,
  type Memory,
  type MemoryScope,
  type RankingStrategy,
  type RetrievalCandidateTrace,
  type SearchStrategy,
  type SelectionStrategy,
} from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { estimateTokens } from "../context";
import { BasicMemoryFormer } from "../formation";
import { LocalHashEmbedder } from "../retrieval";
import {
  BM25Search,
  CosineRanking,
  DiversityAwareSelector,
  HybridSearch,
  MMRRetriever,
  ReciprocalRankFusion,
  RelevanceFirstSelector,
  ThresholdRetriever,
  TokenBudgetGreedySelector,
  TopKRetriever,
  VectorSearch,
  WeightedFusionRanker,
} from "../strategies";

export interface ReplayPipelineSpec {
  label: string;
  searcher: SearchStrategy;
  ranker: RankingStrategy;
  retriever: SelectionStrategy;
  contextSelector?: ContextSelectionStrategy;
}

export interface ReplayRunSummary {
  label: string;
  strategies: {
    search: string;
    ranking: string;
    retrieval: string;
    context: string;
  };
  selected: RetrievalCandidateTrace[];
  rejected: RetrievalCandidateTrace[];
  latencyMs: number;
  tokensUsed: number;
  contextSize: number;
  finalContext: string;
  recallAtK?: number;
  precisionAtK?: number;
  mrr?: number;
}

export interface RankingShift {
  memoryId: string;
  content: string;
  originalRank: number | null;
  replayRank: number | null;
  delta: number | null;
  statusChange: "kept" | "added" | "dropped" | "unchanged_rejected";
}

export interface ReplayComparisonResult {
  query: string;
  limit: number;
  tokenBudget: number;
  mutatedProduction: false;
  original: ReplayRunSummary;
  replay: ReplayRunSummary;
  rankingChanges: RankingShift[];
  deltas: {
    latencyMs: number;
    tokensUsed: number;
    contextSize: number;
    recallAtK: number | null;
    precisionAtK: number | null;
    mrr: number | null;
  };
}

export function buildReplaySpec(params: {
  label?: string;
  search?: string;
  ranking?: string;
  retrieval?: string;
  context?: string;
  semanticWeight?: number;
  lambda?: number;
  threshold?: number;
}): ReplayPipelineSpec {
  const sw = params.semanticWeight ?? 0.7;
  const searcher =
    params.search === "bm25"
      ? new BM25Search()
      : params.search === "vector"
        ? new VectorSearch()
        : new HybridSearch({
            semanticWeight: sw,
            keywordWeight: Math.max(0, 1 - sw),
          });
  const ranker =
    params.ranking === "cosine"
      ? new CosineRanking()
      : params.ranking === "weighted"
        ? new WeightedFusionRanker()
        : new ReciprocalRankFusion({ k: 60 });
  const retriever =
    params.retrieval === "topk"
      ? new TopKRetriever()
      : params.retrieval === "threshold"
        ? new ThresholdRetriever({ minScore: params.threshold ?? 0.3 })
        : new MMRRetriever({ lambda: params.lambda ?? 0.6 });
  const contextSelector =
    params.context === "greedy"
      ? new TokenBudgetGreedySelector()
      : params.context === "diversity"
        ? new DiversityAwareSelector()
        : new RelevanceFirstSelector();

  return {
    label:
      params.label ??
      `${searcher.name} → ${ranker.name} → ${retriever.name}`,
    searcher,
    ranker,
    retriever,
    contextSelector,
  };
}

async function runSnapshot(params: {
  memories: Memory[];
  query: string;
  scope: MemoryScope;
  limit: number;
  tokenBudget: number;
  spec: ReplayPipelineSpec;
  expectedTerms?: string[];
}): Promise<ReplayRunSummary> {
  // Always clone into an isolated InMemoryStore so replays never mutate production data
  const store = new InMemoryStore();
  for (const mem of params.memories) {
    await store.create({
      ...mem,
      scope: { ...mem.scope },
      ...(mem.embedding ? { embedding: [...mem.embedding] } : {}),
    });
  }

  const embedder = new LocalHashEmbedder(128);
  const cortex = new Cortex({
    store,
    former: new BasicMemoryFormer(),
    searcher: params.spec.searcher,
    ranker: params.spec.ranker,
    retriever: params.spec.retriever,
    contextSelector: params.spec.contextSelector ?? new RelevanceFirstSelector(),
    embedder,
    traceStore: new InMemoryTraceStore(),
  });

  const recalled = await cortex.recall({
    query: params.query,
    scope: params.scope,
    limit: params.limit,
  });
  const ctx = await cortex.selectContext(
    params.query,
    recalled.memories,
    params.tokenBudget,
    { scope: params.scope },
  );
  const finalContext = ctx.selected
    .map((h) => `- ${h.memory.content}`)
    .join("\n");
  const contextSize = ctx.selected.reduce(
    (sum, h) => sum + estimateTokens(h.memory.content),
    0,
  );

  let recallAtK: number | undefined;
  let precisionAtK: number | undefined;
  let mrr: number | undefined;
  if (params.expectedTerms && params.expectedTerms.length > 0) {
    const terms = params.expectedTerms.map((t) => t.toLowerCase());
    const texts = recalled.memories.map((m) => m.content.toLowerCase());
    const found = terms.filter((t) => texts.some((x) => x.includes(t))).length;
    recallAtK = found / terms.length;
    precisionAtK =
      recalled.memories.length > 0
        ? recalled.memories.filter((m) =>
            terms.some((t) => m.content.toLowerCase().includes(t)),
          ).length / recalled.memories.length
        : 0;
    const first = recalled.memories.findIndex((m) =>
      terms.some((t) => m.content.toLowerCase().includes(t)),
    );
    mrr = first >= 0 ? 1 / (first + 1) : 0;
  }

  return {
    label: params.spec.label,
    strategies: {
      search: params.spec.searcher.name,
      ranking: params.spec.ranker.name,
      retrieval: params.spec.retriever.name,
      context: params.spec.contextSelector?.name ?? "relevance-first",
    },
    selected: recalled.trace.candidates.filter((c) => c.selected),
    rejected: recalled.trace.candidates.filter((c) => !c.selected),
    latencyMs: recalled.trace.durationMs,
    tokensUsed: ctx.tokensUsed,
    contextSize,
    finalContext,
    ...(recallAtK !== undefined ? { recallAtK } : {}),
    ...(precisionAtK !== undefined ? { precisionAtK } : {}),
    ...(mrr !== undefined ? { mrr } : {}),
  };
}

export async function replayRetrieval(params: {
  memories: Memory[];
  query: string;
  scope: MemoryScope;
  limit?: number;
  tokenBudget?: number;
  expectedTerms?: string[];
  original: ReplayPipelineSpec;
  replay: ReplayPipelineSpec;
}): Promise<ReplayComparisonResult> {
  const limit = params.limit ?? 5;
  const tokenBudget = params.tokenBudget ?? 96;

  const [original, replay] = await Promise.all([
    runSnapshot({ ...params, limit, tokenBudget, spec: params.original }),
    runSnapshot({ ...params, limit, tokenBudget, spec: params.replay }),
  ]);

  const origSel = new Map(original.selected.map((c, i) => [c.memoryId, i + 1]));
  const repSel = new Map(replay.selected.map((c, i) => [c.memoryId, i + 1]));
  const contentById = new Map<string, string>();
  for (const mem of params.memories) contentById.set(mem.id, mem.content);

  const allIds = new Set([
    ...original.selected.map((c) => c.memoryId),
    ...replay.selected.map((c) => c.memoryId),
    ...original.rejected.map((c) => c.memoryId),
    ...replay.rejected.map((c) => c.memoryId),
  ]);

  const rankingChanges: RankingShift[] = [];
  for (const id of allIds) {
    const oRank = origSel.get(id) ?? null;
    const rRank = repSel.get(id) ?? null;
    const statusChange: RankingShift["statusChange"] =
      oRank !== null && rRank !== null
        ? "kept"
        : oRank === null && rRank !== null
          ? "added"
          : oRank !== null && rRank === null
            ? "dropped"
            : "unchanged_rejected";
    rankingChanges.push({
      memoryId: id,
      content: contentById.get(id) ?? id,
      originalRank: oRank,
      replayRank: rRank,
      delta: oRank !== null && rRank !== null ? oRank - rRank : null,
      statusChange,
    });
  }

  return {
    query: params.query,
    limit,
    tokenBudget,
    mutatedProduction: false,
    original,
    replay,
    rankingChanges,
    deltas: {
      latencyMs: replay.latencyMs - original.latencyMs,
      tokensUsed: replay.tokensUsed - original.tokensUsed,
      contextSize: replay.contextSize - original.contextSize,
      recallAtK:
        original.recallAtK !== undefined && replay.recallAtK !== undefined
          ? replay.recallAtK - original.recallAtK
          : null,
      precisionAtK:
        original.precisionAtK !== undefined && replay.precisionAtK !== undefined
          ? replay.precisionAtK - original.precisionAtK
          : null,
      mrr:
        original.mrr !== undefined && replay.mrr !== undefined
          ? replay.mrr - original.mrr
          : null,
    },
  };
}
