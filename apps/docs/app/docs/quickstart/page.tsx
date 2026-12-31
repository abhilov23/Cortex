import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Quickstart — Cortex Documentation",
  description:
    "Install Cortex packages, initialize the runtime with tracing, manage lifecycle, build model context, and run evals.",
};

const INSTALL_CODE = `pnpm install
pnpm --filter @cortex/storage test
pnpm --filter @cortex/memory test`;

const SETUP_CODE = `import { Cortex } from "@cortex/core";
import { InMemoryStore, InMemoryTraceStore } from "@cortex/storage";
import {
  BasicContextBuilder,
  BasicMemoryFormer,
  BasicRetriever,
  MemoryLifecycle,
} from "@cortex/memory";

export const store = new InMemoryStore();
export const traceStore = new InMemoryTraceStore();
export const retriever = new BasicRetriever(store);
export const lifecycle = new MemoryLifecycle({ store, traceStore });
export const contextBuilder = new BasicContextBuilder({
  store,
  retriever,
  traceStore,
});

export const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever,
  traceStore,
});`;

const REMEMBER_CODE = `const saved = await cortex.remember({
  content: [
    "Hi there!",
    "I use TypeScript for backend development.",
    "What do you think?",
  ].join(" "),
  scope: { userId: "user_1" },
  source: "chat",
  interactionId: "interaction_01",
});

// Exact duplicates reinforce instead of duplicating
const duplicate = await cortex.remember({
  content: "i use typescript for backend development",
  scope: { userId: "user_1" },
});
// lifecycleEvent === "reinforced"

// Opposing claims link conflictsWith on both records
await cortex.remember({
  content: "I prefer npm.",
  scope: { userId: "user_1" },
});
await cortex.remember({
  content: "I prefer pnpm.",
  scope: { userId: "user_1" },
});`;

const RECALL_CODE = `const result = await cortex.recall({
  query: "backend programming language",
  scope: { userId: "user_1" },
  limit: 5,
});

// Active memories are ranked and selected.
// Superseded or archived records stay visible in
// result.trace.candidates with exclusion reasons.`;

const CONTEXT_CODE = `const context = await contextBuilder.build({
  query: "TypeScript backend development",
  scope: { userId: "user_1" },
  tokenBudget: 40,
  maxMemories: 5,
  minScore: 0.2,
  format: "bullets",
});

console.log(context.text);
// "- I use TypeScript for backend development."

console.log(context.trace);
// availableCount: 3, retrievedCount: 3,
// selectedCount: 2, injectedCount: 1,
// tokensUsed: 11, tokensRemaining: 29`;

const FORGET_CODE = `const memoryId = saved.memories[0]!.id;
const removed = await cortex.forget(memoryId);
// true if the memory existed and was deleted; false otherwise
// Also records a structured "storage" trace in traceStore when configured.`;

const EVALS_CODE = `import { DEFAULT_EVAL_CASES, runEvalSuite } from "@cortex/memory";

const summary = await runEvalSuite(DEFAULT_EVAL_CASES);
console.log(\`\${summary.passed}/\${summary.total} passed (\${Math.round(summary.passRate * 100)}%)\`);`;

export default function QuickstartPage() {
  return (
    <DocsShell
      title="Quickstart"
      lead="Wire up Cortex with structured tracing, lifecycle tracking, token-budgeted context building, and deterministic evals."
    >
      <section className="docs-section" id="prerequisites">
        <h2>Prerequisites</h2>
        <p>
          The Cortex monorepo targets Node.js 24+ and pnpm 11, using TypeScript
          strict mode and Vitest for unit and integration tests.
        </p>
        <CodeBlock filename="terminal" code={INSTALL_CODE} />
      </section>

      <section className="docs-section" id="setup">
        <h2>Create the runtime</h2>
        <p>
          <code>Cortex</code> depends only on abstractions. Attach an optional{" "}
          <code>traceStore</code> to persist structured records for every
          formation, storage, lifecycle, retrieval, and context operation.
        </p>
        <CodeBlock filename="cortex.ts" code={SETUP_CODE} />
      </section>

      <section className="docs-section" id="remember">
        <h2>Remember, reinforce, and detect conflicts</h2>
        <p>
          <code>remember()</code> runs formation, reinforces exact-scope
          duplicates instead of creating copies, flags opposing claims with{" "}
          <code>conflictsWith</code>, records versioned history entries, and
          emits traces.
        </p>
        <CodeBlock filename="remember.ts" code={REMEMBER_CODE} />
        <div className="callout">
          <strong>Duplicate safety:</strong> repeating a normalized statement
          inside the same exact scope returns zero new memories, marks the trace
          entry as <code>skip</code> with <code>duplicateOfMemoryId</code>, and
          increments <code>reinforcementCount</code> on the existing record.
        </div>
      </section>

      <section className="docs-section" id="recall">
        <h2>Recall and inspect scoring</h2>
        <p>
          <code>recall()</code> filters to active memories for selection while
          keeping superseded and archived candidates visible in{" "}
          <code>RetrievalTrace.candidates</code> with explicit exclusion
          reasons.
        </p>
        <CodeBlock filename="recall.ts" code={RECALL_CODE} />
      </section>

      <section className="docs-section" id="context">
        <h2>Build model context</h2>
        <p>
          <code>BasicContextBuilder</code> distinguishes what was{" "}
          <strong>available</strong>, <strong>retrieved</strong>,{" "}
          <strong>selected</strong>, and actually <strong>injected</strong> into
          model context under a <code>tokenBudget</code> and{" "}
          <code>minScore</code>.
        </p>
        <CodeBlock filename="context.ts" code={CONTEXT_CODE} />
      </section>

      <section className="docs-section" id="forget">
        <h2>Forget a memory</h2>
        <p>
          <code>forget()</code> delegates to <code>store.delete(memoryId)</code>{" "}
          and logs a <code>storage</code> trace event. To keep history instead
          of deleting, use <code>lifecycle.archive(id)</code> or{" "}
          <code>lifecycle.supersede(oldId, newId)</code>.
        </p>
        <CodeBlock filename="forget.ts" code={FORGET_CODE} />
      </section>

      <section className="docs-section" id="evals">
        <h2>Run built-in evals</h2>
        <p>
          <code>runEvalSuite()</code> executes seven isolated end-to-end checks
          covering formation, reinforcement, conflicts, superseded exclusion,
          scope isolation, ranking, and token budgets.
        </p>
        <CodeBlock filename="evals.ts" code={EVALS_CODE} />
      </section>
    </DocsShell>
  );
}
