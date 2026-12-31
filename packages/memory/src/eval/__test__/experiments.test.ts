import { describe, expect, it } from "vitest";
import {
  checkRegression,
  runExperiment,
} from "../experiments";
import {
  contextRecall,
  contextUtilization,
  formationMetrics,
  mrr,
  precisionAtK,
  recallAtK,
} from "../metrics";

describe("IR metrics, experiments, and regression checks", () => {
  it("computes Precision@K, Recall@K, MRR, formation F1, and context metrics", () => {
    expect(precisionAtK(["a", "b", "c"], ["b", "d"], 2)).toBeCloseTo(0.5);
    expect(recallAtK(["a", "b", "c"], ["b", "d"], 2)).toBeCloseTo(0.5);
    expect(mrr(["x", "b", "a"], ["b"])).toBeCloseTo(0.5);
    expect(formationMetrics(2, 0, 2)).toMatchObject({
      precision: 1,
      recall: 0.5,
    });
    expect(contextRecall("Uses TypeScript and pnpm", ["typescript", "rust"])).toBe(0.5);
    expect(contextUtilization(25, 100)).toBe(0.25);
  });

  it("runs a multi-variant experiment comparing lexical, semantic, and hybrid strategies", async () => {
    const report = await runExperiment({ name: "retrieval-ab-test" });

    expect(report.variants).toHaveLength(3);
    const lexical = report.variants.find((v) => v.variant.id === "lexical-baseline")!;
    const hybrid = report.variants.find((v) => v.variant.id === "hybrid-rerank")!;

    expect(hybrid.mrr).toBeGreaterThan(lexical.mrr);
    expect(hybrid.contextRecall).toBeGreaterThanOrEqual(lexical.contextRecall);
    expect(report.winnerId).toBe("hybrid-rerank");

    expect(checkRegression(0.9, 0.88, "MRR", 0.05).passed).toBe(true);
    expect(checkRegression(0.9, 0.7, "MRR", 0.05).passed).toBe(false);
  });
});
