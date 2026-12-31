import type { Metadata } from "next";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Core Concepts — Cortex Documentation",
  description:
    "How Cortex represents memories, forms candidates, enforces deduplication, scores retrieval, and emits structured traces.",
};

export default function ConceptsPage() {
  return (
    <DocsShell
      title="Core Concepts"
      lead="Understand the data model, deterministic formation heuristics, deduplication guarantees, scoring math, and trace design behind Cortex V0.1."
    >
      <section className="docs-section" id="representation">
        <h2>Memory representation</h2>
        <p>
          A stored <code>Memory</code> captures content, classification, scope,
          quality estimates, provenance, optional metadata, and timestamps.
        </p>
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>When it applies</th>
                <th>Example</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>semantic</code>
                </td>
                <td>Preferences, facts, tools, and general knowledge</td>
                <td>&ldquo;I primarily use TypeScript for backend development.&rdquo;</td>
              </tr>
              <tr>
                <td>
                  <code>episodic</code>
                </td>
                <td>Past events, incidents, and time-anchored occurrences</td>
                <td>&ldquo;Yesterday the staging deploy failed because of a missing env var.&rdquo;</td>
              </tr>
              <tr>
                <td>
                  <code>procedural</code>
                </td>
                <td>Checklists, rules, and repeatable workflows</td>
                <td>&ldquo;Always run tests before deploying to production.&rdquo;</td>
              </tr>
              <tr>
                <td>
                  <code>entity</code>
                </td>
                <td>Names, roles, affiliations, and object definitions</td>
                <td>&ldquo;My name is Maya and I work on the Cortex memory runtime.&rdquo;</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <code>MemoryScope</code> supports optional <code>userId</code>,{" "}
          <code>agentId</code>, and <code>sessionId</code> keys.{" "}
          <code>MemoryProvenance</code> always records <code>source</code> and{" "}
          <code>createdBy</code>, plus optional <code>interactionId</code> and{" "}
          <code>messageId</code> references back to the originating message.
        </p>
      </section>

      <section className="docs-section" id="formation">
        <h2>Formation heuristics</h2>
        <p>
          <code>BasicMemoryFormer</code> splits raw input by newlines and
          sentence punctuation (preserving version numbers like <code>v0.1</code>{" "}
          and decimals). Each candidate statement is evaluated in order:
        </p>
        <ol>
          <li>
            <strong>Skip greetings and filler:</strong> phrases like &ldquo;hi
            there&rdquo;, &ldquo;thanks&rdquo;, &ldquo;okay&rdquo;, or
            &ldquo;good morning&rdquo;.
          </li>
          <li>
            <strong>Skip questions:</strong> statements ending with{" "}
            <code>?</code>.
          </li>
          <li>
            <strong>Skip short noise:</strong> statements shorter than 8
            characters or fewer than 3 words.
          </li>
          <li>
            <strong>Classify memory type:</strong> procedural cues, then
            episodic cues, then entity cues, defaulting to semantic.
          </li>
          <li>
            <strong>Score importance and confidence:</strong> clamped to{" "}
            <code>[0, 1]</code> and compared against configurable{" "}
            <code>minImportance</code> (default <code>0.4</code>) and{" "}
            <code>minConfidence</code> (default <code>0.5</code>).
          </li>
        </ol>
        <p>
          Every candidate — accepted or rejected — produces an entry in{" "}
          <code>FormationTrace.candidates</code> with its exact reason.
        </p>
      </section>

      <section className="docs-section" id="deduplication">
        <h2>Duplicate handling</h2>
        <p>
          Deduplication runs inside <code>Cortex.remember()</code> so every
          custom <code>MemoryFormer</code> benefits from it automatically.
          Content is normalized by lowercasing, stripping punctuation,
          collapsing whitespace, and trimming.
        </p>
        <p>
          Two memories are treated as duplicates only when both normalized
          content <em>and</em> exact scope (<code>userId</code>,{" "}
          <code>agentId</code>, <code>sessionId</code>) match. Same text stored
          for <code>user_1</code> and <code>user_2</code> stays completely
          isolated. Intra-batch duplicates within a single multi-sentence{" "}
          <code>remember()</code> call are also skipped and linked via{" "}
          <code>duplicateOfMemoryId</code>.
        </p>
      </section>

      <section className="docs-section" id="scoring">
        <h2>Scoring and ranking</h2>
        <p>
          <code>BasicRetriever</code> lists scoped memories from the store and
          scores each candidate across three normalized signals in{" "}
          <code>[0, 1]</code>:
        </p>
        <div className="formula-box">
          finalScore = (relevance * 0.60) + (importance * 0.25) + (recency * 0.15)
        </div>
        <ul>
          <li>
            <strong>Relevance (<code>lexicalScore</code>):</strong> fraction of
            unique normalized query tokens present in the memory content.
          </li>
          <li>
            <strong>Importance:</strong> the stored memory&apos;s{" "}
            <code>importance</code> value clamped to <code>[0, 1]</code>.
          </li>
          <li>
            <strong>Recency (<code>recencyScore</code>):</strong> exponential
            decay <code>exp(-ageDays / 30)</code> from <code>createdAt</code> to
            query time.
          </li>
        </ul>
        <p>
          Candidates are sorted descending by <code>finalScore</code>. The top{" "}
          <code>limit</code> (default <code>5</code>, clamped at <code>0</code>)
          are marked <code>selected: true</code> with reason{" "}
          <code>&quot;Selected within retrieval limit.&quot;</code>; remaining
          candidates stay visible in the trace with <code>selected: false</code>{" "}
          and reason <code>&quot;Excluded by retrieval limit.&quot;</code>.
        </p>
      </section>

      <section className="docs-section" id="tracing">
        <h2>Transparency as data</h2>
        <p>
          Cortex treats tracing as part of the return value, not console output.
          Both <code>FormationTrace</code> and <code>RetrievalTrace</code> are
          plain JSON-serializable objects designed for assertions in automated
          tests and rendering in developer tools like the playground.
        </p>
        <p>
          Because <code>RetrievalCandidateTrace</code> includes{" "}
          <code>content</code>, <code>memoryType</code>, and <code>rank</code>,
          a trace inspector can display the entire ranking explanation without
          holding a reference to the store or knowing how the retriever scored
          items.
        </p>
      </section>
    </DocsShell>
  );
}
