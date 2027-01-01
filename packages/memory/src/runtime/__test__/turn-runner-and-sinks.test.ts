import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { describe, expect, it, vi } from "vitest";
import { BasicMemoryFormer } from "../../formation";
import { HybridRetriever } from "../../retrieval";
import {
  createCortexTurnRunner,
  createJsonlTraceSink,
  createWebhookTraceSink,
} from "../index";

describe("createCortexTurnRunner and TraceSinks", () => {
  it("correlates beforeTurn and afterTurn traces and forwards to JSONL/webhook sinks", async () => {
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const lines: string[] = [];
    const webhookCalls: Array<{ url: string; body: string }> = [];

    traceStore.addSink(createJsonlTraceSink((line) => lines.push(line)));
    traceStore.addSink(
      createWebhookTraceSink({
        url: "https://collector.example.com/traces",
        fetchImpl: vi.fn(async (url, init) => {
          webhookCalls.push({ url: String(url), body: String(init?.body ?? "") });
          return new Response("ok", { status: 200 });
        }) as typeof fetch,
      }),
    );

    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever: new HybridRetriever({ store }),
      traceStore,
    });
    const runner = createCortexTurnRunner({ cortex, traceStore });
    const scope = { namespace: "chat", userId: "u1" };

    await cortex.remember({
      content: "I prefer TypeScript for backend services.",
      scope,
    });

    const pre = await runner.beforeTurn({
      query: "backend language",
      scope,
      correlationId: "turn_123",
      systemPrompt: "Be brief.",
      tokenBudget: 120,
    });
    expect(pre.correlationId).toBe("turn_123");
    expect(pre.prompt).toContain("Be brief.");

    await runner.afterTurn({
      correlationId: "turn_123",
      scope,
      userMessage: "I also use Vitest for unit tests.",
      provider: "openai",
      model: "gpt-4o-mini",
      promptTokens: 48,
      completionTokens: 16,
      costUsd: 0.00012,
      latencyMs: 180,
    });

    const correlated = await traceStore.list({ correlationId: "turn_123" });
    const kinds = new Set(correlated.map((t) => t.kind));
    expect(kinds.has("retrieval")).toBe(true);
    expect(kinds.has("context")).toBe(true);
    expect(kinds.has("formation")).toBe(true);
    expect(kinds.has("storage")).toBe(true);
    expect(kinds.has("model_call")).toBe(true);

    expect(lines.length).toBeGreaterThanOrEqual(5);
    expect(JSON.parse(lines[0]!).timestamp).toBeTruthy();
    expect(webhookCalls.length).toBeGreaterThanOrEqual(5);
    expect(webhookCalls[0]?.url).toBe("https://collector.example.com/traces");
  });
});
