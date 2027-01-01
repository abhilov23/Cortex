import Link from "next/link";
import { AgentLayerStack } from "../components/agent-layer-stack";
import { AsciiField } from "../components/ascii-field";
import { BlueprintReveal } from "../components/blueprint-reveal";
import { CommandChip } from "../components/command-chip";
import {
  DitherCloudIcon,
  DitherLaptopIcon,
  DitherServerIcon,
} from "../components/dither-art";
import { HeroCodeCard } from "../components/hero-code-card";
import { PipelineDiagram } from "../components/pipeline-diagram";
import { ScoreMixChart } from "../components/score-mix-chart";
import { TraceWorkbench } from "../components/trace-workbench";
import { DOC_NAV } from "../lib/docs-nav";

const DOC_CARDS = DOC_NAV.flatMap((group) => group.items).filter(
  (item) => item.href !== "/",
);

const DIAGNOSIS_STAGES = [
  { name: "Formation", state: "pass" },
  { name: "Storage", state: "pass" },
  { name: "Lifecycle", state: "pass" },
  { name: "Retrieval", state: "pass" },
  { name: "Context", state: "fail" },
];

const FUNNEL_ROWS = [
  { label: "Available", count: 14, pct: 100 },
  { label: "Retrieved", count: 9, pct: 64 },
  { label: "Selected", count: 5, pct: 36 },
  { label: "Injected", count: 3, pct: 21 },
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-fallback-grid" aria-hidden="true" />
        <AsciiField />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">Design, trace &amp; optimize AI agent memory.</h1>
            <p className="hero-lead">
              Cortex is an open-source memory engineering platform for AI agents
              — <strong>Design &rarr; Run &rarr; Observe &rarr; Evaluate &rarr; Optimize</strong>{" "}
              every memory decision in TypeScript.
            </p>
            <div className="hero-actions">
              <Link href="/docs/quickstart" className="key key--primary">
                Read the quickstart
              </Link>
              <Link href="/docs/designing-memory" className="key">
                Designing memory
              </Link>
              <Link href="/docs/evaluations" className="key">
                Evals &amp; metrics
              </Link>
            </div>
            <CommandChip command="pnpm add @abhilov/cortex-core @abhilov/cortex-storage @abhilov/cortex-memory" />
          </div>

          <HeroCodeCard />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">01 · THE MENTAL MODEL</div>
              <h2 className="section-title">
                Don&apos;t treat agent memory as a black box
              </h2>
            </div>
            <p className="section-desc">
              Design your pipeline explicitly, observe every stage with
              structured traces, evaluate with IR &amp; context metrics, and
              iterate on real evidence.
            </p>
          </div>
          <div className="loop-grid">
            <Link href="/docs/designing-memory" className="loop-card">
              <span className="loop-step">01</span>
              <span className="loop-title">Design</span>
              <p className="loop-desc">Configure extraction, search, retrieval, ranking, filtering, and context assembly.</p>
            </Link>
            <Link href="/docs/pipelines" className="loop-card">
              <span className="loop-step">02</span>
              <span className="loop-title">Run</span>
              <p className="loop-desc">Execute explicit 7-stage Remember and Recall pipelines inside your agent.</p>
            </Link>
            <Link href="/docs/observability" className="loop-card">
              <span className="loop-step">03</span>
              <span className="loop-title">Observe</span>
              <p className="loop-desc">Inspect per-stage timings, scores, conflicts, and exact selection reasons.</p>
            </Link>
            <Link href="/docs/evaluations" className="loop-card">
              <span className="loop-step">04</span>
              <span className="loop-title">Evaluate</span>
              <p className="loop-desc">Score Precision@K, Recall@K, MRR, nDCG@K, pollution, and token efficiency.</p>
            </Link>
            <Link href="/docs/platform#optimize" className="loop-card">
              <span className="loop-step">05</span>
              <span className="loop-title">Optimize</span>
              <p className="loop-desc">Replay snapshots, compare experiments, and tune trade-offs without guesswork.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">02 · OBSERVABILITY &amp; TOOLING</div>
              <h2 className="section-title">
                Built to debug every memory failure
              </h2>
            </div>
            <p className="section-desc">
              Every retrieval score, conflict link, token budget drop, and
              diagnosis check is returned as inspectable structured data.
            </p>
          </div>

          <div className="bento-grid">
            <BlueprintReveal className="bento-card bento-span-7" delay={0}>
              <div className="bento-copy">
                <h3 className="bento-title">Interactive hybrid scoring &amp; reranking</h3>
                <p className="bento-text">
                  Switch weight presets below to watch semantic, lexical,
                  importance, and recency contributions re-rank memories live.
                </p>
              </div>
              <ScoreMixChart />
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-5" delay={0.05}>
              <div className="bento-copy">
                <h3 className="bento-title">Studio, MCP &amp; host plugins</h3>
                <p className="bento-text">
                  Run local-first DevTools at <code>127.0.0.1:4400</code> or
                  connect one shared MCP stdio and OpenAPI 3.1 server.
                </p>
              </div>
              <div className="plugin-stack">
                <div className="plugin-row">
                  <span className="plugin-name">Cortex Studio</span>
                  <code className="plugin-path">packages/studio</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Antigravity</span>
                  <code className="plugin-path">plugins/antigravity</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Claude Code &amp; Desktop</span>
                  <code className="plugin-path">plugins/claude</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">ChatGPT Actions</span>
                  <code className="plugin-path">plugins/chatgpt</code>
                </div>
              </div>
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-4" delay={0.08}>
              <div className="bento-copy">
                <h3 className="bento-title">Conflicts &amp; time travel</h3>
                <p className="bento-text">
                  Resolves contradictions via 5 pluggable strategies and lets
                  you scrub history via <code>memory.at()</code> without silent
                  overwrites.
                </p>
              </div>
              <div className="mini-conflict">
                <div className="mini-conflict-row">
                  <code>User prefers Python.</code>
                  <span className="mini-tag mini-tag--warn">superseded</span>
                </div>
                <div className="mini-conflict-row">
                  <code>User prefers TypeScript.</code>
                  <span className="mini-tag mini-tag--ok">active</span>
                </div>
              </div>
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-4" delay={0.12}>
              <div className="bento-copy">
                <h3 className="bento-title">Seven-stage failure diagnosis</h3>
                <p className="bento-text">
                  Pinpoints whether a missing fact dropped in formation, scope,
                  lifecycle, ranking, context budget, or model output.
                </p>
              </div>
              <div className="mini-diag">
                {DIAGNOSIS_STAGES.map((stage) => (
                  <div key={stage.name} className="mini-diag-row">
                    <span>{stage.name}</span>
                    <code
                      className={
                        stage.state === "fail"
                          ? "mini-tag mini-tag--warn"
                          : "mini-tag mini-tag--ok"
                      }
                    >
                      {stage.state}
                    </code>
                  </div>
                ))}
              </div>
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-4" delay={0.16}>
              <div className="bento-copy">
                <h3 className="bento-title">Context engine funnel</h3>
                <p className="bento-text">
                  Distinguishes stored knowledge from what actually fit inside
                  the model prompt after deduplication and compression.
                </p>
              </div>
              <div className="mini-funnel">
                {FUNNEL_ROWS.map((row) => (
                  <div key={row.label} className="mini-signal-row">
                    <span className="mini-signal-label">{row.label}</span>
                    <div className="mini-bar-track">
                      <div
                        className="mini-bar-fill mini-bar-fill--accent"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <code className="mini-signal-val">{row.count}</code>
                  </div>
                ))}
              </div>
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-6" delay={0.18}>
              <div className="bento-copy">
                <h3 className="bento-title">Scopes, typed memories &amp; hooks</h3>
                <p className="bento-text">
                  Isolate tenants across <code>org &rarr; app &rarr; ns &rarr; user &rarr; agent &rarr; session</code>,
                  validate structured schemas with <code>defineMemory()</code>,
                  and intercept all 10 lifecycle hooks.
                </p>
              </div>
              <div className="plugin-stack">
                <div className="plugin-row">
                  <span className="plugin-name">Multi-scope allow-list</span>
                  <code className="plugin-path">query.scopes</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Typed memory schemas</span>
                  <code className="plugin-path">defineMemory()</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Middleware hooks</span>
                  <code className="plugin-path">before/after × 5</code>
                </div>
              </div>
            </BlueprintReveal>

            <BlueprintReveal className="bento-card bento-span-6" delay={0.2}>
              <div className="bento-copy">
                <h3 className="bento-title">Replay, benchmark &amp; auto-tune</h3>
                <p className="bento-text">
                  Rerun frozen snapshots non-mutatingly with{" "}
                  <code>replayRetrieval()</code>, compare named pipelines on
                  Recall@K &amp; MRR, and get constraint-aware recommendations
                  via <code>optimize()</code>.
                </p>
              </div>
              <div className="plugin-stack">
                <div className="plugin-row">
                  <span className="plugin-name">Non-mutating replay</span>
                  <code className="plugin-path">POST /api/replay</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Pipeline benchmark</span>
                  <code className="plugin-path">evals.compare()</code>
                </div>
                <div className="plugin-row">
                  <span className="plugin-name">Auto-tune grid (16×)</span>
                  <code className="plugin-path">cortex.optimize()</code>
                </div>
              </div>
            </BlueprintReveal>
          </div>
        </div>
      </section>

      <section className="section section--graphite">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker section-kicker--light">02 · LAYER STACK &amp; PIPELINE</div>
              <h2 className="section-title section-title--light">
                Trace every layer from storage to agent
              </h2>
            </div>
            <p className="section-desc section-desc--light">
              Hover, click, or arrow-key through the 3D exploded stack to watch
              traces travel between layers and inspect each contract live.
            </p>
          </div>
          <AgentLayerStack />
          <div style={{ marginTop: 40 }}>
            <PipelineDiagram />
          </div>
        </div>
      </section>

      <section className="section section--paper-2">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">03 · LIVE RUNTIME</div>
              <h2 className="section-title">Every decision leaves a trace</h2>
            </div>
            <p className="section-desc">
              Edit the message or query below to run the real Cortex runtime in
              your browser with live elbow connectors.
            </p>
          </div>
          <TraceWorkbench />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">04 · MONOREPO</div>
              <h2 className="section-title">Five packages, one acyclic graph</h2>
            </div>
            <p className="section-desc">
              Every layer depends strictly downward with zero circular imports.
            </p>
          </div>

          <div className="table-wrap">
            <table className="api-table">
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Exports</th>
                  <th>Depends on</th>
                  <th>Responsibility</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <code>@abhilov/cortex-core</code>
                  </td>
                  <td>
                    <code>Cortex</code>, <code>strategies</code>, hooks, typed
                    schemas, time-travel &amp; resilience types
                  </td>
                  <td>None (zero deps)</td>
                  <td>
                    Public SDK plus representation, lifecycle, hierarchical
                    scope, formation, storage, retrieval, context, provider,
                    observability, and pluggable strategy contracts.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@abhilov/cortex-storage</code>
                  </td>
                  <td>
                    <code>InMemoryStore</code>, <code>InMemoryTraceStore</code>,{" "}
                    <code>InMemoryVectorStore</code>
                  </td>
                  <td>
                    <code>@abhilov/cortex-core</code>
                  </td>
                  <td>
                    CRUD, trace sinks, and vector search adapters with org,
                    app, namespace, user, agent, session, source, time, and
                    metadata filtering.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@abhilov/cortex-memory</code>
                  </td>
                  <td>
                    27 strategies (incl. 5 conflict resolvers),{" "}
                    <code>replayRetrieval</code>, <code>CortexEvaluator</code>,{" "}
                    <code>optimizePipeline</code>, <code>ContextEngine</code>
                  </td>
                  <td>
                    <code>@abhilov/cortex-core</code>, <code>@abhilov/cortex-storage</code>
                  </td>
                  <td>
                    Memory &amp; context engines, non-mutating replay debugger,
                    benchmarking &amp; auto-tuner, turn runner, OTLP/JSONL
                    sinks, 14-case evals, and PII/TTL governance.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@abhilov/cortex-mcp</code>
                  </td>
                  <td>
                    MCP stdio &amp; HTTP/OpenAPI 3.1 server (12 tools)
                  </td>
                  <td>
                    <code>@abhilov/cortex-core</code>, <code>@abhilov/cortex-storage</code>,{" "}
                    <code>@abhilov/cortex-memory</code>
                  </td>
                  <td>
                    Shared persistent tool server with{" "}
                    <code>JsonFileTraceStore</code> backing Antigravity,
                    Claude, and ChatGPT plugins.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@abhilov/cortex-studio</code>
                  </td>
                  <td>
                    <code>cortex studio</code> CLI, HTTP UI &amp; live SSE
                  </td>
                  <td>
                    <code>@abhilov/cortex-core</code>, <code>@abhilov/cortex-storage</code>,{" "}
                    <code>@abhilov/cortex-memory</code>, <code>@abhilov/cortex-mcp</code>
                  </td>
                  <td>
                    Local-first DevTools at <code>127.0.0.1:4400</code> with
                    Time Travel scrubber, explainability drawer, Strategy Lab,
                    Replay Debugger, Benchmark &amp; Auto-Tune, and SQLite WAL
                    live streaming.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section section--paper-2">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">Documentation index</h2>
            <p className="section-desc">
              Guides, architecture notes, and complete TypeScript references.
            </p>
          </div>

          <div className="index-grid">
            {DOC_CARDS.map((item) => (
              <Link key={item.href} href={item.href} className="index-link">
                <span className="index-link-title">{item.title}</span>
                <span className="index-link-desc">{item.description}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">05 · DEPLOY ANYWHERE</div>
              <h2 className="section-title">
                Runs on your laptop, in your stack, or via hosted APIs
              </h2>
            </div>
            <p className="section-desc">
              Swap storage and model adapters without changing a line of your
              Cortex runtime code.
            </p>
          </div>

          <div className="deploy-grid">
            <Link href="/docs/playground#studio" className="deploy-card">
              <div className="dither-stage">
                <DitherServerIcon />
              </div>
              <div className="deploy-meta">
                <span className="deploy-title">In your stack</span>
                <span className="deploy-link">
                  Postgres + pgvector &amp; MCP <span aria-hidden="true">↗</span>
                </span>
              </div>
            </Link>

            <Link href="/docs/mcp#adapters" className="deploy-card">
              <div className="dither-stage">
                <DitherCloudIcon />
              </div>
              <div className="deploy-meta">
                <span className="deploy-title">With hosted APIs</span>
                <span className="deploy-link">
                  Supermemory, Mem0 &amp; OpenAI <span aria-hidden="true">↗</span>
                </span>
              </div>
            </Link>

            <Link href="/docs/playground#studio" className="deploy-card">
              <div className="dither-stage">
                <DitherLaptopIcon />
              </div>
              <div className="deploy-meta">
                <span className="deploy-title">On your laptop</span>
                <span className="deploy-link">
                  Cortex Studio, SQLite &amp; JSON <span aria-hidden="true">↗</span>
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="close-band">
        <div className="container close-inner">
          <div>
            <h2>Start with a working slice</h2>
            <p className="section-desc">
              Run the quickstart in Node or inspect live traces in the local
              Cortex Portal.
            </p>
          </div>
          <div className="hero-actions">
            <Link href="/docs/quickstart" className="key key--primary">
              Open quickstart
            </Link>
            <Link href="/docs/playground" className="key">
              Studio &amp; Portal
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
