"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

interface ArchNode {
  id: string;
  label: string;
  subtitle: string;
  tag?: string;
  chips?: string[];
  accent?: boolean;
}

const LAYERS: Array<{ step: string; tier: string; nodes: ArchNode[]; columns?: number }> = [
  {
    step: "01",
    tier: "Applications & plugins",
    columns: 3,
    nodes: [
      {
        id: "portal",
        label: "apps/playground",
        subtitle: "Cortex Portal (7-view browser debugger)",
      },
      {
        id: "docs",
        label: "apps/docs",
        subtitle: "Docs site & interactive trace workbench",
      },
      {
        id: "plugins",
        label: "plugins/*",
        subtitle: "Antigravity, Claude & ChatGPT bundles",
      },
    ],
  },
  {
    step: "02",
    tier: "Local DevTools & tool servers",
    columns: 2,
    nodes: [
      {
        id: "studio",
        label: "@abhilov/cortex-studio",
        subtitle: "Local-first DevTools UI, CLI & JsonFileTraceStore",
        tag: "127.0.0.1:4400",
      },
      {
        id: "mcp",
        label: "@abhilov/cortex-mcp",
        subtitle: "MCP stdio, HTTP OpenAPI 3.1 & JsonFileMemoryStore",
      },
    ],
  },
  {
    step: "03",
    tier: "Engine implementations",
    columns: 1,
    nodes: [
      {
        id: "memory",
        label: "@abhilov/cortex-memory",
        subtitle: "Composable memory, retrieval, context, diagnosis & eval pipelines",
        chips: [
          "Formation",
          "Hybrid Retrieval",
          "Reranking",
          "Lifecycle",
          "Consolidation",
          "Decay",
          "ContextEngine",
          "Failure Diagnosis",
          "Evals & Experiments",
        ],
      },
    ],
  },
  {
    step: "04",
    tier: "Storage adapters",
    columns: 1,
    nodes: [
      {
        id: "storage",
        label: "@abhilov/cortex-storage",
        subtitle: "Default in-memory implementations behind @abhilov/cortex-core contracts",
        chips: ["InMemoryStore", "InMemoryTraceStore", "InMemoryVectorStore"],
      },
    ],
  },
  {
    step: "05",
    tier: "Contracts & SDK foundation",
    columns: 1,
    nodes: [
      {
        id: "core",
        label: "@abhilov/cortex-core",
        subtitle: "Minimal SDK & replaceable interfaces with zero external dependencies",
        tag: "ZERO RUNTIME DEPS",
        accent: true,
        chips: ["Cortex SDK", "MemoryStore", "Retriever", "TraceStore", "Conflict Detector", "Resilience"],
      },
    ],
  },
];

function TierConnector({ fromCount, toCount }: { fromCount: number; toCount: number }) {
  if (fromCount === 3 && toCount === 2) {
    return (
      <svg
        className="arch-arrows"
        viewBox="0 0 600 44"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M100 0V18H500V0"
          className="arch-line arch-line--dashed arch-flow-pulse"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M300 0V18" className="arch-line arch-line--dashed arch-flow-pulse" vectorEffect="non-scaling-stroke" />
        <path d="M150 18V40" className="arch-line arch-line--accent" vectorEffect="non-scaling-stroke" />
        <path d="M450 18V40" className="arch-line arch-line--accent" vectorEffect="non-scaling-stroke" />
        <path d="M145 34L150 41L155 34" className="arch-head" vectorEffect="non-scaling-stroke" />
        <path d="M445 34L450 41L455 34" className="arch-head" vectorEffect="non-scaling-stroke" />
        <rect x="296.5" y="14.5" width="7" height="7" transform="rotate(45 300 18)" className="arch-pin" />
      </svg>
    );
  }

  if (fromCount === 2 && toCount === 1) {
    return (
      <svg
        className="arch-arrows"
        viewBox="0 0 600 40"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path d="M150 0V18H450V0" className="arch-line arch-line--dashed arch-flow-pulse" vectorEffect="non-scaling-stroke" />
        <path d="M300 18V36" className="arch-line arch-line--accent" vectorEffect="non-scaling-stroke" />
        <path d="M295 30L300 37L305 30" className="arch-head" vectorEffect="non-scaling-stroke" />
        <rect x="296.5" y="14.5" width="7" height="7" transform="rotate(45 300 18)" className="arch-pin" />
      </svg>
    );
  }

  return (
    <svg
      className="arch-arrows arch-arrows--single"
      viewBox="0 0 120 34"
      fill="none"
      aria-hidden="true"
    >
      <path d="M60 0V30" className="arch-line arch-line--accent" vectorEffect="non-scaling-stroke" />
      <path d="M55 24L60 31L65 24" className="arch-head" vectorEffect="non-scaling-stroke" />
      <rect x="57" y="1" width="6" height="6" transform="rotate(45 60 4)" className="arch-pin" />
    </svg>
  );
}

export function PackageGraphDiagram() {
  return (
    <div className="arch-card" aria-label="Cortex acyclic package dependency diagram">
      <div className="arch-head-bar">
        <span className="arch-kicker">ARCHITECTURE · ACYCLIC DEPENDENCY GRAPH</span>
        <span className="arch-legend">
          <span className="arch-legend-dot" /> Strictly downward imports
        </span>
      </div>

      <div className="arch-body">
        {LAYERS.map((layer, idx) => {
          const next = LAYERS[idx + 1];
          const cols = layer.columns ?? 1;
          return (
            <motion.div
              key={layer.tier}
              className="arch-tier-block"
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="arch-tier-label">
                <span className="arch-tier-num">{layer.step}</span>
                <span>{layer.tier}</span>
              </div>
              <div
                className={`arch-node-row ${
                  cols === 3
                    ? "arch-node-row--3"
                    : cols === 2
                      ? "arch-node-row--2"
                      : ""
                }`}
              >
                {layer.nodes.map((node) => (
                  <motion.div
                    key={node.id}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.16 }}
                    className={`arch-node ${node.accent ? "arch-node--accent" : ""}`}
                  >
                    <span className="arch-corner arch-corner--tl" aria-hidden="true" />
                    <span className="arch-corner arch-corner--br" aria-hidden="true" />
                    <div className="arch-node-top">
                      <span className="arch-node-title">{node.label}</span>
                      {node.tag ? (
                        <span className="arch-node-tag">{node.tag}</span>
                      ) : null}
                    </div>
                    <p className="arch-node-sub">{node.subtitle}</p>
                    {node.chips && node.chips.length > 0 ? (
                      <div className="arch-chip-row">
                        {node.chips.map((chip) => (
                          <span key={chip} className="arch-chip">
                            {chip}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </motion.div>
                ))}
              </div>
              {next ? (
                <TierConnector
                  fromCount={layer.nodes.length}
                  toCount={next.nodes.length}
                />
              ) : null}
            </motion.div>
          );
        })}
      </div>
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
    <div className="arch-card arch-card--flow">
      <div className="flow-tabs" role="tablist" aria-label="Execution pipelines">
        <div className="flow-tab-group">
          {FLOWS.map((flow) => {
            const isActive = flow.id === active.id;
            return (
              <button
                key={flow.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`flow-tab ${isActive ? "flow-tab--active" : ""}`}
                onClick={() => setActiveId(flow.id)}
              >
                {isActive ? (
                  <motion.span
                    layoutId="flow-active-bg"
                    className="motion-pipeline-bg"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                  />
                ) : null}
                <span className="motion-tab-label">{flow.label}</span>
              </button>
            );
          })}
        </div>
        <span className="flow-trace-badge">EMITS: {active.traceKind}</span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={active.id}
          className="flow-steps-track"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {active.steps.map((step, index) => (
            <div key={step.title} className="flow-step-wrap">
              <motion.div
                className="flow-step-card"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
              >
                <div className="flow-step-head">
                  <span className="flow-step-num">0{index + 1}</span>
                  <span className="flow-step-pin" aria-hidden="true" />
                </div>
                <strong className="flow-step-title">{step.title}</strong>
                <span className="flow-step-detail">{step.detail}</span>
              </motion.div>
              {index < active.steps.length - 1 ? (
                <svg
                  className="flow-arrow"
                  viewBox="0 0 28 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 6H22"
                    className="arch-line arch-line--accent"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d="M18 2L23 6L18 10"
                    className="arch-head"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              ) : null}
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
