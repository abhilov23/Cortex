"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

interface StackLayer {
  id: string;
  num: string;
  title: string;
  pkg: string;
  tagline: string;
  emits: string[];
  detail: string;
  snippet: string;
}

const LAYERS: StackLayer[] = [
  {
    id: "agents",
    num: "05",
    title: "Agents & Surfaces",
    pkg: "@cortex/mcp · @cortex/studio",
    tagline: "MCP stdio, OpenAPI 3.1, Studio UI & plugins",
    emits: ["model_call", "correlationId"],
    detail:
      "Antigravity, Claude, and ChatGPT share one local MCP server while Cortex Studio streams live .cortex-traces.json updates over SSE at 127.0.0.1:4400.",
    snippet: "pnpm --filter @cortex/studio studio -- --seed",
  },
  {
    id: "context",
    num: "04",
    title: "Context Engine",
    pkg: "ContextEngine · BasicContextBuilder",
    tagline: "Dedup, compress, prioritize & budget tokens",
    emits: ["context", "tokensSaved"],
    detail:
      "Combines system prompts, memories, RAG chunks, and tool outputs. Enforces hard token budgets and records why every dropped item did not fit.",
    snippet: "engine.assemble({ query, scope, tokenBudget: 240 })",
  },
  {
    id: "retrieval",
    num: "03",
    title: "Retrieval & Rerank",
    pkg: "HybridRetriever · LocalHashEmbedder",
    tagline: "Semantic + lexical + importance + recency",
    emits: ["retrieval", "preRerankRank"],
    detail:
      "Filters by hard scope and temporal asOf windows, blends seven signals, and applies explainable reranking including a -0.12 penalty on unresolved conflicts.",
    snippet: "cortex.recall({ query, scope, strategy: \"hybrid\" })",
  },
  {
    id: "lifecycle",
    num: "02",
    title: "Formation & Lifecycle",
    pkg: "BasicMemoryFormer · MemoryLifecycle",
    tagline: "Extract, reinforce, link conflicts & decay",
    emits: ["formation", "lifecycle", "decay"],
    detail:
      "Extracts durable facts, skips greetings/questions, reinforces exact duplicates, links opposing claims with mutual conflictsWith IDs, and keeps full versioned history.",
    snippet: "cortex.remember({ content, scope, correlationId })",
  },
  {
    id: "storage",
    num: "01",
    title: "Storage & TraceStore",
    pkg: "@cortex/storage · adapter-sqlite · adapter-postgres",
    tagline: "Zero-dep contracts for local or cloud stores",
    emits: ["storage", "TraceSink"],
    detail:
      "Swap InMemoryStore, JSON files, WAL SQLite, Postgres+pgvector, Supermemory, or Mem0 without changing application code. Stream events via JSONL or webhooks.",
    snippet: "new SqliteMemoryStore(\"./cortex.db\")",
  },
];

export function AgentLayerStack() {
  const [activeIdx, setActiveIdx] = useState(2);
  const active = LAYERS[activeIdx] ?? LAYERS[0]!;

  return (
    <div className="als-grid">
      <div className="als-stage" role="tablist" aria-label="Cortex agent layer stack">
        <div className="als-perspective">
          {LAYERS.map((layer, idx) => {
            const isActive = idx === activeIdx;
            // Index 0 is top of stack; push layers apart vertically when selected
            const spreadOffset = idx < activeIdx ? -18 : idx > activeIdx ? 18 : 0;
            const baseZ = (LAYERS.length - 1 - idx) * 34;
            const yShift = idx * 42 + spreadOffset;

            return (
              <motion.button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`als-slab ${isActive ? "als-slab--active" : ""}`}
                initial={false}
                animate={{
                  y: yShift,
                  z: isActive ? baseZ + 22 : baseZ,
                  opacity: isActive ? 1 : 0.78,
                  scale: isActive ? 1.03 : 0.985,
                }}
                whileHover={{ opacity: 1, x: 8 }}
                transition={{ type: "spring", stiffness: 320, damping: 30 }}
                onClick={() => setActiveIdx(idx)}
                style={{ zIndex: LAYERS.length - idx }}
              >
                <span className="als-slab-num">{layer.num}</span>
                <span className="als-slab-main">
                  <span className="als-slab-title">{layer.title}</span>
                  <span className="als-slab-sub">{layer.tagline}</span>
                </span>
                <span className="als-slab-pin" aria-hidden="true" />
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="als-inspector blueprint-frame" role="tabpanel">
        <span className="arch-corner arch-corner--tl" aria-hidden="true" />
        <span className="arch-corner arch-corner--br" aria-hidden="true" />

        <div className="als-selector-row">
          {LAYERS.map((layer, idx) => (
            <button
              key={layer.id}
              type="button"
              className={`als-chip-btn ${idx === activeIdx ? "als-chip-btn--active" : ""}`}
              onClick={() => setActiveIdx(idx)}
            >
              {layer.num}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            className="als-inspector-body"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="als-meta">
              <span className="arch-tier-num">LAYER {active.num}</span>
              <span className="als-pkg">{active.pkg}</span>
            </div>
            <h3 className="als-title">{active.title}</h3>
            <p className="als-desc">{active.detail}</p>
            <div className="als-emits">
              {active.emits.map((evt) => (
                <span key={evt} className="arch-chip">
                  {evt}
                </span>
              ))}
            </div>
            <div className="als-snippet">
              <code>{active.snippet}</code>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
