"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Cortex,
  type FormationTrace,
  type RetrievalTrace,
} from "@abhilov/cortex-core";
import { BasicMemoryFormer, BasicRetriever } from "@abhilov/cortex-memory";
import { InMemoryStore } from "@abhilov/cortex-storage";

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

interface ConnectorPath {
  id: string;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  key: string;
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

function buildElbowPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  laneOffset: number,
): string {
  const midX = Math.max(x1 + 12, Math.min(x2 - 12, (x1 + x2) / 2 + laneOffset));
  const dy = y2 - y1;
  const r = Math.min(8, Math.abs(dy) / 2, Math.abs(midX - x1), Math.abs(x2 - midX));

  if (r < 1) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  const sign = dy > 0 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `H ${midX - r}`,
    `Q ${midX} ${y1} ${midX} ${y1 + sign * r}`,
    `V ${y2 - sign * r}`,
    `Q ${midX} ${y2} ${midX + r} ${y2}`,
    `H ${x2}`,
  ].join(" ");
}

export function TraceWorkbench() {
  const [activeId, setActiveId] = useState(SCENARIOS[0]!.id);
  const [input, setInput] = useState(SCENARIOS[0]!.input);
  const [query, setQuery] = useState(SCENARIOS[0]!.query);
  const [snapshot, setSnapshot] = useState<TraceSnapshot | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [connectors, setConnectors] = useState<{
    width: number;
    height: number;
    paths: ConnectorPath[];
  }>({ width: 0, height: 0, paths: [] });

  const gridRef = useRef<HTMLDivElement>(null);
  const inputAnchorRef = useRef<HTMLSpanElement>(null);
  const queryAnchorRef = useRef<HTMLSpanElement>(null);
  const formationRowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const retrievalRowRefs = useRef<Array<HTMLDivElement | null>>([]);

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

  const measureConnectors = useCallback(() => {
    const grid = gridRef.current;
    if (!grid || !snapshot) return;

    const gridRect = grid.getBoundingClientRect();
    const width = Math.max(0, gridRect.width);
    const height = Math.max(0, gridRect.height);

    if (width < 720) {
      setConnectors({ width: 0, height: 0, paths: [] });
      return;
    }

    const nextPaths: ConnectorPath[] = [];

    const inputAnchor = inputAnchorRef.current;
    if (inputAnchor) {
      const aRect = inputAnchor.getBoundingClientRect();
      const x1 = aRect.right - gridRect.left;
      const y1 = aRect.top + aRect.height / 2 - gridRect.top;

      snapshot.formation.candidates.forEach((candidate, index) => {
        const row = formationRowRefs.current[index];
        if (!row) return;
        const rRect = row.getBoundingClientRect();
        const x2 = rRect.left - gridRect.left;
        const y2 = rRect.top + Math.min(24, rRect.height / 2) - gridRect.top;
        const laneOffset = (index - (snapshot.formation.candidates.length - 1) / 2) * 10;

        nextPaths.push({
          id: `f-${index}`,
          key: `formation-${index}`,
          d: buildElbowPath(x1, y1, x2, y2, laneOffset),
          x1,
          y1,
          x2,
          y2,
          active: candidate.decision === "store",
        });
      });
    }

    const queryAnchor = queryAnchorRef.current;
    if (queryAnchor) {
      const qRect = queryAnchor.getBoundingClientRect();
      const x1 = qRect.right - gridRect.left;
      const y1 = qRect.top + qRect.height / 2 - gridRect.top;

      snapshot.retrieval.candidates.slice(0, 2).forEach((candidate, index) => {
        const row = retrievalRowRefs.current[index];
        if (!row) return;
        const rRect = row.getBoundingClientRect();
        const x2 = rRect.left - gridRect.left;
        const y2 = rRect.top + Math.min(24, rRect.height / 2) - gridRect.top;
        const laneOffset = (index - 0.5) * 12;

        nextPaths.push({
          id: `r-${candidate.memoryId}`,
          key: `retrieval-${candidate.memoryId}`,
          d: buildElbowPath(x1, y1, x2, y2, laneOffset),
          x1,
          y1,
          x2,
          y2,
          active: candidate.selected,
        });
      });
    }

    setConnectors({ width, height, paths: nextPaths });
  }, [snapshot]);

  useLayoutEffect(() => {
    measureConnectors();
  }, [measureConnectors]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const observer = new ResizeObserver(() => {
      measureConnectors();
    });
    observer.observe(grid);
    window.addEventListener("resize", measureConnectors);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measureConnectors);
    };
  }, [measureConnectors]);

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

      <div className="workbench-grid workbench-grid--connected" ref={gridRef}>
        {connectors.paths.length > 0 ? (
          <svg
            className="workbench-connectors"
            width={connectors.width}
            height={connectors.height}
            viewBox={`0 0 ${connectors.width} ${connectors.height}`}
            fill="none"
            aria-hidden="true"
          >
            {connectors.paths.map((path) => {
              const isHighlighted =
                hoveredKey === path.key || (hoveredKey === null && path.active);
              return (
                <g key={path.id}>
                  <path
                    d={path.d}
                    className={`connector-line ${
                      isHighlighted ? "connector-line--active" : ""
                    }`}
                  />
                  <circle
                    cx={path.x1}
                    cy={path.y1}
                    r={isHighlighted ? 3.5 : 2.5}
                    className={`connector-node ${
                      isHighlighted ? "connector-node--active" : ""
                    }`}
                  />
                  <circle
                    cx={path.x2}
                    cy={path.y2}
                    r={isHighlighted ? 3.5 : 2.5}
                    className={`connector-node ${
                      isHighlighted ? "connector-node--active" : ""
                    }`}
                  />
                </g>
              );
            })}
          </svg>
        ) : null}

        <div className="workbench-pane">
          <div className="workbench-field-wrap">
            <label className="workbench-label" htmlFor="docs-wb-input">
              Raw input passed to cortex.remember()
            </label>
            <div className="workbench-anchor-box">
              <textarea
                id="docs-wb-input"
                className="workbench-input"
                value={input}
                onChange={(event) => {
                  setActiveId("custom");
                  setInput(event.target.value);
                }}
              />
              <span
                ref={inputAnchorRef}
                className="connector-port"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="workbench-field-wrap">
            <label className="workbench-label" htmlFor="docs-wb-query">
              Query passed to cortex.recall()
            </label>
            <div className="workbench-anchor-box">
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
              <span
                ref={queryAnchorRef}
                className="connector-port"
                aria-hidden="true"
              />
            </div>
          </div>

          {snapshot ? (
            <p className="trace-meta">
              Formation: {snapshot.formation.acceptedCount} stored,{" "}
              {snapshot.formation.skippedCount} skipped (
              {snapshot.formation.durationMs.toFixed(2)} ms)
            </p>
          ) : null}
        </div>

        <div className="workbench-gutter" aria-hidden="true" />

        <div className="workbench-pane">
          <span className="workbench-label">
            FormationTrace decisions (live runtime output)
          </span>
          {snapshot ? (
            <div>
              {snapshot.formation.candidates.map((candidate, index) => {
                const key = `formation-${index}`;
                return (
                  <div
                    key={`${candidate.content}-${index}`}
                    ref={(el) => {
                      formationRowRefs.current[index] = el;
                    }}
                    className={`trace-row trace-row--linked ${
                      hoveredKey === key ? "trace-row--hovered" : ""
                    }`}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  >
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
                );
              })}
            </div>
          ) : (
            <p className="trace-meta">Computing trace...</p>
          )}

          <span className="workbench-label">
            RetrievalTrace scores (top candidates)
          </span>
          {snapshot && snapshot.retrieval.candidates.length > 0 ? (
            <div>
              {snapshot.retrieval.candidates.slice(0, 2).map((candidate, index) => {
                const key = `retrieval-${candidate.memoryId}`;
                return (
                  <div
                    key={candidate.memoryId}
                    ref={(el) => {
                      retrievalRowRefs.current[index] = el;
                    }}
                    className={`trace-row trace-row--linked ${
                      hoveredKey === key ? "trace-row--hovered" : ""
                    }`}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  >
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
                );
              })}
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
