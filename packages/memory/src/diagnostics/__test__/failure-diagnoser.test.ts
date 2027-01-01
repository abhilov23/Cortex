import { describe, expect, it } from "vitest";
import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import { BasicContextBuilder } from "../../context";
import { BasicMemoryFormer } from "../../formation";
import { MemoryLifecycle } from "../../lifecycle";
import { HybridRetriever } from "../../retrieval";
import { diagnosePipelineFailure } from "../failure-diagnoser";

describe("diagnosePipelineFailure", () => {
  it("pinpoints formation, scope mismatch, lifecycle, context budget, and model failures", async () => {
    const store = new InMemoryStore();
    const retriever = new HybridRetriever({ store });
    const lifecycle = new MemoryLifecycle({ store });
    const builder = new BasicContextBuilder({ store, retriever });
    const cortex = new Cortex({
      store,
      former: new BasicMemoryFormer(),
      retriever,
    });

    // 1. Formation failure
    const skipped = await cortex.remember({
      content: "Do I prefer TypeScript?",
      scope: { userId: "u1" },
    });
    const d1 = await diagnosePipelineFailure({
      query: "language",
      expectedTerm: "TypeScript",
      scope: { userId: "u1" },
      store,
      retriever,
      formationTrace: skipped.trace,
    });
    expect(d1.failedStage).toBe("formation");

    // 2. Scope mismatch
    const saved = await cortex.remember({
      content: "I use TypeScript for backend APIs.",
      scope: { userId: "u2" },
    });
    const d2 = await diagnosePipelineFailure({
      query: "TypeScript",
      expectedTerm: "TypeScript",
      scope: { userId: "u1" },
      store,
      retriever,
    });
    expect(d2.failedStage).toBe("storage");

    // 3. Lifecycle superseded
    const replacement = await cortex.remember({
      content: "I use Rust for backend APIs.",
      scope: { userId: "u2" },
    });
    await lifecycle.supersede(saved.memories[0]!.id, replacement.memories[0]!.id);
    const d3 = await diagnosePipelineFailure({
      query: "backend language",
      expectedTerm: "TypeScript",
      scope: { userId: "u2" },
      store,
      retriever,
    });
    expect(d3.failedStage).toBe("lifecycle");

    // 4. Context budget drop
    const tightCtx = await builder.build({
      query: "Rust backend",
      scope: { userId: "u2" },
      tokenBudget: 2,
    });
    const d4 = await diagnosePipelineFailure({
      query: "Rust backend",
      expectedTerm: "Rust",
      scope: { userId: "u2" },
      store,
      retriever,
      contextTrace: tightCtx.trace,
    });
    expect(d4.failedStage).toBe("context");

    // 5. Model generation failure (memory WAS injected into context!)
    const goodCtx = await builder.build({
      query: "Rust backend",
      scope: { userId: "u2" },
      tokenBudget: 100,
    });
    const d5 = await diagnosePipelineFailure({
      query: "Rust backend",
      expectedTerm: "Rust",
      scope: { userId: "u2" },
      store,
      retriever,
      contextTrace: goodCtx.trace,
      modelOutput: "I am not sure what language you use.",
    });
    expect(d5.failedStage).toBe("model");
  });
});
