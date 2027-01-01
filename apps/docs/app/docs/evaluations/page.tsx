import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Evaluations & Experiments — Cortex Documentation",
  description:
    "Learn IR metrics from first principles (Precision@K, Recall@K, MRR, nDCG@K), Cortex-specific context metrics, cortex.eval(), and how to compare experiments.",
};

const EVAL_CODE = `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import { BasicMemoryFormer, CortexEvaluator } from "@abhilov/cortex-memory";

const cortex = new Cortex({
  store: new InMemoryStore(),
  former: new BasicMemoryFormer(),
  search: { strategy: "hybrid" },
  evaluator: new CortexEvaluator(),
});

// Evaluate an inline dataset across 9 metrics (never mutates production storage)
const result = await cortex.eval({
  retrieval: "hybrid",
  dataset: [
    {
      id: "db-choice",
      observations: [
        "Billing data is stored in PostgreSQL.",
        "I drink espresso every morning.",
      ],
      query: "Which database stores billing data?",
      expectedTerms: ["postgresql"],
      k: 2,
      tokenBudget: 40,
    },
  ],
});

console.log({
  precisionAtK: result.precisionAtK,
  recallAtK: result.recallAtK,
  mrr: result.mrr,
  ndcgAtK: result.ndcgAtK,
  duplicateRate: result.duplicateRate,
  contradictionRate: result.contradictionRate,
  contextPollution: result.contextPollution,
  tokenEfficiency: result.tokenEfficiency,
  avgLatencyMs: result.avgLatencyMs,
});`;

const COMPARE_CODE = `// Compare named pipelines side-by-side (bm25, vector, hybrid, hybrid-mmr, hybrid-threshold)
const comparison = await cortex.evals.compare({
  pipelines: ["vector", "hybrid", "hybrid-mmr"],
});
console.log("Winner:", comparison.winnerId);
console.table(comparison.rows);

// CI regression gate using @abhilov/cortex-memory
import { checkRegression, runExperiment } from "@abhilov/cortex-memory";

const exp = await runExperiment({ name: "Lexical vs Hybrid + Rerank" });
const base = exp.variants[0]!;
const cand = exp.variants[exp.variants.length - 1]!;
const gate = checkRegression(base.mrr, cand.mrr, "MRR", 0.05);
if (!gate.passed) throw new Error(gate.message);`;

export default function EvaluationsPage() {
  return (
    <DocsShell
      title="Evaluations & Experiments"
      lead="Memory engineering replaces trial-and-error with measurement. Learn every retrieval and context metric from first principles and compare configurations side-by-side."
      status="available"
    >
      <section className="docs-section" id="ir-metrics">
        <h2>Retrieval metrics (first principles)</h2>
        <div className="metric-grid">
          <div className="metric-card">
            <h3><code>Precision@K</code></h3>
            <p><strong>Measures:</strong> fraction of the top-K retrieved memories that are actually relevant.</p>
            <p><strong>Why it matters:</strong> low precision wastes prompt tokens and introduces distracting context.</p>
            <p><strong>Example:</strong> 2 of 4 retrieved memories match &rarr; <code>0.50</code>.</p>
            <p><strong>Care most when:</strong> token budgets are tight or your model hallucinates from noisy facts.</p>
          </div>
          <div className="metric-card">
            <h3><code>Recall@K</code></h3>
            <p><strong>Measures:</strong> fraction of all expected relevant memories found inside the top-K.</p>
            <p><strong>Why it matters:</strong> if a key fact never enters the top-K, the model cannot answer correctly.</p>
            <p><strong>Example:</strong> 1 of 2 expected memories found in top-2 &rarr; <code>0.50</code>.</p>
            <p><strong>Care most when:</strong> missing a critical user preference or rule breaks correctness.</p>
          </div>
          <div className="metric-card">
            <h3><code>MRR</code> (Mean Reciprocal Rank)</h3>
            <p><strong>Measures:</strong> how high the <em>first</em> relevant memory ranks (<code>1 / rank</code>).</p>
            <p><strong>Why it matters:</strong> models attend most strongly to earlier high-priority evidence.</p>
            <p><strong>Example:</strong> first relevant hit at rank 2 &rarr; <code>1 / 2 = 0.50</code>.</p>
            <p><strong>Care most when:</strong> you usually need the single best memory first.</p>
          </div>
          <div className="metric-card">
            <h3><code>nDCG@K</code></h3>
            <p><strong>Measures:</strong> position-weighted ranking quality supporting graded relevance (e.g., <code>3</code> vs <code>1</code>).</p>
            <p><strong>Why it matters:</strong> rewards putting the <em>most</em> relevant facts ahead of marginally relevant ones.</p>
            <p><strong>Example:</strong> ideal ordering scores <code>1.00</code>; swapping top and bottom drops the score.</p>
            <p><strong>Care most when:</strong> comparing rankers like RRF vs weighted fusion.</p>
          </div>
        </div>
      </section>

      <section className="docs-section" id="cortex-metrics">
        <h2>Cortex-specific memory &amp; context metrics</h2>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Metric function</th>
                <th>Measures</th>
                <th>Good direction</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>duplicateRate(contents)</code></td>
                <td>Fraction of stored memories whose normalized text duplicates an earlier record.</td>
                <td>Lower (ideal <code>0.00</code>)</td>
              </tr>
              <tr>
                <td><code>contradictionRate(memories)</code></td>
                <td>Fraction of records carrying unresolved <code>conflictsWith</code> links.</td>
                <td>Lower</td>
              </tr>
              <tr>
                <td><code>contextPollution(injected, terms)</code></td>
                <td>Fraction of injected context items matching zero expected terms.</td>
                <td>Lower (fights context rot)</td>
              </tr>
              <tr>
                <td><code>tokenEfficiency(terms, text, tokens)</code></td>
                <td>Matched expected terms per 100 prompt tokens injected.</td>
                <td>Higher</td>
              </tr>
              <tr>
                <td><code>contextRecall(text, terms)</code> / <code>contextUtilization(used, budget)</code></td>
                <td>Coverage of expected terms in final prompt text and budget utilization clamped to <code>[0, 1]</code>.</td>
                <td>Higher recall; balanced budget</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="running-evals">
        <h2>Running <code>cortex.eval()</code></h2>
        <p>
          <code>cortex.eval()</code> evaluates an inline array of samples inside
          an isolated temporary store so production data is never mutated. Note:
          file-path strings throw a clear <code>CortexConfigError</code> to keep{" "}
          <code>@abhilov/cortex-core</code> browser-safe.
        </p>
        <CodeBlock filename="eval.ts" code={EVAL_CODE} />
      </section>

      <section className="docs-section" id="experiments">
        <h2>Comparing experiments &amp; reasoning about trade-offs</h2>
        <p>
          Always judge retrieval quality alongside latency and token cost rather
          than chasing one metric in isolation:
        </p>
        <ul>
          <li>If <strong>Hybrid + RRF</strong> raises <code>Recall@K</code> and <code>MRR</code> over pure vector search at a small CPU overhead, keep it for answer-critical agents.</li>
          <li>If an experiment gains only <code>+0.01</code> recall while doubling context tokens and polluting prompts, reject it — extra noise degrades model reasoning (<em>context rot</em>).</li>
          <li>Use <code>cortex.optimize(&#123; objective: &#123; latency: &quot;&lt;50ms&quot;, contextTokens: &quot;&lt;3000&quot; &#125; &#125;)</code> or Studio&apos;s <strong>Strategy Lab</strong> (<code>9</code>) to evaluate 16 combinations without mutating production config.</li>
        </ul>
        <CodeBlock filename="compare.ts" code={COMPARE_CODE} />
        <p>
          Next step: inspect saved runs visually in{" "}
          <Link href="/docs/playground#studio">Cortex Studio</Link> or check what
          is <Link href="/docs/roadmap">Planned on the Roadmap</Link>.
        </p>
      </section>
    </DocsShell>
  );
}
