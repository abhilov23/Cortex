import { describe, expect, it } from "vitest";
import { BasicMemoryFormer } from "../basic-memory-former";

describe("BasicMemoryFormer", () => {
  const former = new BasicMemoryFormer();
  const scope = { userId: "user_1" };

  it("forms a semantic memory from a clear user preference", async () => {
    const result = await former.form({
      content: "I primarily use TypeScript for backend development.",
      scope,
    });

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]).toMatchObject({
      content: "I primarily use TypeScript for backend development.",
      type: "semantic",
    });
    expect(result.candidates[0]?.importance).toBeGreaterThanOrEqual(0.75);
    expect(result.candidates[0]?.confidence).toBeGreaterThanOrEqual(0.8);
    expect(result.candidates[0]?.metadata).toMatchObject({
      extractor: "basic-memory-former",
      rule: "default-semantic",
    });

    expect(result.trace.input).toBe(
      "I primarily use TypeScript for backend development.",
    );
    expect(result.trace.candidateCount).toBe(1);
    expect(result.trace.acceptedCount).toBe(1);
    expect(result.trace.skippedCount).toBe(0);
    expect(result.trace.durationMs).toBeGreaterThanOrEqual(0);
    expect(result.trace.candidates[0]).toMatchObject({
      decision: "store",
      type: "semantic",
    });
  });

  it("classifies procedural, episodic, and entity statements", async () => {
    const result = await former.form({
      content: [
        "Always run tests before deploying to production.",
        "Yesterday the staging build failed because of a missing env var.",
        "My name is Maya and I work at Acme Corp.",
      ].join("\n"),
      scope,
    });

    expect(result.candidates.map((c) => c.type)).toEqual([
      "procedural",
      "episodic",
      "entity",
    ]);
  });

  it("skips greetings, questions, and short noise while keeping useful facts", async () => {
    const result = await former.form({
      content:
        "Hi there! I use pnpm for my TypeScript monorepos. What do you think? Two words.",
      scope,
    });

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.content).toBe(
      "I use pnpm for my TypeScript monorepos.",
    );

    expect(result.trace.candidateCount).toBe(4);
    expect(result.trace.acceptedCount).toBe(1);
    expect(result.trace.skippedCount).toBe(3);

    const skippedReasons = result.trace.candidates
      .filter((c) => c.decision === "skip")
      .map((c) => c.reason);

    expect(skippedReasons).toHaveLength(3);
    expect(skippedReasons.some((r) => /greeting|filler/i.test(r))).toBe(true);
    expect(skippedReasons.some((r) => /question/i.test(r))).toBe(true);
    expect(skippedReasons.some((r) => /short/i.test(r))).toBe(true);
  });

  it("handles empty or whitespace-only input with a skip trace", async () => {
    const result = await former.form({
      content: "   \n  ",
      scope,
    });

    expect(result.candidates).toHaveLength(0);
    expect(result.trace.candidateCount).toBe(1);
    expect(result.trace.acceptedCount).toBe(0);
    expect(result.trace.skippedCount).toBe(1);
    expect(result.trace.candidates[0]?.decision).toBe("skip");
    expect(result.trace.candidates[0]?.reason).toMatch(/empty/i);
  });

  it("does not split on version numbers or decimals", async () => {
    const result = await former.form({
      content: "We are building Cortex v0.1 on Node 22.18.",
      scope,
    });

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.content).toBe(
      "We are building Cortex v0.1 on Node 22.18.",
    );
  });

  it("skips candidates below configured confidence threshold", async () => {
    const strictFormer = new BasicMemoryFormer({ minConfidence: 0.7 });

    const result = await strictFormer.form({
      content: "Maybe I might try another database later.",
      scope,
    });

    expect(result.candidates).toHaveLength(0);
    expect(result.trace.skippedCount).toBe(1);
    expect(result.trace.candidates[0]).toMatchObject({
      decision: "skip",
    });
    expect(result.trace.candidates[0]?.reason).toMatch(/confidence/i);
  });

  it("forwards input metadata to candidates", async () => {
    const result = await former.form({
      content: "We prefer Postgres for transactional storage.",
      scope,
      metadata: { channel: "cli", tags: ["db"] },
    });

    expect(result.candidates[0]?.metadata).toMatchObject({
      channel: "cli",
      tags: ["db"],
      extractor: "basic-memory-former",
    });
  });
});
