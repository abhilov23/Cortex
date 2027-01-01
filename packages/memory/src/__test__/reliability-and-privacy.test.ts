import { describe, expect, it } from "vitest";
import {
  aggregateTraceStats,
  Cortex,
  CortexConfigError,
  CortexTimeoutError,
  redactSensitiveText,
  safeParseJson,
  withRetry,
  withTimeout,
} from "@abhilov/cortex-core";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer } from "../formation";
import { MemoryGovernance } from "../privacy";
import { CachedEmbedder, HybridRetriever, LocalHashEmbedder } from "../retrieval";
import { AsyncMemoryQueue } from "../runtime";

describe("Reliability, privacy, performance, and stats", () => {
  it("validates Cortex constructor configuration", () => {
    expect(
      () =>
        new Cortex({
          store: undefined as never,
          former: new BasicMemoryFormer(),
          retriever: new HybridRetriever({ store: new InMemoryStore() }),
        }),
    ).toThrow(CortexConfigError);

    expect(
      () =>
        new Cortex({
          store: new InMemoryStore(),
          former: new BasicMemoryFormer(),
          retriever: new HybridRetriever({ store: new InMemoryStore() }),
          defaultTtlMs: -10,
        }),
    ).toThrow(CortexConfigError);
  });

  it("supports timeout, retry, and safe LLM JSON parsing", async () => {
    await expect(
      withTimeout(new Promise((r) => setTimeout(r, 200)), 15, "slow-op"),
    ).rejects.toThrow(CortexTimeoutError);

    let attempts = 0;
    const val = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("transient");
        return "ok";
      },
      { maxRetries: 3, backoffMs: 1 },
    );
    expect(val).toBe("ok");
    expect(attempts).toBe(3);

    const parsed = safeParseJson<{ a: number }>("```json\n{\"a\": 42}\n```");
    expect(parsed).toEqual({ ok: true, value: { a: 42 } });

    const broken = safeParseJson("{not valid json");
    expect(broken.ok).toBe(false);
  });

  it("redacts PII, enforces idempotency keys, isolates namespaces, and manages TTL/export/purge", async () => {
    const now = new Date("2026-12-31T00:00:00Z");
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever: new HybridRetriever({ store }),
      traceStore,
      redactor: redactSensitiveText,
      defaultTtlMs: 1000,
      now: () => now,
    });

    const scopeA = { namespace: "acme", userId: "u1" };
    const scopeB = { namespace: "globex", userId: "u1" };

    const first = await cortex.remember({
      content: "Contact me at maya@example.com for backend TypeScript help.",
      scope: scopeA,
      idempotencyKey: "req_1",
      correlationId: "corr_1",
    });
    const retry = await cortex.remember({
      content: "Contact me at maya@example.com for backend TypeScript help.",
      scope: scopeA,
      idempotencyKey: "req_1",
    });

    expect(retry.memories[0]?.id).toBe(first.memories[0]?.id);
    expect(first.memories[0]?.redacted).toBe(true);
    expect(first.memories[0]?.content).toContain("[REDACTED_EMAIL]");
    expect(first.memories[0]?.content).not.toContain("maya@example.com");

    await cortex.remember({
      content: "I use Rust for systems work.",
      scope: scopeB,
    });

    const nsARecall = await cortex.recall({
      query: "Rust systems",
      scope: scopeA,
    });
    expect(nsARecall.memories.every((m) => m.scope.namespace === "acme")).toBe(
      true,
    );
    expect(nsARecall.memories.some((m) => m.content.includes("Rust"))).toBe(
      false,
    );

    const gov = new MemoryGovernance({
      store,
      traceStore,
      now: () => new Date(now.getTime() + 5000),
    });
    const bundle = await gov.exportMemories(scopeA);
    expect(bundle.count).toBe(1);

    const expired = await gov.purgeExpired(scopeA);
    expect(expired).toHaveLength(1);
    expect(await gov.purgeScope(scopeB)).toBe(1);

    const stats = aggregateTraceStats(await traceStore.list());
    expect(stats.totalCount).toBeGreaterThan(0);
    expect(stats.byKind.storage).toBeGreaterThan(0);
  });

  it("caches embeddings and isolates async queue errors", async () => {
    const cached = new CachedEmbedder(new LocalHashEmbedder(64));
    await cached.embed("TypeScript backend");
    await cached.embed("typescript backend");
    expect(cached.getStats()).toMatchObject({ hits: 1, misses: 1, size: 1 });

    const failingFormer = {
      name: "flaky",
      async form(input: { content: string; scope: { userId?: string } }) {
        if (input.content.includes("BOOM")) {
          throw new Error("provider down");
        }
        return new BasicMemoryFormer().form(input);
      },
    };
    const store = new InMemoryStore();
    const cortex = new Cortex({
      store,
      former: failingFormer,
      retriever: new HybridRetriever({ store }),
    });
    const queue = new AsyncMemoryQueue(cortex);
    queue.enqueue({ content: "BOOM fail here.", scope: { userId: "u1" } });
    queue.enqueue({
      content: "I prefer TypeScript for backend APIs.",
      scope: { userId: "u1" },
    });

    const flush = await queue.flush();
    expect(flush.processed).toBe(2);
    expect(flush.succeeded).toBe(1);
    expect(flush.failed).toBe(1);
    expect(flush.errors[0]?.message).toBe("provider down");
  });
});
