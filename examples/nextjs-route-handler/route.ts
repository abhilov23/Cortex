import { Cortex } from "@abhilov/cortex-core";
import {
  BasicMemoryFormer,
  ContextEngine,
  createCortexTurnRunner,
  createOtlpTraceSink,
  HybridRetriever,
  LocalHashEmbedder,
} from "@abhilov/cortex-memory";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";

const store = new InMemoryStore();
const embedder = new LocalHashEmbedder(128);
const retriever = new HybridRetriever({ store, embedder });
const traceStore = new InMemoryTraceStore();
if (process.env.OTLP_ENDPOINT) {
  traceStore.addSink(
    createOtlpTraceSink({
      endpoint: process.env.OTLP_ENDPOINT,
      serviceName: "nextjs-agent",
    }),
  );
}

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
  defaultTokenBudget: 240,
});

/**
 * Drop-in Next.js App Router POST handler (`app/api/chat/route.ts`).
 * Replace `assistantReply` with OpenAI, Anthropic, or Vercel AI SDK.
 */
export async function POST(req: Request): Promise<Response> {
  const { userId, message } = (await req.json()) as {
    userId: string;
    message: string;
  };
  const scope = { namespace: "app", userId };

  const pre = await runner.beforeTurn({
    query: message,
    scope,
    tokenBudget: 240,
    systemPrompt: "You are a concise engineering assistant.",
  });

  const startedAt = Date.now();
  const assistantReply = `Received "${message}" with ${pre.context.trace.includedCount} injected memory items.`;

  await runner.afterTurn({
    correlationId: pre.correlationId,
    scope,
    userMessage: message,
    assistantMessage: assistantReply,
    provider: "example",
    model: "replace-with-your-model",
    promptTokens: pre.context.trace.tokensUsed,
    completionTokens: 18,
    latencyMs: Date.now() - startedAt,
  });

  return Response.json({
    correlationId: pre.correlationId,
    reply: assistantReply,
    tokensUsed: pre.context.trace.tokensUsed,
    includedItems: pre.context.trace.includedCount,
  });
}
