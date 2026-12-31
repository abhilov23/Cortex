import Link from "next/link";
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
import { TraceWorkbench } from "../components/trace-workbench";
import { DOC_NAV } from "../lib/docs-nav";

const DOC_CARDS = DOC_NAV.flatMap((group) => group.items).filter(
  (item) => item.href !== "/",
);

const SIGNAL_BARS = [
  { label: "Semantic", value: "0.71", pct: 71, accent: true },
  { label: "Lexical", value: "0.44", pct: 44, accent: false },
  { label: "Importance", value: "0.90", pct: 90, accent: false },
  { label: "Recency", value: "0.96", pct: 96, accent: false },
  { label: "Rerank adj", value: "+0.08", pct: 58, accent: true },
];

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
            <h1 className="hero-title">Observable memory for AI agents.</h1>
            <p className="hero-lead">
              Store, retrieve, consolidate, and trace every memory decision in
              TypeScript.
            </p>
            <div className="hero-actions">
              <Link href="/docs/quickstart" className="key key--primary">
                Read the quickstart
              </Link>
              <Link href="/docs/api" className="key">
                API reference
              </Link>
            </div>
            <CommandChip command="pnpm add @cortex/core @cortex/storage @cortex/memory" />
          </div>

          <HeroCodeCard />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">01 · OBSERVABILITY &amp; TOOLING</div>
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
                <h3 className="bento-title">Hybrid retrieval with explainable reranking</h3>
                <p className="bento-text">
                  Combines embeddings, lexical overlap, importance, recency,
                  confidence, reinforcement, and strength with visible pre and
                  post rerank deltas.
                </p>
              </div>
              <div className="mini-signals">
                {SIGNAL_BARS.map((bar) => (
                  <div key={bar.label} className="mini-signal-row">
                    <span className="mini-signal-label">{bar.label}</span>
                    <div className="mini-bar-track">
                      <div
                        className={`mini-bar-fill ${
                          bar.accent ? "mini-bar-fill--accent" : ""
                        }`}
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                    <code className="mini-signal-val">{bar.value}</code>
                  </div>
                ))}
              </div>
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
                <h3 className="bento-title">Conflicts &amp; lifecycle history</h3>
                <p className="bento-text">
                  Reinforces duplicates, links contradictions, and tracks
                  validFrom to validUntil windows without silent overwrites.
                </p>
              </div>
              <div className="mini-conflict">
                <div className="mini-conflict-row">
                  <code>I prefer npm.</code>
                  <span className="mini-tag mini-tag--warn">superseded</span>
                </div>
                <div className="mini-conflict-row">
                  <code>I prefer pnpm.</code>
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
          </div>
        </div>
      </section>

      <section className="section section--graphite">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker section-kicker--light">02 · PIPELINE INSPECTOR</div>
              <h2 className="section-title section-title--light">
                Trace every stage from input to model
              </h2>
            </div>
            <p className="section-desc section-desc--light">
              Select any stage to inspect its contract, emitted signals, and the
              exact debugging question it answers.
            </p>
          </div>
          <PipelineDiagram />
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
                <tr className="is-highlighted">
                  <td>
                    <code>@cortex/core</code>
                  </td>
                  <td>
                    <code>Cortex</code>, adapters, trace &amp; resilience types
                  </td>
                  <td>None</td>
                  <td>
                    Public SDK plus representation, formation, storage,
                    retrieval, context, provider, and observability contracts.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/storage</code>
                  </td>
                  <td>
                    <code>InMemoryStore</code>, <code>InMemoryTraceStore</code>,{" "}
                    <code>InMemoryVectorStore</code>
                  </td>
                  <td>
                    <code>@cortex/core</code>
                  </td>
                  <td>
                    CRUD, trace sinks, and vector search adapters with
                    namespace, source, time, and metadata filtering.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/memory</code>
                  </td>
                  <td>
                    Hybrid retrieval, consolidation, decay,{" "}
                    <code>ContextEngine</code>, diagnosis, governance, evals
                  </td>
                  <td>
                    <code>@cortex/core</code>, <code>@cortex/storage</code>
                  </td>
                  <td>
                    Memory and context engines, IR metrics, A/B experiments,
                    PII/TTL governance, and async queue.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/mcp</code>
                  </td>
                  <td>
                    MCP stdio &amp; HTTP/OpenAPI 3.1 server
                  </td>
                  <td>All three packages</td>
                  <td>
                    Shared persistent tool server backing the Antigravity,
                    Claude, and ChatGPT plugins.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/studio</code>
                  </td>
                  <td>
                    <code>cortex studio</code> CLI, HTTP UI &amp;{" "}
                    <code>JsonFileTraceStore</code>
                  </td>
                  <td>
                    <code>@cortex/core</code>, <code>@cortex/storage</code>,{" "}
                    <code>@cortex/memory</code>, <code>@cortex/mcp</code>
                  </td>
                  <td>
                    Local-first, account-free DevTools UI at{" "}
                    <code>127.0.0.1:4400</code> for memories, timelines,
                    correlated request pipelines, diagnosis, evals, and
                    experiments.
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
