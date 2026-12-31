"use client";

import { useState } from "react";

interface ArchNode {
  id: string;
  label: string;
  subtitle: string;
  tag?: string;
  accent?: boolean;
}

const LAYERS: Array<{ tier: string; nodes: ArchNode[] }> = [
  {
    tier: "Applications & plugins",
    nodes: [
      {
        id: "portal",
        label: "apps/playground",
        subtitle: "Cortex Portal (7 views)",
      },
      {
        id: "docs",
        label: "apps/docs",
        subtitle: "Documentation site",
      },
      {
        id: "plugins",
        label: "plugins/*",
        subtitle: "Antigravity, Claude, ChatGPT",
      },
    ],
  },
  {
    tier: "Tool server",
    nodes: [
      {
        id: "mcp",
        label: "@cortex/mcp",
        subtitle: "MCP stdio + HTTP OpenAPI 3.1 + JsonFileMemoryStore",
      },
    ],
  },
  {
    tier: "Engine implementations",
    nodes: [
      {
        id: "memory",
        label: "@cortex/memory",
        subtitle:
          "Formation, Hybrid Retrieval, Reranking, Lifecycle, Consolidation, Decay, ContextEngine, Diagnosis, Evals",
      },
    ],
  },
  {
    tier: "Storage adapters",
    nodes: [
      {
        id: "storage",
        label: "@cortex/storage",
        subtitle: "InMemoryStore, InMemoryTraceStore, InMemoryVectorStore",
      },
    ],
  },
  {
    tier: "Contracts & SDK",
    nodes: [
      {
        id: "core",
        label: "@cortex/core",
        subtitle:
          "Cortex SDK, contracts, conflict detector, resilience, trace stats",
        tag: "zero runtime deps",
        accent: true,
      },
    ],
  },
];

function DownConnector({ split = false }: { split?: boolean }) {
  if (split) {
    return (
      <svg
        className="arch-arrows"
        viewBox="0 0 600 36"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M100 0V14C100 20 104 22 110 22H290C296 22 300 24 300 30V34"
          className="arch-line arch-line--accent"
        />
        <path d="M300 0V34" className="arch-line arch-line--accent" />
        <path
          d="M500 0V14C500 20 496 22 490 22H310C304 22 300 24 300 30V34"
          className="arch-line arch-line--accent"
        />
        <path d="M295 29L300 35L305 29" className="arch-head" />
      </svg>
    );
  }

  return (
    <svg
      className="arch-arrows arch-arrows--single"
      viewBox="0 0 400 28"
      fill="none"
      aria-hidden="true"
    >
      <path d="M200 0V24" className="arch-line arch-line--accent" />
      <path d="M195 19L200 25L205 19" className="arch-head" />
      <path d="M110 0V10C110 14 114 16 120 16H194" className="arch-line arch-line--muted" />
      <path d="M290 0V10C290 14 286 16 280 16H206" className="arch-line arch-line--muted" />
    </svg>
  );
}

export function PackageGraphDiagram() {
  return (
    <div className="arch-card" aria-label="Cortex acyclic package dependency diagram">
      {LAYERS.map((layer, idx) => (
        <div key={layer.tier} className="arch-tier-block">
          <div className="arch-tier-label">{layer.tier}</div>
          <div
            className={`arch-node-row ${
              layer.nodes.length > 1 ? "arch-node-row--multi" : ""
            }`}
          >
            {layer.nodes.map((node) => (
              <div
                key={node.id}
                className={`arch-node ${node.accent ? "arch-node--accent" : ""}`}
              >
                <div className="arch-node-top">
                  <code className="arch-node-title">{node.label}</code>
                  {node.tag ? (
                    <span className="arch-node-tag">{node.tag}</span>
                  ) : null}
                </div>
                <p className="arch-node-sub">{node.subtitle}</p>
              </div>
            ))}
          </div>
          {idx < LAYERS.length - 1 ? (
            <DownConnector split={idx === 0} />
          ) : null}
        </div>
      ))}
    </div>
  );
}

interface FlowSpec {
  id: string;
  label: string;
  traceKind: string;
  steps: Array<{ title: string; detail: string }>;
}

const FLOWS: FlowSpec[] = [
  {
    id: "remember",
    label: "remember()",
    traceKind: "formation + lifecycle + storage",
    steps: [
      { title: "Redact & validate", detail: "PII hooks, idempotency key, TTL" },
      { title: "Form candidates", detail: "MemoryFormer extracts typed facts" },
      { title: "Deduplicate / reinforce", detail: "Exact scope match increments strength" },
      { title: "Detect conflicts", detail: "Links mutual conflictsWith records" },
      { title: "Persist & trace", detail: "Creates v1 memory and emits traces" },
    ],
  },
  {
    id: "recall",
    label: "recall()",
    traceKind: "retrieval",
    steps: [
      { title: "Scope filter", detail: "namespace, userId, agentId, sessionId" },
      { title: "Temporal & status", detail: "Valid asOf window and active status" },
      { title: "Hybrid scoring", detail: "Semantic + lexical + importance + recency" },
      { title: "Rerank stage", detail: "Exact phrase boost, conflict -0.12 penalty" },
      { title: "Select & trace", detail: "Top limit returned; rejects keep reasons" },
    ],
  },
  {
    id: "context",
    label: "ContextEngine",
    traceKind: "context",
    steps: [
      { title: "Fetch sources", detail: "System, state, memories, RAG, tools" },
      { title: "Isolate errors", detail: "Failing sources logged, never fatal" },
      { title: "Deduplicate", detail: "Removes cross-source near-duplicates" },
      { title: "Compress", detail: "Trims fillers (system kept verbatim)" },
      { title: "Enforce budget", detail: "Orders sections & logs dropped items" },
    ],
  },
  {
    id: "forget",
    label: "forget()",
    traceKind: "storage",
    steps: [
      { title: "Lookup", detail: "Resolves record scope for audit trail" },
      { title: "Delete", detail: "Calls store.delete(memoryId)" },
      { title: "Emit audit", detail: "Records storage trace with ok boolean" },
    ],
  },
];

export function ExecutionPipelinesDiagram() {
  const [activeId, setActiveId] = useState(FLOWS[0]!.id);
  const active = FLOWS.find((f) => f.id === activeId) ?? FLOWS[0]!;

  return (
    <div className="arch-card">
      <div className="flow-tabs" role="tablist" aria-label="Execution pipelines">
        {FLOWS.map((flow) => (
          <button
            key={flow.id}
            type="button"
            role="tab"
            aria-selected={flow.id === active.id}
            className={`hero-code-tab ${
              flow.id === active.id ? "hero-code-tab--active" : ""
            }`}
            onClick={() => setActiveId(flow.id)}
          >
            {flow.label}
          </button>
        ))}
        <span className="flow-trace-badge">emits: {active.traceKind}</span>
      </div>

      <div className="flow-steps-track">
        {active.steps.map((step, index) => (
          <div key={step.title} className="flow-step-wrap">
            <div className="flow-step-card">
              <span className="flow-step-num">0{index + 1}</span>
              <strong className="flow-step-title">{step.title}</strong>
              <span className="flow-step-detail">{step.detail}</span>
            </div>
            {index < active.steps.length - 1 ? (
              <svg
                className="pipeline-connector"
                viewBox="0 0 24 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 6H20M16 2L21 6L16 10"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
