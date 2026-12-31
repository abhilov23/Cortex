import { describe, expect, it } from "vitest";
import {
  compareEvalSuites,
  DEFAULT_EVAL_CASES,
  runEvalSuite,
} from "../eval-runner";

describe("runEvalSuite", () => {
  it("passes all default V2 eval cases on Hybrid + Rerank", async () => {
    const suite = await runEvalSuite(DEFAULT_EVAL_CASES, {
      label: "Hybrid + Rerank",
      strategy: "hybrid",
      enableReranking: true,
    });

    expect(suite.total).toBe(DEFAULT_EVAL_CASES.length);
    expect(suite.results.filter((r) => !r.passed)).toEqual([]);
    expect(suite.failed).toBe(0);
    expect(suite.passed).toBe(suite.total);
    expect(suite.passRate).toBe(1);
    expect(suite.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("compares two eval runs and highlights improvements", async () => {
    const lexical = await runEvalSuite(DEFAULT_EVAL_CASES, {
      label: "Lexical Only",
      strategy: "lexical",
      enableReranking: false,
    });
    const hybrid = await runEvalSuite(DEFAULT_EVAL_CASES, {
      label: "Hybrid + Rerank",
      strategy: "hybrid",
      enableReranking: true,
    });

    const diff = compareEvalSuites(lexical, hybrid);
    expect(diff.baselineLabel).toBe("Lexical Only");
    expect(diff.candidateLabel).toBe("Hybrid + Rerank");
    expect(diff.passRateDelta).toBeGreaterThan(0);
    expect(diff.improved.length).toBeGreaterThanOrEqual(1);
    expect(diff.regressed).toHaveLength(0);
  });
});
