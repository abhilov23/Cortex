import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "MCP Server & External Adapters — Cortex Documentation",
  description:
    "Connect Antigravity, Claude, and ChatGPT via @abhilov/cortex-mcp with live Studio traces, plus Supermemory and Mem0 adapters and turn-runner middleware.",
};

const RUN_MCP = `# Stdio MCP server (shared memory & trace files with Cortex Studio)
$env:CORTEX_DATA_PATH=".cortex-memory.json"
$env:CORTEX_TRACE_PATH=".cortex-traces.json"
pnpm --filter @abhilov/cortex-mcp start:stdio

# HTTP + OpenAPI 3.1 server (default http://localhost:3333)
$env:CORTEX_API_KEY="optional-bearer-token"
pnpm --filter @abhilov/cortex-mcp start:http`;

const MCP_CONFIG = `{
  "mcpServers": {
    "cortex-memory": {
      "command": "npx",
      "args": ["tsx", "/ABSOLUTE/PATH/TO/Cortex/packages/mcp/src/bin/stdio.ts"],
      "env": {
        "CORTEX_DATA_PATH": "/ABSOLUTE/PATH/TO/.cortex-memory.json",
        "CORTEX_TRACE_PATH": "/ABSOLUTE/PATH/TO/.cortex-traces.json"
      }
    }
  }
}`;

const ADAPTER_USAGE = `import {
  SupermemoryClient,
  SupermemoryRetriever,
  SupermemoryStore,
  SupermemoryContextSource,
} from "@abhilov/cortex-adapter-supermemory";
import { Mem0Client, Mem0Retriever, Mem0Store } from "@abhilov/cortex-adapter-mem0";

// Credentials stay strictly server-side in environment variables
const sm = new SupermemoryClient({ apiKey: process.env.SUPERMEMORY_API_KEY! });
const smStore = new SupermemoryStore(sm);
const smRetriever = new SupermemoryRetriever(sm, "hybrid");
const smRag = new SupermemoryContextSource(sm, 4);

const m0 = new Mem0Client({ apiKey: process.env.MEM0_API_KEY! });
const m0Store = new Mem0Store(m0);
const m0Retriever = new Mem0Retriever(m0);`;

const MIDDLEWARE_USAGE = `import {
  createCortexTurnRunner,
  createJsonlTraceSink,
  createOtlpTraceSink,
  createWebhookTraceSink,
} from "@abhilov/cortex-memory";

traceStore.addSink(createJsonlTraceSink());
traceStore.addSink(createWebhookTraceSink({ url: "https://collector.example/traces" }));
traceStore.addSink(
  createOtlpTraceSink({ endpoint: "http://localhost:4318/v1/traces", serviceName: "cortex-app" }),
);

const runner = createCortexTurnRunner({ cortex, traceStore });
const pre = await runner.beforeTurn({
  query: userMessage,
  scope: { namespace: "app", userId: "user_1" },
  systemPrompt: "Be concise.",
  tokenBudget: 240,
});

// Call your model with pre.prompt, then record formation + model_call under the same correlationId
await runner.afterTurn({
  correlationId: pre.correlationId,
  scope: { namespace: "app", userId: "user_1" },
  userMessage,
  provider: "openai",
  model: "gpt-4o-mini",
  promptTokens: 82,
  completionTokens: 24,
  latencyMs: 210,
});`;

export default function McpPage() {
  return (
    <DocsShell
      title="MCP Server, Middleware & Adapters"
      lead="Expose Cortex over MCP stdio or OpenAPI 3.1, share live trace files with Cortex Studio, plug in Supermemory or Mem0 credentials, and wrap any LLM loop with correlated tracing."
    >
      <section className="docs-section" id="mcp">
        <h2>Shared MCP &amp; OpenAPI server</h2>
        <p>
          <code>@abhilov/cortex-mcp</code> backs the <code>plugins/antigravity</code>,{" "}
          <code>plugins/claude</code>, and <code>plugins/chatgpt</code> bundles.
          Setting <code>CORTEX_TRACE_PATH</code> to the same{" "}
          <code>.cortex-traces.json</code> used by Cortex Studio lets every MCP
          tool call appear live inside Studio&apos;s{" "}
          <strong>Request Traces</strong> view.
        </p>
        <CodeBlock filename="terminal" code={RUN_MCP} />
        <CodeBlock filename="mcp_config.json" code={MCP_CONFIG} />
        <ul>
          <li><code>cortex_remember</code> — form, deduplicate, detect conflicts, redact PII, and store (6-level hierarchical scope).</li>
          <li><code>cortex_recall</code> — hybrid semantic/lexical recall with full <code>RetrievalTrace</code> &amp; explainability signals.</li>
          <li><code>cortex_forget</code> — delete a memory record by ID.</li>
          <li><code>cortex_build_context</code> — token-budgeted context funnel with reasons.</li>
          <li><code>cortex_list_memories</code> — filter by hierarchical scope, type, and all 8 lifecycle states.</li>
          <li><code>cortex_diagnose</code> — 7-stage failure diagnosis.</li>
          <li><code>cortex_get_traces</code> — query persisted structured traces by kind or <code>correlationId</code>.</li>
          <li><code>cortex_memory_history</code> — return versioned <code>fromStatus &rarr; toStatus</code> history entries for a memory.</li>
          <li><code>cortex_memory_at</code> — time-travel query reconstructing content, status, and version at an ISO timestamp.</li>
          <li><code>cortex_replay</code> — non-mutating side-by-side Original vs Replay comparison over a frozen snapshot.</li>
          <li><code>cortex_eval_compare</code> — benchmark named pipelines (<code>bm25</code>, <code>vector</code>, <code>hybrid</code>, <code>hybrid-mmr</code>, <code>hybrid-threshold</code>).</li>
          <li><code>cortex_optimize</code> — 16-combo grid search returning a recommendation-only configuration.</li>
        </ul>
      </section>

      <section className="docs-section" id="adapters">
        <h2>Supermemory &amp; Mem0 adapters</h2>
        <p>
          Zero-dependency REST adapters map external hosted memory APIs onto{" "}
          <code>MemoryStore</code>, <code>Retriever</code>, and{" "}
          <code>ContextSourceAdapter</code> using <code>withTimeout</code>,{" "}
          <code>withRetry</code>, and <code>CortexProviderError</code>. Because
          hosted APIs do not expose internal signal weights, traces explicitly
          label results as externally scored instead of fabricating sub-scores.
        </p>
        <CodeBlock filename="adapters.ts" code={ADAPTER_USAGE} />
      </section>

      <section className="docs-section" id="middleware">
        <h2>Turn-runner middleware &amp; trace sinks</h2>
        <p>
          Use <code>createCortexTurnRunner</code> to wrap any Vercel AI SDK,
          LangGraph, OpenAI, or Anthropic loop with correlated retrieval,
          context, formation, storage, and <code>model_call</code> traces, and
          forward events to JSONL stdout, HTTP collectors, or OpenTelemetry
          OTLP/HTTP backends with <code>createJsonlTraceSink</code>,{" "}
          <code>createWebhookTraceSink</code>, and{" "}
          <code>createOtlpTraceSink</code>.
        </p>
        <CodeBlock filename="turn-runner.ts" code={MIDDLEWARE_USAGE} />
      </section>
    </DocsShell>
  );
}
