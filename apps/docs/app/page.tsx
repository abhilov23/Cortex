import Link from "next/link";
import { AsciiField } from "../components/ascii-field";
import { CommandChip } from "../components/command-chip";
import { TraceWorkbench } from "../components/trace-workbench";
import { DOC_NAV } from "../lib/docs-nav";

const HERO_SNIPPET = `import { Cortex } from "@cortex/core";
import { InMemoryStore } from "@cortex/storage";
import { BasicMemoryFormer, BasicRetriever } from "@cortex/memory";

const store = new InMemoryStore();
const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new BasicRetriever(store),
});

const saved = await cortex.remember({
  content: "I primarily use TypeScript for backend development.",
  scope: { userId: "user_1" },
});

const found = await cortex.recall({
  query: "What language does the user use for backend?",
  scope: { userId: "user_1" },
  limit: 5,
});`;

const DOC_CARDS = DOC_NAV.flatMap((group) => group.items).filter(
  (item) => item.href !== "/",
);

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-fallback-grid" aria-hidden="true" />
        <AsciiField />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">Memory you can inspect.</h1>
            <p className="hero-lead">
              TypeScript memory runtime returning structured traces for every
              formation and retrieval decision.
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

          <div className="hero-aside">
            <div className="graphite-bar">
              <span className="graphite-filename">runtime.ts</span>
              <span>TypeScript</span>
            </div>
            <pre className="graphite-pre">
              <code>{HERO_SNIPPET}</code>
            </pre>
          </div>
        </div>
      </section>

      <section className="section section--paper-2">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">Every decision leaves a trace</h2>
            <p className="section-desc">
              Edit the message or query below to run the real Cortex runtime in
              your browser and inspect both FormationTrace and RetrievalTrace.
            </p>
          </div>
          <TraceWorkbench />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">Three packages, one clear boundary</h2>
            <p className="section-desc">
              Dependencies flow strictly downward with zero circular imports.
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
                    <code>Cortex</code>, contracts, trace types
                  </td>
                  <td>None</td>
                  <td>
                    Public SDK plus representation, formation, storage, and
                    retrieval interfaces.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/storage</code>
                  </td>
                  <td>
                    <code>InMemoryStore</code>, storage types
                  </td>
                  <td>
                    <code>@cortex/core</code>
                  </td>
                  <td>
                    Reference in-memory adapter and re-exported storage
                    contracts.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>@cortex/memory</code>
                  </td>
                  <td>
                    <code>BasicMemoryFormer</code>, <code>BasicRetriever</code>
                  </td>
                  <td>
                    <code>@cortex/core</code>, <code>@cortex/storage</code>
                  </td>
                  <td>
                    Deterministic rule-based formation, lexical and recency
                    scoring, and ranked retrieval.
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>apps/playground</code>
                  </td>
                  <td>Inspector web app</td>
                  <td>All three packages</td>
                  <td>
                    Browser tool to form memories, inspect scope state, and
                    debug retrieval traces.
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
            <h2 className="section-title">Public SDK surface</h2>
            <p className="section-desc">
              The runtime coordinates injected abstractions without coupling to
              a database or LLM provider.
            </p>
          </div>

          <div className="flow-grid">
            <div className="flow-item">
              <h3 className="flow-item-title">Formation &amp; storage</h3>
              <code className="flow-item-pkg">cortex.remember(input)</code>
              <p className="flow-item-copy">
                Extracts candidates, filters duplicates inside the exact scope,
                persists accepted memories, and returns FormationTrace.
              </p>
            </div>
            <div className="flow-item">
              <h3 className="flow-item-title">Retrieval &amp; ranking</h3>
              <code className="flow-item-pkg">cortex.recall(query)</code>
              <p className="flow-item-copy">
                Scores scoped candidates on relevance, importance, and recency,
                applies the limit, and returns RetrievalTrace.
              </p>
            </div>
            <div className="flow-item">
              <h3 className="flow-item-title">Explicit deletion</h3>
              <code className="flow-item-pkg">cortex.forget(id)</code>
              <p className="flow-item-copy">
                Removes a memory record through the configured MemoryStore
                contract and reports whether it existed.
              </p>
            </div>
            <div className="flow-item">
              <h3 className="flow-item-title">Swappable engines</h3>
              <code className="flow-item-pkg">MemoryFormer</code>
              <p className="flow-item-copy">
                Replace BasicMemoryFormer, InMemoryStore, or BasicRetriever with
                custom or LLM-backed implementations.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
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

      <section className="close-band">
        <div className="container close-inner">
          <div>
            <h2>Start with a working slice</h2>
            <p className="section-desc">
              Run the quickstart in Node or inspect live traces in the local
              playground.
            </p>
          </div>
          <div className="hero-actions">
            <Link href="/docs/quickstart" className="key key--primary">
              Open quickstart
            </Link>
            <Link href="/docs/playground" className="key">
              Playground guide
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
