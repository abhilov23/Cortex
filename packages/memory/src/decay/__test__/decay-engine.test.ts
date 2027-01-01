import { describe, expect, it } from "vitest";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { MemoryDecayEngine } from "../decay-engine";

describe("MemoryDecayEngine", () => {
  it("protects new and protected-type memories while archiving/expiring stale low-value memories", async () => {
    const now = new Date("2026-12-31T00:00:00Z");
    const day = 24 * 60 * 60 * 1000;
    const store = new InMemoryStore();
    const traceStore = new InMemoryTraceStore();
    const engine = new MemoryDecayEngine({
      store,
      traceStore,
      now: () => now,
    });
    const scope = { userId: "user_1" };

    await store.create({
      id: "fresh",
      content: "Brand new note.",
      type: "episodic",
      scope,
      importance: 0.3,
      confidence: 0.8,
      status: "active",
      strength: 1,
      provenance: { source: "test", createdBy: "test" },
      createdAt: new Date(now.getTime() - 2 * day),
      updatedAt: new Date(now.getTime() - 2 * day),
    });

    await store.create({
      id: "protected_entity",
      content: "My name is Maya.",
      type: "entity",
      scope,
      importance: 0.4,
      confidence: 0.9,
      status: "active",
      strength: 1,
      provenance: { source: "test", createdBy: "test" },
      createdAt: new Date(now.getTime() - 200 * day),
      updatedAt: new Date(now.getTime() - 200 * day),
    });

    await store.create({
      id: "stale_low",
      content: "Minor temporary remark.",
      type: "episodic",
      scope,
      importance: 0.1,
      confidence: 0.6,
      status: "active",
      strength: 1,
      provenance: { source: "test", createdBy: "test" },
      createdAt: new Date(now.getTime() - 200 * day),
      updatedAt: new Date(now.getTime() - 200 * day),
    });

    const preview = await engine.evaluate(scope, {
      halfLifeDays: 30,
      minAgeDays: 7,
      archiveThreshold: 0.35,
      expireThreshold: 0.15,
      protectTypes: ["entity"],
    });
    expect(preview.dryRun).toBe(true);
    expect(preview.decisions.find((d) => d.memoryId === "fresh")?.action).toBe("keep");
    expect(preview.decisions.find((d) => d.memoryId === "protected_entity")?.action).toBe("keep");
    expect(preview.decisions.find((d) => d.memoryId === "stale_low")?.action).toBe("expire");
    expect((await store.get("stale_low"))?.status).toBe("active");

    await engine.apply(scope, {
      halfLifeDays: 30,
      minAgeDays: 7,
      archiveThreshold: 0.35,
      expireThreshold: 0.15,
      protectTypes: ["entity"],
    });

    const expired = await store.get("stale_low");
    expect(expired?.status).toBe("expired");
    expect(expired?.validUntil).toEqual(now);

    const traces = await traceStore.list({ kind: "decay" });
    expect(traces).toHaveLength(1);
  });
});
