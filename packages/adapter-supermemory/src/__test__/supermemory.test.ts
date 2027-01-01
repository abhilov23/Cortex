import { describe, expect, it, vi } from "vitest";
import {
  SupermemoryClient,
  SupermemoryContextSource,
  SupermemoryRetriever,
  SupermemoryStore,
} from "../index";

describe("@abhilov/cortex-adapter-supermemory", () => {
  it("maps store, list, delete, search traces, and context chunks cleanly", async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.endsWith("/document")) {
        return new Response(JSON.stringify({ id: "sm_doc_1" }), { status: 200 });
      }
      if (url.endsWith("/list/memories")) {
        return new Response(
          JSON.stringify({
            memories: [{ id: "sm_doc_1", content: "User prefers TypeScript.", score: 0.9 }],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/search")) {
        return new Response(
          JSON.stringify({
            results: [
              { id: "sm_doc_1", content: "User prefers TypeScript.", score: 0.88 },
              { id: "sm_doc_2", content: "User uses pnpm.", score: 0.42 },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const client = new SupermemoryClient({
      apiKey: "sm_test_key",
      fetchImpl: mockFetch,
    });
    const store = new SupermemoryStore(client);
    const retriever = new SupermemoryRetriever(client, "hybrid");
    const source = new SupermemoryContextSource(client, 1);

    const created = await store.create({
      id: "local_1",
      content: "User prefers TypeScript.",
      type: "semantic",
      scope: { namespace: "proj_a", userId: "u1" },
      importance: 0.8,
      confidence: 0.9,
      provenance: { source: "test", createdBy: "unit" },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(created.id).toBe("sm_doc_1");

    const recalled = await retriever.retrieve({
      query: "backend language",
      scope: { namespace: "proj_a" },
      limit: 1,
    });
    expect(recalled.memories).toHaveLength(1);
    expect(recalled.trace.candidates[0]?.rerankReasons?.[0]).toContain("Supermemory");
    expect(recalled.trace.candidates[1]?.selected).toBe(false);

    const chunks = await source.fetch("backend", { namespace: "proj_a" });
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.sourceKind).toBe("rag");

    expect(await store.delete("sm_doc_1", { namespace: "proj_a" })).toBe(true);
    expect(calls.some((c) => c.url.includes("/ns/proj_a/search"))).toBe(true);
  });
});
