import type { TraceRecord, TraceStore } from "@abhilov/cortex-core";
import { describe, expect, it, vi } from "vitest";
import {
  AnthropicLLMProvider,
  LLMMemoryFormer,
  OpenAICompatibleEmbedder,
  OpenAICompatibleLLMProvider,
} from "../index";

function makeMemoryTraceStore(): TraceStore {
  const rows: TraceRecord[] = [];
  return {
    async record(entry) { rows.push(entry); return entry; },
    async list(filter) {
      return filter?.kind ? rows.filter((r) => r.kind === filter.kind) : rows;
    },
    async clear() { rows.length = 0; },
  };
}

describe("@abhilov/cortex-adapter-providers", () => {
  it("runs OpenAI-compatible LLM, embedder, and LLMMemoryFormer with model_call tracing", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/chat/completions")) {
        return new Response(
          JSON.stringify({
            model: "gpt-4o-mini",
            usage: { prompt_tokens: 40, completion_tokens: 30 },
            choices: [
              {
                message: {
                  content:
                    '```json\n[{"content":"User prefers TypeScript.","type":"semantic","importance":0.9,"confidence":0.95,"decision":"store","reason":"Explicit preference."},{"content":"Hi","decision":"skip","reason":"Greeting."}]\n```',
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/embeddings")) {
        return new Response(
          JSON.stringify({ data: [{ embedding: [0.1, 0.2, 0.3] }] }),
          { status: 200 },
        );
      }
      if (url.endsWith("/messages")) {
        return new Response(
          JSON.stringify({
            model: "claude-sonnet-4",
            usage: { input_tokens: 12, output_tokens: 8 },
            content: [{ type: "text", text: "Hello from Claude." }],
          }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const traceStore = makeMemoryTraceStore();
    const llm = new OpenAICompatibleLLMProvider({
      apiKey: "sk_test",
      model: "gpt-4o-mini",
      costPer1kInputUsd: 0.00015,
      costPer1kOutputUsd: 0.0006,
      fetchImpl: fetchMock,
    });
    const former = new LLMMemoryFormer({ llm, traceStore });
    const formed = await former.form({
      content: "Hi, I prefer TypeScript.",
      scope: { userId: "u1" },
      correlationId: "corr_llm",
    });
    expect(formed.candidates).toHaveLength(1);
    expect(formed.trace.acceptedCount).toBe(1);
    expect(formed.trace.skippedCount).toBe(1);
    const traces = await traceStore.list({ kind: "model_call" });
    expect(traces).toHaveLength(1);
    expect(traces[0]?.correlationId).toBe("corr_llm");

    const embedder = new OpenAICompatibleEmbedder({
      model: "text-embedding-3-small",
      fetchImpl: fetchMock,
    });
    expect(await embedder.embed("hello")).toEqual([0.1, 0.2, 0.3]);

    const claude = new AnthropicLLMProvider({
      apiKey: "ant_test",
      model: "claude-sonnet-4",
      fetchImpl: fetchMock,
    });
    const claudeRes = await claude.generate("hi");
    expect(claudeRes.text).toBe("Hello from Claude.");
    expect(claudeRes.inputTokens).toBe(12);
  });
});
