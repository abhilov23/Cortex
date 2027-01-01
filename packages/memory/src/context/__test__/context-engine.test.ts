import { describe, expect, it } from "vitest";
import { InMemoryTraceStore } from "@abhilov/cortex-storage";
import { ContextEngine } from "../context-engine";

describe("ContextEngine", () => {
  it("combines multiple sources, deduplicates, preserves system prompt, isolates failures, and tracks budget", async () => {
    const traceStore = new InMemoryTraceStore();
    const engine = new ContextEngine({ traceStore });

    const result = await engine.assemble({
      query: "backend language",
      scope: { userId: "u1" },
      tokenBudget: 70,
      correlationId: "req_ctx_1",
      deduplicate: true,
      compress: true,
      staticItems: [
        {
          id: "sys_1",
          sourceKind: "system",
          label: "System prompt",
          content: "You are a concise TypeScript engineering assistant.",
          priority: 100,
        },
        {
          id: "mem_1",
          sourceKind: "memory",
          label: "Memory",
          content: "Remember that I primarily use TypeScript for backend APIs.",
          priority: 80,
          score: 0.9,
        },
      ],
      sources: [
        {
          id: "rag_dup",
          kind: "rag",
          label: "Docs RAG",
          async fetch() {
            return [
              {
                id: "rag_1",
                sourceKind: "rag",
                label: "Docs chunk",
                content: "I use TypeScript for backend APIs.",
                priority: 60,
                score: 0.85,
              },
              {
                id: "rag_2",
                sourceKind: "rag",
                label: "Runbook",
                content: "Always run pnpm test and typechecks before merging pull requests into main.",
                priority: 50,
                score: 0.7,
              },
            ];
          },
        },
        {
          id: "broken_tool",
          kind: "tool_result",
          label: "Search API",
          async fetch() {
            throw new Error("Tool timeout");
          },
        },
      ],
    });

    expect(result.prompt).toContain("## System Instructions");
    expect(result.prompt).toContain("## Relevant Memories");
    expect(result.prompt).toContain(
      "You are a concise TypeScript engineering assistant.",
    );
    expect(result.trace.sourceErrors).toHaveLength(1);
    expect(result.trace.sourceErrors[0]?.error).toBe("Tool timeout");
    expect(result.trace.deduplicatedCount).toBe(1);
    expect(result.trace.tokensUsed).toBeLessThanOrEqual(70);
    expect(result.trace.tokensSaved).toBeGreaterThan(0);

    const traces = await traceStore.list({ correlationId: "req_ctx_1" });
    expect(traces).toHaveLength(1);
  });
});
