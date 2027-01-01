import {
  Cortex,
  redactSensitiveText,
  type MemoryScope,
  type MemoryStatus,
  type MemoryStore,
  type MemoryType,
  type RetrievalStrategy,
  type TraceRecordKind,
  type TraceStore,
} from "@abhilov/cortex-core";
import {
  BasicContextBuilder,
  BasicMemoryFormer,
  buildReplaySpec,
  CachedEmbedder,
  CortexEvaluator,
  diagnosePipelineFailure,
  HybridRetriever,
  LocalHashEmbedder,
  replayRetrieval,
  type StrategyComparisonSample,
} from "@abhilov/cortex-memory";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { JsonFileMemoryStore } from "./json-file-store";
import { JsonFileTraceStore } from "./json-file-trace-store";

export interface CortexToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const SCOPE_SCHEMA_PROPERTIES = {
  organizationId: { type: "string" },
  applicationId: { type: "string" },
  namespace: { type: "string" },
  userId: { type: "string" },
  agentId: { type: "string" },
  sessionId: { type: "string" },
};

const ALL_MEMORY_STATUSES = [
  "candidate",
  "active",
  "reinforced",
  "consolidated",
  "decayed",
  "superseded",
  "archived",
  "expired",
];

export const CORTEX_TOOL_DEFINITIONS: CortexToolDefinition[] = [
  {
    name: "cortex_remember",
    description:
      "Extract, deduplicate/reinforce, detect conflicts, redact PII, and store memories from raw text, returning created memories and FormationTrace.",
    inputSchema: {
      type: "object",
      required: ["content"],
      properties: {
        content: { type: "string", description: "Raw observation or message." },
        ...SCOPE_SCHEMA_PROPERTIES,
        source: { type: "string" },
        correlationId: { type: "string" },
      },
    },
  },
  {
    name: "cortex_recall",
    description:
      "Retrieve relevant memories using hybrid semantic + lexical + importance + recency + reranking, returning memories and full RetrievalTrace.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string", description: "Natural language recall query." },
        ...SCOPE_SCHEMA_PROPERTIES,
        limit: { type: "number", default: 5 },
        strategy: {
          type: "string",
          enum: ["hybrid", "semantic", "lexical"],
          default: "hybrid",
        },
        asOf: {
          type: "string",
          description: "Optional ISO date for point-in-time temporal recall.",
        },
      },
    },
  },
  {
    name: "cortex_forget",
    description: "Delete a memory record by ID.",
    inputSchema: {
      type: "object",
      required: ["memoryId"],
      properties: {
        memoryId: { type: "string" },
      },
    },
  },
  {
    name: "cortex_build_context",
    description:
      "Build token-budgeted model context distinguishing available, retrieved, selected, and injected memories with deduplication and compression.",
    inputSchema: {
      type: "object",
      required: ["query", "tokenBudget"],
      properties: {
        query: { type: "string" },
        tokenBudget: { type: "number" },
        maxMemories: { type: "number", default: 5 },
        minScore: { type: "number", default: 0 },
        deduplicate: { type: "boolean", default: true },
        compress: { type: "boolean", default: false },
        ...SCOPE_SCHEMA_PROPERTIES,
      },
    },
  },
  {
    name: "cortex_list_memories",
    description:
      "List stored memories filtered by hierarchical scope, lifecycle status, or memory type.",
    inputSchema: {
      type: "object",
      properties: {
        ...SCOPE_SCHEMA_PROPERTIES,
        type: {
          type: "string",
          enum: ["semantic", "episodic", "procedural", "entity"],
        },
        status: {
          type: "string",
          enum: ALL_MEMORY_STATUSES,
        },
      },
    },
  },
  {
    name: "cortex_diagnose",
    description:
      "Diagnose why an expected memory did not appear in recall, context, or model output across all 7 pipeline stages.",
    inputSchema: {
      type: "object",
      required: ["query", "expectedTerm"],
      properties: {
        query: { type: "string" },
        expectedTerm: { type: "string" },
        modelOutput: { type: "string" },
        limit: { type: "number", default: 5 },
        ...SCOPE_SCHEMA_PROPERTIES,
      },
    },
  },
  {
    name: "cortex_get_traces",
    description:
      "Query structured observability traces recorded across formation, storage, lifecycle, retrieval, context, and model calls.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: [
            "formation",
            "retrieval",
            "context",
            "lifecycle",
            "storage",
            "consolidation",
            "decay",
            "model_call",
          ],
        },
        organizationId: { type: "string" },
        applicationId: { type: "string" },
        namespace: { type: "string" },
        userId: { type: "string" },
        agentId: { type: "string" },
        correlationId: { type: "string" },
        limit: { type: "number", default: 50 },
      },
    },
  },
  {
    name: "cortex_memory_history",
    description:
      "Return the complete versioned lifecycle history (fromStatus, toStatus, strategy, reasons) for a single memory ID.",
    inputSchema: {
      type: "object",
      required: ["memoryId"],
      properties: {
        memoryId: { type: "string" },
      },
    },
  },
  {
    name: "cortex_memory_at",
    description:
      "Time-travel query reconstructing a memory's content, lifecycle status, and version at a specific ISO timestamp.",
    inputSchema: {
      type: "object",
      required: ["memoryId", "timestamp"],
      properties: {
        memoryId: { type: "string" },
        timestamp: {
          type: "string",
          description: "ISO-8601 timestamp to inspect.",
        },
      },
    },
  },
  {
    name: "cortex_replay",
    description:
      "Non-mutating side-by-side retrieval replay over a frozen memory snapshot comparing Original vs Replay pipelines, rank shifts, and metric deltas.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string" },
        ...SCOPE_SCHEMA_PROPERTIES,
        limit: { type: "number", default: 5 },
        tokenBudget: { type: "number", default: 96 },
        expectedTerms: { type: "array", items: { type: "string" } },
        original: {
          type: "object",
          properties: {
            search: { type: "string", enum: ["bm25", "vector", "hybrid"] },
            ranking: { type: "string", enum: ["cosine", "weighted", "rrf"] },
            retrieval: { type: "string", enum: ["topk", "threshold", "mmr"] },
            context: { type: "string", enum: ["relevance", "greedy", "diversity"] },
            semanticWeight: { type: "number" },
            lambda: { type: "number" },
            threshold: { type: "number" },
          },
        },
        replay: {
          type: "object",
          properties: {
            search: { type: "string", enum: ["bm25", "vector", "hybrid"] },
            ranking: { type: "string", enum: ["cosine", "weighted", "rrf"] },
            retrieval: { type: "string", enum: ["topk", "threshold", "mmr"] },
            context: { type: "string", enum: ["relevance", "greedy", "diversity"] },
            semanticWeight: { type: "number" },
            lambda: { type: "number" },
            threshold: { type: "number" },
          },
        },
      },
    },
  },
  {
    name: "cortex_eval_compare",
    description:
      "Benchmark named retrieval pipelines (bm25, vector, hybrid, hybrid-mmr, hybrid-threshold) on Recall@K, Precision@K, MRR, latency, and token usage.",
    inputSchema: {
      type: "object",
      properties: {
        pipelines: {
          type: "array",
          items: { type: "string" },
          description: "Pipeline names such as ['bm25', 'vector', 'hybrid', 'hybrid-mmr'].",
        },
        dataset: {
          type: "array",
          items: { type: "object" },
          description: "Optional StrategyComparisonSample[] dataset.",
        },
      },
    },
  },
  {
    name: "cortex_optimize",
    description:
      "Evaluate 16 strategy combinations against latency and token objectives and return a non-mutating recommended configuration.",
    inputSchema: {
      type: "object",
      properties: {
        objective: {
          type: "object",
          properties: {
            recall: { type: ["string", "number"] },
            latency: { type: "string", description: "e.g. '<50ms'" },
            contextTokens: { type: "string", description: "e.g. '<3000'" },
          },
        },
        dataset: {
          type: "array",
          items: { type: "object" },
        },
      },
    },
  },
];

function extractScope(args: Record<string, unknown>): MemoryScope {
  const scope: MemoryScope = {};
  if (typeof args.organizationId === "string" && args.organizationId.trim()) {
    scope.organizationId = args.organizationId.trim();
  }
  if (typeof args.applicationId === "string" && args.applicationId.trim()) {
    scope.applicationId = args.applicationId.trim();
  }
  if (typeof args.namespace === "string" && args.namespace.trim()) {
    scope.namespace = args.namespace.trim();
  }
  if (typeof args.userId === "string" && args.userId.trim()) {
    scope.userId = args.userId.trim();
  }
  if (typeof args.agentId === "string" && args.agentId.trim()) {
    scope.agentId = args.agentId.trim();
  }
  if (typeof args.sessionId === "string" && args.sessionId.trim()) {
    scope.sessionId = args.sessionId.trim();
  }
  return scope;
}

function asSpecParams(raw: unknown): Parameters<typeof buildReplaySpec>[0] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const o = raw as Record<string, unknown>;
  return {
    search: typeof o.search === "string" ? o.search : undefined,
    ranking: typeof o.ranking === "string" ? o.ranking : undefined,
    retrieval: typeof o.retrieval === "string" ? o.retrieval : undefined,
    context: typeof o.context === "string" ? o.context : undefined,
    semanticWeight: typeof o.semanticWeight === "number" ? o.semanticWeight : undefined,
    lambda: typeof o.lambda === "number" ? o.lambda : undefined,
    threshold: typeof o.threshold === "number" ? o.threshold : undefined,
  };
}

export interface CortexToolServiceOptions {
  dataPath?: string;
  tracePath?: string;
  store?: MemoryStore;
  traceStore?: TraceStore;
  redact?: boolean;
}

export class CortexToolService {
  readonly store: MemoryStore;
  readonly traceStore: TraceStore;
  readonly embedder = new CachedEmbedder(new LocalHashEmbedder(128));
  readonly retriever: HybridRetriever;
  readonly contextBuilder: BasicContextBuilder;
  readonly cortex: Cortex;

  constructor(options: CortexToolServiceOptions = {}) {
    this.store =
      options.store ??
      (options.dataPath
        ? new JsonFileMemoryStore(options.dataPath)
        : new InMemoryStore());
    this.traceStore =
      options.traceStore ??
      (options.tracePath
        ? new JsonFileTraceStore(options.tracePath)
        : new InMemoryTraceStore());
    this.retriever = new HybridRetriever({
      store: this.store,
      embedder: this.embedder,
    });
    this.contextBuilder = new BasicContextBuilder({
      store: this.store,
      retriever: this.retriever,
      embedder: this.embedder,
      traceStore: this.traceStore,
    });
    this.cortex = new Cortex({
      store: this.store,
      former: new BasicMemoryFormer(),
      retriever: this.retriever,
      evaluator: new CortexEvaluator(),
      embedder: this.embedder,
      traceStore: this.traceStore,
      ...(options.redact !== false ? { redactor: redactSensitiveText } : {}),
    });
  }

  async callTool(
    name: string,
    rawArgs: Record<string, unknown> = {},
  ): Promise<unknown> {
    const scope = extractScope(rawArgs);

    switch (name) {
      case "cortex_remember": {
        if (typeof rawArgs.content !== "string") {
          throw new Error("cortex_remember requires string field 'content'.");
        }
        return this.cortex.remember({
          content: rawArgs.content,
          scope,
          source:
            typeof rawArgs.source === "string" ? rawArgs.source : "mcp-plugin",
          correlationId:
            typeof rawArgs.correlationId === "string"
              ? rawArgs.correlationId
              : undefined,
        });
      }

      case "cortex_recall": {
        if (typeof rawArgs.query !== "string") {
          throw new Error("cortex_recall requires string field 'query'.");
        }
        const asOfRaw =
          typeof rawArgs.asOf === "string" ? new Date(rawArgs.asOf) : undefined;
        return this.cortex.recall({
          query: rawArgs.query,
          scope,
          limit: typeof rawArgs.limit === "number" ? rawArgs.limit : 5,
          strategy:
            rawArgs.strategy === "semantic" ||
            rawArgs.strategy === "lexical" ||
            rawArgs.strategy === "hybrid"
              ? (rawArgs.strategy as RetrievalStrategy)
              : "hybrid",
          ...(asOfRaw && !Number.isNaN(asOfRaw.getTime())
            ? { asOf: asOfRaw }
            : {}),
        });
      }

      case "cortex_forget": {
        if (typeof rawArgs.memoryId !== "string") {
          throw new Error("cortex_forget requires string field 'memoryId'.");
        }
        const deleted = await this.cortex.forget(rawArgs.memoryId);
        return { memoryId: rawArgs.memoryId, deleted };
      }

      case "cortex_build_context": {
        if (typeof rawArgs.query !== "string") {
          throw new Error(
            "cortex_build_context requires string field 'query'.",
          );
        }
        if (typeof rawArgs.tokenBudget !== "number") {
          throw new Error(
            "cortex_build_context requires number field 'tokenBudget'.",
          );
        }
        return this.contextBuilder.build({
          query: rawArgs.query,
          scope,
          tokenBudget: rawArgs.tokenBudget,
          maxMemories:
            typeof rawArgs.maxMemories === "number" ? rawArgs.maxMemories : 5,
          minScore:
            typeof rawArgs.minScore === "number" ? rawArgs.minScore : 0,
          deduplicate:
            typeof rawArgs.deduplicate === "boolean"
              ? rawArgs.deduplicate
              : true,
          compress:
            typeof rawArgs.compress === "boolean" ? rawArgs.compress : false,
        });
      }

      case "cortex_list_memories": {
        const memories = await this.store.list({
          organizationId: scope.organizationId,
          applicationId: scope.applicationId,
          namespace: scope.namespace,
          userId: scope.userId,
          agentId: scope.agentId,
          sessionId: scope.sessionId,
          type:
            typeof rawArgs.type === "string"
              ? (rawArgs.type as MemoryType)
              : undefined,
          status:
            typeof rawArgs.status === "string"
              ? (rawArgs.status as MemoryStatus)
              : undefined,
        });
        return { count: memories.length, memories };
      }

      case "cortex_diagnose": {
        if (
          typeof rawArgs.query !== "string" ||
          typeof rawArgs.expectedTerm !== "string"
        ) {
          throw new Error(
            "cortex_diagnose requires string fields 'query' and 'expectedTerm'.",
          );
        }
        return diagnosePipelineFailure({
          query: rawArgs.query,
          expectedTerm: rawArgs.expectedTerm,
          scope,
          store: this.store,
          retriever: this.retriever,
          limit: typeof rawArgs.limit === "number" ? rawArgs.limit : 5,
          modelOutput:
            typeof rawArgs.modelOutput === "string"
              ? rawArgs.modelOutput
              : undefined,
        });
      }

      case "cortex_get_traces": {
        const traces = await this.traceStore.list({
          kind:
            typeof rawArgs.kind === "string"
              ? (rawArgs.kind as TraceRecordKind)
              : undefined,
          correlationId:
            typeof rawArgs.correlationId === "string"
              ? rawArgs.correlationId
              : undefined,
          organizationId: scope.organizationId,
          applicationId: scope.applicationId,
          namespace: scope.namespace,
          userId: scope.userId,
          agentId: scope.agentId,
          limit: typeof rawArgs.limit === "number" ? rawArgs.limit : 50,
        });
        return { count: traces.length, traces };
      }

      case "cortex_memory_history": {
        if (typeof rawArgs.memoryId !== "string") {
          throw new Error(
            "cortex_memory_history requires string field 'memoryId'.",
          );
        }
        const history = await this.cortex.memory.history(rawArgs.memoryId);
        return { memoryId: rawArgs.memoryId, count: history.length, history };
      }

      case "cortex_memory_at": {
        if (
          typeof rawArgs.memoryId !== "string" ||
          typeof rawArgs.timestamp !== "string"
        ) {
          throw new Error(
            "cortex_memory_at requires string fields 'memoryId' and 'timestamp'.",
          );
        }
        return this.cortex.memory.at({
          memoryId: rawArgs.memoryId,
          timestamp: rawArgs.timestamp,
        });
      }

      case "cortex_replay": {
        if (typeof rawArgs.query !== "string") {
          throw new Error("cortex_replay requires string field 'query'.");
        }
        const memories = await this.store.list({
          organizationId: scope.organizationId,
          applicationId: scope.applicationId,
          namespace: scope.namespace,
          userId: scope.userId,
          agentId: scope.agentId,
          sessionId: scope.sessionId,
        });
        return replayRetrieval({
          memories,
          query: rawArgs.query,
          scope,
          limit: typeof rawArgs.limit === "number" ? rawArgs.limit : 5,
          tokenBudget:
            typeof rawArgs.tokenBudget === "number" ? rawArgs.tokenBudget : 96,
          expectedTerms: Array.isArray(rawArgs.expectedTerms)
            ? (rawArgs.expectedTerms as string[])
            : undefined,
          original: buildReplaySpec(asSpecParams(rawArgs.original)),
          replay: buildReplaySpec(asSpecParams(rawArgs.replay)),
        });
      }

      case "cortex_eval_compare": {
        const pipelines = Array.isArray(rawArgs.pipelines)
          ? (rawArgs.pipelines as string[])
          : undefined;
        const dataset = Array.isArray(rawArgs.dataset)
          ? (rawArgs.dataset as StrategyComparisonSample[])
          : undefined;
        return this.cortex.evals.compare({ pipelines, dataset });
      }

      case "cortex_optimize": {
        const objective =
          rawArgs.objective && typeof rawArgs.objective === "object"
            ? (rawArgs.objective as {
                recall?: "maximize" | number;
                latency?: string;
                contextTokens?: string;
              })
            : undefined;
        const dataset = Array.isArray(rawArgs.dataset)
          ? (rawArgs.dataset as StrategyComparisonSample[])
          : undefined;
        return this.cortex.optimize({ objective, dataset });
      }

      default:
        throw new Error(`Unknown Cortex tool: "${name}".`);
    }
  }
}
