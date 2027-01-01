import { describe, expect, it, vi } from "vitest";
import { Mem0Client, Mem0Retriever, Mem0Store } from "../index";

describe("@abhilov/cortex-adapter-mem0", () => {
  it("maps create, list, get, search traces, update, and delete cleanly", async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (method === "POST" && url.endsWith("/memories/")) {
        return new Response(
          JSON.stringify({ results: [{ id: "m0_1", memory: "User lives in Pune." }] }),
          { status: 200 },
        );
      }
      if (method === "POST" && url.endsWith("/memories/search/")) {
        return new Response(
          JSON.stringify({
            results: [
              { id: "m0_1", memory: "User lives in Pune.", score: 0.91, user_id: "u1" },
              { id: "m0_2", memory: "User drinks espresso.", score: 0.35, user_id: "u1" },
            ],
          }),
          { status: 200 },
        );
      }
      if (method === "GET" && url.includes("/memories/m0_1/")) {
        return new Response(
          JSON.stringify({ id: "m0_1", memory: "User lives in Pune.", user_id: "u1" }),
          { status: 200 },
        );
      }
      if (method === "PUT" && url.includes("/memories/m0_1/")) {
        return new Response(
          JSON.stringify({ id: "m0_1", memory: "User lives in Mumbai.", user_id: "u1" }),
          { status: 200 },
        );
      }
      if (method === "GET" && url.includes("/memories/?user_id=u1")) {
        return new Response(
          JSON.stringify([{ id: "m0_1", memory: "User lives in Mumbai.", user_id: "u1" }]),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ message: "deleted" }), { status: 200 });
    }) as typeof fetch;

    const client = new Mem0Client({ apiKey: "m0_test_key", fetchImpl: mockFetch });
    const store = new Mem0Store(client);
    const retriever = new Mem0Retriever(client);

    const created = await store.create({
      id: "tmp",
      content: "I live in Pune.",
      type: "semantic",
      scope: { userId: "u1" },
      importance: 0.7,
      confidence: 0.9,
      provenance: { source: "test", createdBy: "unit" },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(created.id).toBe("m0_1");

    const recalled = await retriever.retrieve({
      query: "city",
      scope: { userId: "u1" },
      limit: 1,
    });
    expect(recalled.memories[0]?.content).toBe("User lives in Pune.");
    expect(recalled.trace.candidates[0]?.rerankReasons?.[0]).toContain("Mem0");
    expect(recalled.trace.candidates[1]?.selected).toBe(false);

    expect((await store.get("m0_1"))?.id).toBe("m0_1");
    expect((await store.update("m0_1", { content: "User lives in Mumbai." }))?.content).toContain("Mumbai");
    expect((await store.list({ userId: "u1" }))).toHaveLength(1);
    expect(await store.delete("m0_1")).toBe(true);
  });
});
