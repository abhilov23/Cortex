import type { Metadata } from "next";
import { CodeBlock } from "../../../../components/code-block";
import { DocsShell } from "../../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Custom Adapters — Cortex Documentation",
  description:
    "Replace BasicMemoryFormer, InMemoryStore, or BasicRetriever with custom or LLM-powered implementations.",
};

const CUSTOM_FORMER_CODE = `import type {
  FormationCandidateTrace,
  MemoryCandidate,
  MemoryFormer,
  MemoryInput,
  FormationResult,
} from "@cortex/core";

export class LlmMemoryFormer implements MemoryFormer {
  readonly name = "llm-memory-former";

  constructor(
    private readonly extract: (text: string) => Promise<MemoryCandidate[]>,
  ) {}

  async form(input: MemoryInput): Promise<FormationResult> {
    const startedAt = performance.now();
    const candidates = await this.extract(input.content);

    const traces: FormationCandidateTrace[] = candidates.map((candidate) => ({
      content: candidate.content,
      type: candidate.type,
      importance: candidate.importance,
      confidence: candidate.confidence,
      decision: "store",
      reason: "Extracted by configured LLM provider.",
      metadata: candidate.metadata,
    }));

    return {
      candidates,
      trace: {
        input: input.content,
        candidateCount: traces.length,
        acceptedCount: traces.length,
        skippedCount: 0,
        candidates: traces,
        durationMs: performance.now() - startedAt,
      },
    };
  }
}`;

const CUSTOM_STORE_CODE = `import type { Memory, MemoryQuery, MemoryStore } from "@cortex/core";

export class CustomDatabaseStore implements MemoryStore {
  async create(memory: Memory): Promise<Memory> {
    // INSERT INTO memories ...
    throw new Error("Implement create()");
  }

  async get(id: string): Promise<Memory | null> {
    // SELECT * FROM memories WHERE id = $1
    throw new Error("Implement get()");
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    // Preserve id and createdAt, update updatedAt
    throw new Error("Implement update()");
  }

  async delete(id: string): Promise<boolean> {
    // DELETE FROM memories WHERE id = $1
    throw new Error("Implement delete()");
  }

  async list(query: MemoryQuery): Promise<Memory[]> {
    // Apply exact equality filters for userId, agentId, sessionId, type
    throw new Error("Implement list()");
  }
}`;

const DETERMINISTIC_TEST_CODE = `import { Cortex } from "@cortex/core";
import { InMemoryStore } from "@cortex/storage";
import { BasicRetriever } from "@cortex/memory";

let counter = 0;
const store = new InMemoryStore();

const cortex = new Cortex({
  store,
  former: myCustomFormer,
  retriever: new BasicRetriever(store),
  idGenerator: () => \`mem_\${++counter}\`,
  now: () => new Date("2026-12-31T12:00:00Z"),
});`;

export default function CustomAdaptersPage() {
  return (
    <DocsShell
      title="Custom Adapters"
      lead="Because Cortex depends only on interfaces, you can swap formation, storage, or retrieval independently without touching application call sites."
    >
      <section className="docs-section" id="former">
        <h2>Custom MemoryFormer</h2>
        <p>
          Implement <code>MemoryFormer</code> to connect any LLM provider,
          structured JSON extractor, or domain-specific rule engine. Cortex
          continues to handle exact-scope deduplication, provenance, and
          persistence automatically.
        </p>
        <CodeBlock filename="llm-memory-former.ts" code={CUSTOM_FORMER_CODE} />
        <p>
          Keep <code>trace.candidates</code> entries marked{" "}
          <code>decision: &quot;store&quot;</code> aligned in order with{" "}
          <code>candidates</code>; the runtime pairs them to attach each stored{" "}
          <code>memoryId</code> or mark duplicates as <code>skip</code>.
        </p>
      </section>

      <section className="docs-section" id="store">
        <h2>Custom MemoryStore</h2>
        <p>
          Back Cortex with SQLite, Postgres, Redis, or any persistence layer by
          implementing five async methods from <code>@cortex/core</code>.
        </p>
        <CodeBlock filename="custom-store.ts" code={CUSTOM_STORE_CODE} />
      </section>

      <section className="docs-section" id="retriever">
        <h2>Custom Retriever</h2>
        <p>
          To introduce embeddings, BM25, or hybrid ranking, implement{" "}
          <code>Retriever</code> (<code>retrieve(query)</code>) and return the
          same <code>RetrievalTrace</code> contract. Enforce{" "}
          <code>query.scope</code> during candidate fetching rather than as an
          optional score weight.
        </p>
      </section>

      <section className="docs-section" id="testing">
        <h2>Deterministic testing</h2>
        <p>
          Inject <code>idGenerator</code> and <code>now</code> into{" "}
          <code>Cortex</code> to keep IDs, timestamps, and recency scores
          reproducible across Vitest runs.
        </p>
        <CodeBlock filename="cortex.test.ts" code={DETERMINISTIC_TEST_CODE} />
      </section>
    </DocsShell>
  );
}
