import type { Metadata } from "next";
import { CodeBlock } from "../../../../components/code-block";
import { DocsShell } from "../../../../components/docs-shell";

export const metadata: Metadata = {
  title: "Integrations & Custom Adapters — Cortex Documentation",
  description:
    "How projects connect Cortex to SQLite, Postgres+pgvector, Ollama, OpenAI, Anthropic, Supermemory, Mem0, or custom in-house stores.",
};

const IN_SQLITE_APP = `import { Cortex } from "@abhilov/cortex-core";
import { SqliteMemoryStore, SqliteTraceStore } from "@abhilov/cortex-adapter-sqlite";
import { BasicMemoryFormer, HybridRetriever } from "@abhilov/cortex-memory";

// Single-file WAL database (requires Node >= 22.5)
const store = new SqliteMemoryStore("./data/cortex.db");
const traceStore = new SqliteTraceStore("./data/cortex.db");

export const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store }),
  traceStore,
});`;

const IN_POSTGRES_APP = `import { Pool } from "pg";
import { Cortex } from "@abhilov/cortex-core";
import {
  POSTGRES_SCHEMA_SQL,
  PostgresMemoryStore,
  PostgresVectorStore,
} from "@abhilov/cortex-adapter-postgres";
import { BasicMemoryFormer, HybridRetriever } from "@abhilov/cortex-memory";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(POSTGRES_SCHEMA_SQL); // creates tables + pgvector HNSW index

const store = new PostgresMemoryStore(pool);
const vectors = new PostgresVectorStore(pool);

export const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store }),
});`;

const IN_LLM_FORMER_APP = `import { Cortex } from "@abhilov/cortex-core";
import {
  AnthropicLLMProvider,
  LLMMemoryFormer,
  OpenAICompatibleEmbedder,
  OpenAICompatibleLLMProvider,
} from "@abhilov/cortex-adapter-providers";
import { InMemoryStore, InMemoryTraceStore } from "@abhilov/cortex-storage";
import { CachedEmbedder, HybridRetriever } from "@abhilov/cortex-memory";

const traceStore = new InMemoryTraceStore();
const store = new InMemoryStore();

// Works with OpenAI, OpenRouter, Groq, DeepSeek, or local Ollama (/v1)
const llm = new OpenAICompatibleLLMProvider({
  apiKey: process.env.OPENAI_API_KEY,
  model: "gpt-4o-mini",
  costPer1kInputUsd: 0.00015,
  costPer1kOutputUsd: 0.0006,
});
// Or: new AnthropicLLMProvider({ apiKey, model: "claude-sonnet-4" })

const embedder = new CachedEmbedder(
  new OpenAICompatibleEmbedder({
    apiKey: process.env.OPENAI_API_KEY,
    model: "text-embedding-3-small",
  }),
);

export const cortex = new Cortex({
  store,
  former: new LLMMemoryFormer({ llm, traceStore }),
  retriever: new HybridRetriever({ store, embedder }),
  embedder,
  traceStore,
});`;

const IN_HOSTED_APP = `import {
  SupermemoryClient,
  SupermemoryContextSource,
  SupermemoryRetriever,
  SupermemoryStore,
} from "@abhilov/cortex-adapter-supermemory";
import { Mem0Client, Mem0Retriever, Mem0Store } from "@abhilov/cortex-adapter-mem0";

const sm = new SupermemoryClient({ apiKey: process.env.SUPERMEMORY_API_KEY! });
const smStore = new SupermemoryStore(sm);
const smRetriever = new SupermemoryRetriever(sm, "hybrid");
const smRagChunks = new SupermemoryContextSource(sm, 4);

const m0 = new Mem0Client({ apiKey: process.env.MEM0_API_KEY! });
const m0Store = new Mem0Store(m0);
const m0Retriever = new Mem0Retriever(m0);`;

const WORKING_CUSTOM_STORE = `import type { Memory, MemoryQuery, MemoryStore } from "@abhilov/cortex-core";

export class MapBackedStore implements MemoryStore {
  private readonly rows = new Map<string, Memory>();

  async create(memory: Memory): Promise<Memory> {
    this.rows.set(memory.id, memory);
    return memory;
  }

  async get(id: string): Promise<Memory | null> {
    return this.rows.get(id) ?? null;
  }

  async update(id: string, updates: Partial<Memory>): Promise<Memory | null> {
    const prev = this.rows.get(id);
    if (!prev) return null;
    const next = { ...prev, ...updates, id: prev.id, updatedAt: new Date() };
    this.rows.set(id, next);
    return next;
  }

  async delete(id: string): Promise<boolean> {
    return this.rows.delete(id);
  }

  async list(q: MemoryQuery): Promise<Memory[]> {
    return [...this.rows.values()].filter((m) => {
      if (q.namespace && m.scope.namespace !== q.namespace) return false;
      if (q.userId && m.scope.userId !== q.userId) return false;
      if (q.status && (m.status ?? "active") !== q.status) return false;
      if (q.type && m.type !== q.type) return false;
      return true;
    });
  }
}`;

export default function CustomAdaptersPage() {
  return (
    <DocsShell
      title="Integrations & Custom Adapters"
      lead="Real working examples showing how teams wire Cortex into SQLite, Postgres+pgvector, OpenAI/Ollama/Anthropic, Supermemory, Mem0, or custom stores."
    >
      <section className="docs-section" id="sqlite">
        <h2>Local app with SQLite (WAL)</h2>
        <p>
          Ideal for CLI tools, desktop agents, and self-hosted single-node apps.
          Share the same <code>cortex.db</code> with Cortex Studio using{" "}
          <code>--sqlite ./data/cortex.db</code>.
        </p>
        <CodeBlock filename="lib/cortex-sqlite.ts" code={IN_SQLITE_APP} />
      </section>

      <section className="docs-section" id="postgres">
        <h2>Production backend with Postgres + pgvector</h2>
        <p>
          Pass any duck-typed <code>pg.Pool</code> or <code>pg.Client</code>;{" "}
          <code>@abhilov/cortex-adapter-postgres</code> stays zero-dependency.
        </p>
        <CodeBlock filename="lib/cortex-postgres.ts" code={IN_POSTGRES_APP} />
      </section>

      <section className="docs-section" id="former">
        <h2>LLM extraction &amp; real embeddings</h2>
        <p>
          Replace rule-based extraction with <code>LLMMemoryFormer</code>. It
          validates JSON via <code>safeParseJson</code> and records token,
          latency, and cost metrics into <code>traceStore</code> as{" "}
          <code>model_call</code> events.
        </p>
        <CodeBlock filename="lib/cortex-llm.ts" code={IN_LLM_FORMER_APP} />
      </section>

      <section className="docs-section" id="hosted">
        <h2>Connecting Supermemory or Mem0</h2>
        <p>
          Keep API keys strictly in server-side environment variables. Traces
          clearly mark externally ranked results instead of fabricating local
          sub-scores.
        </p>
        <CodeBlock filename="lib/cortex-hosted.ts" code={IN_HOSTED_APP} />
      </section>

      <section className="docs-section" id="store">
        <h2>Writing your own custom MemoryStore</h2>
        <p>
          When wrapping Redis, DynamoDB, or an internal microservice, implement
          these five async methods and enforce scope filtering inside{" "}
          <code>list()</code>.
        </p>
        <CodeBlock filename="lib/map-store.ts" code={WORKING_CUSTOM_STORE} />
      </section>
    </DocsShell>
  );
}
