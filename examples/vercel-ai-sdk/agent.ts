import { Cortex } from "@abhilov/cortex-core";
import {
  BasicMemoryFormer,
  ContextEngine,
  createCortexTurnRunner,
  HybridRetriever,
  LocalHashEmbedder,
} from "@abhilov/cortex-memory";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";

/**
 * Framework-agnostic wrapper for Vercel AI SDK (`generateText` / `streamText`).
 * Pass your real `generateText` function from the `ai` package.
 */
export async function runWithCortexMemory(params: {
  userId: string;
  userMessage: string;
  generateText: (input: { system: string; prompt: string }) => Promise<{
    text: string;
    promptTokens?: number;
    completionTokens?: number;
    model?: string;
  }>;
}) {
  const store = new InMemoryStore();
  const embedder = new LocalHashEmbedder(128);
  const retriever = new HybridRetriever({ store, embedder });
  const traceStore = new InMemoryTraceStore();
  const cortex = new Cortex({
    store,
    former: new BasicMemoryFormer(),
    retriever,
    embedder,
    traceStore,
  });
  const runner = createCortexTurnRunner({
    cortex,
    contextEngine: new ContextEngine({ embedder, traceStore }),
    traceStore,
    defaultTokenBudget: 320,
  });

  const scope = { namespace: "ai-sdk", userId: params.userId };
  const pre = await runner.beforeTurn({
    query: params.userMessage,
    scope,
    systemPrompt: "You are a helpful assistant with observable memory.",
  });

  const startedAt = Date.now();
  const result = await params.generateText({
    system: pre.prompt,
    prompt: params.userMessage,
  });

  await runner.afterTurn({
    correlationId: pre.correlationId,
    scope,
    userMessage: params.userMessage,
    assistantMessage: result.text,
    provider: "vercel-ai-sdk",
    model: result.model ?? "configured-model",
    promptTokens: result.promptTokens ?? pre.context.trace.tokensUsed,
    completionTokens: result.completionTokens ?? 0,
    latencyMs: Date.now() - startedAt,
  });

  return {
    correlationId: pre.correlationId,
    text: result.text,
    trace: pre.context.trace,
  };
}
