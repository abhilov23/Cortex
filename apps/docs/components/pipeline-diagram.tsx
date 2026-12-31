"use client";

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
  const active = STAGES.find((stage) => stage.id === activeId) ?? STAGES[0]!;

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
                <span className="pipeline-step">0{index + 1}</span>
                <span className="pipeline-name">{stage.label}</span>
              </button>
              {index < STAGES.length - 1 ? (
                <svg
                  className="pipeline-connector"
                  viewBox="0 0 28 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 6H24M20 2L25 6L20 10"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="pipeline-detail" role="tabpanel">
        <div className="pipeline-detail-top">
          <div>
            <h3 className="pipeline-detail-title">{active.question}</h3>
            <p className="pipeline-detail-copy">{active.summary}</p>
          </div>
          <code className="pipeline-detail-pkg">{active.pkg}</code>
        </div>
        <div className="pipeline-signals">
          {active.signals.map((signal) => (
            <code key={signal} className="pipeline-signal">
              {signal}
            </code>
          ))}
        </div>
      </div>
    </div>
  );
}
