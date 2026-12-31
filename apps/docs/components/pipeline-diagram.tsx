"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

interface PipelineNode {
  id: string;
  label: string;
  pkg: string;
  question: string;
  summary: string;
  signals: string[];
}

const STAGES: PipelineNode[] = [
  {
    id: "formation",
    label: "Formation",
    pkg: "BasicMemoryFormer",
    question: "Why was this memory created or skipped?",
    summary:
      "Splits raw observations into typed candidates, filters greetings, questions, and short noise, scores importance and confidence, and emits FormationTrace.",
    signals: ["decision: store | skip", "importance", "confidence", "reason"],
  },
  {
    id: "storage",
    label: "Storage",
    pkg: "InMemoryStore",
    question: "Where is this memory scoped and persisted?",
    summary:
      "Persists memories with namespace, userId, agentId, and sessionId isolation, optional PII redaction, idempotency keys, TTL expiration, and vector embeddings.",
    signals: ["namespace", "provenance", "expiresAt", "embedding"],
  },
  {
    id: "lifecycle",
    label: "Lifecycle",
    pkg: "MemoryLifecycle",
    question: "Has this fact changed, merged, or conflicted?",
    summary:
      "Reinforces exact duplicates, links opposing claims as conflicts, consolidates related records safely, tracks validFrom/validUntil windows, and runs decay policies.",
    signals: ["status", "version", "conflictsWith", "history[]"],
  },
  {
    id: "retrieval",
    label: "Retrieval",
    pkg: "HybridRetriever",
    question: "Which candidates matched the query?",
    summary:
      "Combines semantic embeddings, lexical overlap, importance, recency, confidence, reinforcement, and retention strength with hard scope and temporal asOf filters.",
    signals: ["semanticScore", "lexicalScore", "asOf", "stageSummary"],
  },
  {
    id: "ranking",
    label: "Reranking",
    pkg: "HybridRetriever",
    question: "Why did one memory outrank another?",
    summary:
      "Applies explainable rerank adjustments for exact phrase matches, multi-term clusters, high confidence, unresolved conflicts (-0.12), and low retention strength.",
    signals: ["preRerankRank", "rerankAdjustment", "rerankReasons", "finalScore"],
  },
  {
    id: "context",
    label: "Context Engine",
    pkg: "ContextEngine",
    question: "What exactly reached the model?",
    summary:
      "Merges system instructions, agent state, memories, RAG chunks, and tool outputs. Deduplicates across sources, compresses fillers, and enforces token budgets.",
    signals: ["included | dropped", "tokensUsed", "tokensSaved", "sourceErrors"],
  },
  {
    id: "diagnosis",
    label: "Diagnosis",
    pkg: "diagnosePipelineFailure",
    question: "Which stage caused a bad response?",
    summary:
      "Walks every stage from formation to model output and pinpoints whether a missing fact dropped in extraction, scope, lifecycle, ranking, budget, or generation.",
    signals: ["failedStage", "checks[]", "evidence", "suggestions[]"],
  },
];

export function PipelineDiagram() {
  const [activeId, setActiveId] = useState(STAGES[0]!.id);
  const activeIndex = Math.max(
    0,
    STAGES.findIndex((stage) => stage.id === activeId),
  );
  const active = STAGES[activeIndex] ?? STAGES[0]!;

  return (
    <div className="pipeline-shell">
      <div className="pipeline-track" role="tablist" aria-label="Cortex memory pipeline stages">
        {STAGES.map((stage, index) => {
          const isActive = stage.id === active.id;
          return (
            <div key={stage.id} className="pipeline-node-wrap">
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`pipeline-node ${isActive ? "pipeline-node--active" : ""}`}
                onClick={() => setActiveId(stage.id)}
              >
                {isActive ? (
                  <motion.span
                    layoutId="pipeline-active-bg"
                    className="motion-pipeline-bg"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  />
                ) : null}
                <span className="motion-tab-label pipeline-node-inner">
                  <span className="pipeline-step">0{index + 1}</span>
                  <span className="pipeline-name">{stage.label}</span>
                </span>
              </button>
              {index < STAGES.length - 1 ? (
                <svg
                  className="pipeline-connector"
                  viewBox="0 0 24 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 6H18"
                    className="arch-line arch-line--dashed"
                    vectorEffect="non-scaling-stroke"
                  />
                  <rect
                    x="18.5"
                    y="3.5"
                    width="5"
                    height="5"
                    transform="rotate(45 21 6)"
                    className={isActive ? "arch-pin" : "arch-pin arch-pin--muted"}
                  />
                </svg>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="pipeline-detail blueprint-frame" role="tabpanel">
        <span className="arch-corner arch-corner--tl" aria-hidden="true" />
        <span className="arch-corner arch-corner--br" aria-hidden="true" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="pipeline-detail-inner"
          >
            <div className="pipeline-detail-top">
              <div>
                <div className="arch-tier-label" style={{ marginBottom: 6 }}>
                  <span className="arch-tier-num">0{activeIndex + 1}</span>
                  <span>{active.label}</span>
                </div>
                <h3 className="pipeline-detail-title">{active.question}</h3>
                <p className="pipeline-detail-copy">{active.summary}</p>
              </div>
              <span className="arch-node-tag">{active.pkg}</span>
            </div>
            <div className="pipeline-signals">
              {active.signals.map((signal) => (
                <span key={signal} className="arch-chip">
                  {signal}
                </span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
