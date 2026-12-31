import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Quickstart — Cortex Documentation",
  description:
    "Install Cortex packages, initialize the runtime, store and recall memories, and inspect structured traces.",
};

const INSTALL_CODE = `pnpm install
pnpm --filter @cortex/storage test
pnpm --filter @cortex/memory test`;

const SETUP_CODE = `import { Cortex } from "@cortex/core";
import { InMemoryStore } from "@cortex/storage";
import { BasicMemoryFormer, BasicRetriever } from "@cortex/memory";

const store = new InMemoryStore();
const former = new BasicMemoryFormer();
const retriever = new BasicRetriever(store);

export const cortex = new Cortex({
  store,
  former,
  retriever,
});`;

const REMEMBER_CODE = `const saved = await cortex.remember({
  content: "Hi there! I primarily use TypeScript for backend development. What do you think?",
  scope: {
    userId: "user_1",
  },
  source: "chat",
  interactionId: "interaction_01",
  messageId: "message_01",
});

console.log(saved.memories);
// [{ id: "mem_...", content: "I primarily use TypeScript for backend development.", type: "semantic", ... }]

console.log(saved.trace);
// {
//   input: "Hi there! ...",
//   candidateCount: 3,
//   acceptedCount: 1,
//   skippedCount: 2,
//   candidates: [
//     { content: "Hi there!", decision: "skip", reason: "Statement is conversational filler or a greeting." },
//     { content: "I primarily use TypeScript for backend development.", decision: "store", memoryId: "mem_...", ... },
//     { content: "What do you think?", decision: "skip", reason: "Questions do not represent factual memories to store." }
//   ],
//   durationMs: 0.12
// }`;

const RECALL_CODE = `const result = await cortex.recall({
  query: "What language does the user use for backend development?",
  scope: {
    userId: "user_1",
  },
  limit: 5,
});

console.log(result.memories);
console.log(result.trace);
// {
//   query: "What language does the user use for backend development?",
//   candidateCount: 1,
//   selectedCount: 1,
//   candidates: [
//     {
//       memoryId: "mem_...",
//       content: "I primarily use TypeScript for backend development.",
//       memoryType: "semantic",
//       rank: 1,
//       relevanceScore: 0.44,
//       importanceScore: 0.90,
//       recencyScore: 1.00,
//       finalScore: 0.64,
//       selected: true,
//       reason: "Selected within retrieval limit."
//     }
//   ],
//   durationMs: 0.08
// }`;

const FORGET_CODE = `const memoryId = saved.memories[0]!.id;
const removed = await cortex.forget(memoryId);
// true if the memory existed and was deleted; false otherwise`;

export default function QuickstartPage() {
  return (
    <DocsShell
      title="Quickstart"
      lead="Wire up the Cortex runtime inside the monorepo and inspect both formation and retrieval traces in a few lines of TypeScript."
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
          <code>Cortex</code> depends only on abstractions. Pass concrete
          implementations for storage, formation, and retrieval at construction
          time so any layer can be replaced later without changing application
          code.
        </p>
        <CodeBlock filename="cortex.ts" code={SETUP_CODE} />
      </section>

      <section className="docs-section" id="remember">
        <h2>Remember and inspect formation</h2>
        <p>
          <code>remember()</code> runs the configured <code>MemoryFormer</code>,
          checks exact-scope duplicates against the store, persists accepted
          candidates, and returns both the created memories and a structured{" "}
          <code>FormationTrace</code>.
        </p>
        <CodeBlock filename="remember.ts" code={REMEMBER_CODE} />
        <div className="callout">
          <strong>Duplicate safety:</strong> calling <code>remember()</code> a
          second time with the same normalized statement inside the same exact
          scope returns zero new memories and marks the trace entry as{" "}
          <code>skip</code> with <code>duplicateOfMemoryId</code>.
        </div>
      </section>

      <section className="docs-section" id="recall">
        <h2>Recall and inspect scoring</h2>
        <p>
          <code>recall()</code> queries only memories matching the provided{" "}
          <code>scope</code>, scores every candidate on lexical relevance,
          importance, and recency, sorts descending by <code>finalScore</code>,
          and explains why each candidate was selected or rejected.
        </p>
        <CodeBlock filename="recall.ts" code={RECALL_CODE} />
      </section>

      <section className="docs-section" id="forget">
        <h2>Forget a memory</h2>
        <p>
          <code>forget()</code> delegates directly to{" "}
          <code>store.delete(memoryId)</code> and returns a boolean indicating
          whether a record was removed.
        </p>
        <CodeBlock filename="forget.ts" code={FORGET_CODE} />
      </section>
    </DocsShell>
  );
}
