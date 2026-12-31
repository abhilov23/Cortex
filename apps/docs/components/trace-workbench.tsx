"use client";

import { useEffect, useState } from "react";
import {
  Cortex,
  type FormationTrace,
  type RetrievalTrace,
} from "@cortex/core";
import { BasicMemoryFormer, BasicRetriever } from "@cortex/memory";
import { InMemoryStore } from "@cortex/storage";

interface Scenario {
  id: string;
  label: string;
  input: string;
  query: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "preference",
    label: "Preference",
    input:
      "Hi there! I primarily use TypeScript for backend development. What do you think?",
    query: "What language does the user use for backend development?",
  },
  {
    id: "workflow",
    label: "Workflow",
    input:
      "Always run tests before deploying to production. Yesterday the staging deploy failed because of a missing env var.",
    query: "What should happen before deploying?",
  },
  {
    id: "duplicate",
    label: "Duplicate",
    input:
      "I prefer pnpm for monorepos. I prefer pnpm for monorepos. Sounds good.",
    query: "Which package manager does the user prefer?",
  },
];

interface TraceSnapshot {
  formation: FormationTrace;
  retrieval: RetrievalTrace;
}

async function runScenario(input: string, query: string): Promise<TraceSnapshot> {
  let seq = 0;
  const store = new InMemoryStore();
  const former = new BasicMemoryFormer();
  const retriever = new BasicRetriever(store);
  const cortex = new Cortex({
    store,
    former,
    retriever,
    idGenerator: () => `mem_${++seq}`,
  });

  const scope = { userId: "user_1" };
  const remembered = await cortex.remember({
    content: input,
    scope,
    source: "docs-workbench",
  });

  const recalled = await cortex.recall({
    query,
    scope,
    limit: 2,
  });

  return {
    formation: remembered.trace,
    retrieval: recalled.trace,
  };
}

export function TraceWorkbench() {
  const [activeId, setActiveId] = useState(SCENARIOS[0]!.id);
  const [input, setInput] = useState(SCENARIOS[0]!.input);
  const [query, setQuery] = useState(SCENARIOS[0]!.query);
  const [snapshot, setSnapshot] = useState<TraceSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    void runScenario(input, query).then((result) => {
      if (!cancelled) {
        setSnapshot(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [input, query]);

  const selectScenario = (scenario: Scenario) => {
    setActiveId(scenario.id);
    setInput(scenario.input);
    setQuery(scenario.query);
  };

  return (
    <div>
      <div className="tray" role="group" aria-label="Sample scenarios">
        {SCENARIOS.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            className="tray-key"
            aria-pressed={activeId === scenario.id}
            onClick={() => selectScenario(scenario)}
          >
            {scenario.label}
          </button>
        ))}
      </div>

      <div className="workbench-grid">
        <div className="workbench-pane">
          <label className="workbench-label" htmlFor="docs-wb-input">
            Raw input passed to cortex.remember()
          </label>
          <textarea
            id="docs-wb-input"
            className="workbench-input"
            value={input}
            onChange={(event) => {
              setActiveId("custom");
              setInput(event.target.value);
            }}
          />

          <label className="workbench-label" htmlFor="docs-wb-query">
            Query passed to cortex.recall()
          </label>
          <input
            id="docs-wb-query"
            type="text"
            className="workbench-field"
            value={query}
            onChange={(event) => {
              setActiveId("custom");
              setQuery(event.target.value);
            }}
          />

          {snapshot ? (
            <p className="trace-meta">
              Formation: {snapshot.formation.acceptedCount} stored,{" "}
              {snapshot.formation.skippedCount} skipped (
              {snapshot.formation.durationMs.toFixed(2)} ms)
            </p>
          ) : null}
        </div>

        <div className="workbench-pane">
          <span className="workbench-label">
            FormationTrace decisions (live runtime output)
          </span>
          {snapshot ? (
            <div>
              {snapshot.formation.candidates.map((candidate, index) => (
                <div key={`${candidate.content}-${index}`} className="trace-row">
                  <div className="trace-row-top">
                    <span className="trace-statement">
                      {candidate.content || "(empty input)"}
                    </span>
                    <span
                      className={`trace-status ${
                        candidate.decision === "skip"
                          ? "trace-status--skip"
                          : ""
                      }`}
                    >
                      {candidate.decision === "store" ? "Stored" : "Skipped"}
                    </span>
                  </div>
                  <span className="trace-meta">
                    {candidate.type ? `${candidate.type} ` : ""}
                    {candidate.reason}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="trace-meta">Computing trace...</p>
          )}

          <span className="workbench-label">
            RetrievalTrace scores (top candidate)
          </span>
          {snapshot && snapshot.retrieval.candidates.length > 0 ? (
            <div>
              {snapshot.retrieval.candidates.slice(0, 2).map((candidate) => (
                <div key={candidate.memoryId} className="trace-row">
                  <div className="trace-row-top">
                    <span className="trace-statement">
                      {candidate.content ?? candidate.memoryId}
                    </span>
                    <span
                      className={`trace-status ${
                        candidate.selected ? "" : "trace-status--skip"
                      }`}
                    >
                      {candidate.selected ? "Selected" : "Rejected"}
                    </span>
                  </div>
                  <div className="trace-scores">
                    <div className="trace-score-cell">
                      <span className="trace-score-name">Relevance</span>
                      <span className="trace-score-val">
                        {candidate.relevanceScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="trace-score-cell">
                      <span className="trace-score-name">Importance</span>
                      <span className="trace-score-val">
                        {candidate.importanceScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="trace-score-cell">
                      <span className="trace-score-name">Recency</span>
                      <span className="trace-score-val">
                        {candidate.recencyScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="trace-score-cell">
                      <span className="trace-score-name">Final</span>
                      <span className="trace-score-val trace-score-val--accent">
                        {candidate.finalScore.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <span className="trace-meta">{candidate.reason}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="trace-meta">
              No stored candidates available for recall.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
