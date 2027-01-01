import { resolve } from "node:path";
import { Cortex, redactSensitiveText } from "@abhilov/cortex-core";
import { JsonFileMemoryStore, JsonFileTraceStore } from "@abhilov/cortex-mcp";
import {
  BasicMemoryFormer,
  CachedEmbedder,
  createCortexTurnRunner,
  createJsonlTraceSink,
  HybridRetriever,
  LocalHashEmbedder,
} from "@abhilov/cortex-memory";

async function main() {
  const dataPath = resolve(process.cwd(), ".cortex-memory.json");
  const tracePath = resolve(process.cwd(), ".cortex-traces.json");

  const store = new JsonFileMemoryStore(dataPath);
  const traceStore = new JsonFileTraceStore(tracePath);
  traceStore.addSink(createJsonlTraceSink());

  const embedder = new CachedEmbedder(new LocalHashEmbedder(128));
  const retriever = new HybridRetriever({ store, embedder });
  const cortex = new Cortex({
    store,
    former: new BasicMemoryFormer(),
    retriever,
    embedder,
    traceStore,
    redactor: redactSensitiveText,
  });

  const runner = createCortexTurnRunner({ cortex, traceStore });
  const scope = { namespace: "quickstart", userId: "maya" };

  // Seed one durable memory
  await cortex.remember({
    content: "I primarily use TypeScript and pnpm for backend APIs.",
    scope,
    source: "quickstart-example",
    correlationId: "qs_seed",
  });

  // Run one full correlated agent turn
  const pre = await runner.beforeTurn({
    query: "server programming stack",
    scope,
    systemPrompt: "You are a concise engineering assistant.",
    tokenBudget: 120,
  });

  console.log("\n--- Assembled Prompt ---\n" + pre.prompt + "\n");

  await runner.afterTurn({
    correlationId: pre.correlationId,
    scope,
    userMessage: "Always run typechecks and Vitest before merging PRs.",
    provider: "demo-local",
    model: "mock-chat",
    promptTokens: pre.context.trace.tokensUsed,
    completionTokens: 18,
    latencyMs: 65,
  });

  console.log(`Saved memory -> ${dataPath}`);
  console.log(`Saved traces -> ${tracePath}`);
  console.log("Open Cortex Studio: pnpm --filter @abhilov/cortex-studio studio");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
