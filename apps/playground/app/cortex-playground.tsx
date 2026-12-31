"use client";

import { useMemo, useState } from "react";
import {
  Cortex,
  type FormationTrace,
  type Memory,
  type MemoryScope,
  type RetrievalTrace,
} from "@cortex/core";
import { BasicMemoryFormer, BasicRetriever } from "@cortex/memory";
import { InMemoryStore } from "@cortex/storage";
import styles from "./page.module.css";

const SAMPLE_INTERACTIONS = [
  "Hi there! I primarily use TypeScript for backend development. What do you think?",
  "I prefer pnpm for managing monorepos and always run tests before deploying.",
  "Yesterday the staging deploy failed because an environment variable was missing.",
  "My name is Maya and I work on the Cortex memory runtime.",
];

const SAMPLE_QUERIES = [
  "What language does the user use for backend development?",
  "What should happen before deploying?",
  "Why did the staging deploy fail?",
];

function formatScore(value: number): string {
  return value.toFixed(2);
}

function formatDuration(ms: number): string {
  return `${ms.toFixed(2)}ms`;
}

function ScoreRow({
  label,
  value,
  selected,
  isFinal = false,
}: {
  label: string;
  value: number;
  selected: boolean;
  isFinal?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <>
      <span className={`${styles.scoreLabel} ${isFinal ? styles.finalRow : ""}`}>
        {label}
      </span>
      <div className={`${styles.barTrack} ${isFinal ? styles.finalRow : ""}`}>
        <div
          className={`${styles.barFill} ${selected ? styles.barFillSelected : ""}`}
          style={{ width: `${Math.round(clamped * 100)}%` }}
        />
      </div>
      <span className={`${styles.scoreValue} ${isFinal ? styles.finalRow : ""}`}>
        {formatScore(value)}
      </span>
    </>
  );
}

export function CortexPlayground() {
  const [runtime] = useState(() => {
    const store = new InMemoryStore();
    const former = new BasicMemoryFormer();
    const retriever = new BasicRetriever(store);
    const cortex = new Cortex({ store, former, retriever });
    return { store, cortex };
  });

  const [userId, setUserId] = useState("user_1");
  const [agentId, setAgentId] = useState("");
  const [messageInput, setMessageInput] = useState(
    SAMPLE_INTERACTIONS[0] ?? "",
  );
  const [queryInput, setQueryInput] = useState(SAMPLE_QUERIES[0] ?? "");
  const [limit, setLimit] = useState(5);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [lastFormationTrace, setLastFormationTrace] =
    useState<FormationTrace | null>(null);
  const [lastRecallMemories, setLastRecallMemories] = useState<Memory[]>([]);
  const [lastRetrievalTrace, setLastRetrievalTrace] =
    useState<RetrievalTrace | null>(null);
  const [busy, setBusy] = useState(false);

  const scope = useMemo<MemoryScope>(() => {
    const trimmedUser = userId.trim();
    const trimmedAgent = agentId.trim();
    return {
      ...(trimmedUser ? { userId: trimmedUser } : {}),
      ...(trimmedAgent ? { agentId: trimmedAgent } : {}),
    };
  }, [userId, agentId]);

  const refreshMemories = async (activeScope: MemoryScope) => {
    const list = await runtime.store.list({
      userId: activeScope.userId,
      agentId: activeScope.agentId,
    });
    setMemories(
      [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    );
  };

  const handleRemember = async (overrideContent?: string) => {
    const content = overrideContent ?? messageInput;
    setBusy(true);
    try {
      const result = await runtime.cortex.remember({
        content,
        scope,
        source: "playground",
      });
      setLastFormationTrace(result.trace);
      await refreshMemories(scope);
    } finally {
      setBusy(false);
    }
  };

  const handleSeedSamples = async () => {
    setBusy(true);
    try {
      let latestTrace: FormationTrace | null = null;
      for (const content of SAMPLE_INTERACTIONS) {
        const result = await runtime.cortex.remember({
          content,
          scope,
          source: "playground-seed",
        });
        latestTrace = result.trace;
      }
      setLastFormationTrace(latestTrace);
      await refreshMemories(scope);
    } finally {
      setBusy(false);
    }
  };

  const handleRecall = async (overrideQuery?: string) => {
    const query = overrideQuery ?? queryInput;
    setBusy(true);
    try {
      const result = await runtime.cortex.recall({
        query,
        scope,
        limit: Number.isFinite(limit) ? Math.max(0, limit) : 5,
      });
      setLastRecallMemories(result.memories);
      setLastRetrievalTrace(result.trace);
    } finally {
      setBusy(false);
    }
  };

  const handleForget = async (memoryId: string) => {
    setBusy(true);
    try {
      await runtime.cortex.forget(memoryId);
      await refreshMemories(scope);
      if (lastRetrievalTrace) {
        const updated = await runtime.cortex.recall({
          query: lastRetrievalTrace.query,
          scope,
          limit: Number.isFinite(limit) ? Math.max(0, limit) : 5,
        });
        setLastRecallMemories(updated.memories);
        setLastRetrievalTrace(updated.trace);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleScopeChange = async (nextUser: string, nextAgent: string) => {
    setUserId(nextUser);
    setAgentId(nextAgent);
    const nextScope: MemoryScope = {
      ...(nextUser.trim() ? { userId: nextUser.trim() } : {}),
      ...(nextAgent.trim() ? { agentId: nextAgent.trim() } : {}),
    };
    await refreshMemories(nextScope);
  };

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div>
          <div className={styles.brandRow}>
            <h1 className={styles.title}>Cortex Inspector</h1>
            <span className={styles.versionPill}>v0.1 · InMemoryStore</span>
          </div>
          <p className={styles.subtitle}>
            Form memories, inspect stored state, run recall queries, and trace
            every store, skip, score, rank, and selection decision.
          </p>
        </div>

        <div className={styles.scopeBar}>
          <label className={styles.inlineField}>
            <span className={styles.label}>userId</span>
            <input
              className={`${styles.input} ${styles.inputSmall}`}
              value={userId}
              onChange={(e) => {
                void handleScopeChange(e.target.value, agentId);
              }}
              placeholder="user_1"
            />
          </label>
          <label className={styles.inlineField}>
            <span className={styles.label}>agentId (opt)</span>
            <input
              className={`${styles.input} ${styles.inputSmall}`}
              value={agentId}
              onChange={(e) => {
                void handleScopeChange(userId, e.target.value);
              }}
              placeholder="any"
            />
          </label>
        </div>
      </header>

      <main className={styles.grid}>
        {/* LEFT COLUMN: Formation + Stored Memories */}
        <div className={styles.column}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>1. Memory Formation</h2>
              <span className={styles.panelMeta}>cortex.remember()</span>
            </div>

            <textarea
              className={styles.textarea}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Enter an interaction or message to form memories from..."
            />

            <div className={styles.chipRow}>
              {SAMPLE_INTERACTIONS.map((sample, index) => (
                <button
                  key={sample}
                  type="button"
                  className={styles.chip}
                  onClick={() => setMessageInput(sample)}
                >
                  Sample {index + 1}
                </button>
              ))}
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.buttonPrimary}
                disabled={busy}
                onClick={() => void handleRemember()}
              >
                Form &amp; Remember
              </button>
              <button
                type="button"
                className={styles.buttonSecondary}
                disabled={busy}
                onClick={() => void handleSeedSamples()}
              >
                Seed 4 sample interactions
              </button>
            </div>

            {lastFormationTrace ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    candidates:{" "}
                    <strong>{lastFormationTrace.candidateCount}</strong>
                  </span>
                  <span>
                    stored: <strong>{lastFormationTrace.acceptedCount}</strong>
                  </span>
                  <span>
                    skipped: <strong>{lastFormationTrace.skippedCount}</strong>
                  </span>
                  <span>
                    duration:{" "}
                    <strong>
                      {formatDuration(lastFormationTrace.durationMs)}
                    </strong>
                  </span>
                </div>

                <div className={styles.cardList}>
                  {lastFormationTrace.candidates.map((candidate, idx) => (
                    <div
                      key={`${candidate.content}-${idx}`}
                      className={`${styles.card} ${
                        candidate.decision === "store"
                          ? styles.cardSelected
                          : ""
                      }`}
                    >
                      <div className={styles.cardTop}>
                        <p className={styles.cardContent}>
                          {candidate.content || "(empty input)"}
                        </p>
                        <div className={styles.badges}>
                          {candidate.type ? (
                            <span className={styles.badge}>
                              {candidate.type}
                            </span>
                          ) : null}
                          <span
                            className={`${styles.badge} ${
                              candidate.decision === "store"
                                ? styles.badgeSelected
                                : styles.badgeSkip
                            }`}
                          >
                            {candidate.decision}
                          </span>
                        </div>
                      </div>

                      {candidate.importance !== undefined ||
                      candidate.confidence !== undefined ? (
                        <div className={styles.metaRow}>
                          {candidate.importance !== undefined ? (
                            <span>
                              importance: {formatScore(candidate.importance)}
                            </span>
                          ) : null}
                          {candidate.confidence !== undefined ? (
                            <span>
                              confidence: {formatScore(candidate.confidence)}
                            </span>
                          ) : null}
                          {candidate.memoryId ? (
                            <span>id: {candidate.memoryId}</span>
                          ) : null}
                          {candidate.duplicateOfMemoryId ? (
                            <span>
                              duplicate of: {candidate.duplicateOfMemoryId}
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      <div className={styles.reasonBox}>
                        <span className={styles.reasonLabel}>Reason</span>
                        {candidate.reason}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.empty}>
                Submit a message to inspect the structured FormationTrace.
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>2. Stored Memories</h2>
              <span className={styles.panelMeta}>
                {memories.length} in scope
              </span>
            </div>

            {memories.length === 0 ? (
              <div className={styles.empty}>
                No memories stored for the active scope yet.
              </div>
            ) : (
              <div className={styles.cardList}>
                {memories.map((memory) => (
                  <div key={memory.id} className={styles.card}>
                    <div className={styles.cardTop}>
                      <p className={styles.cardContent}>{memory.content}</p>
                      <span className={styles.badge}>{memory.type}</span>
                    </div>
                    <div className={styles.metaRow}>
                      <span>importance: {formatScore(memory.importance)}</span>
                      <span>confidence: {formatScore(memory.confidence)}</span>
                      <span>by: {memory.provenance.createdBy}</span>
                    </div>
                    <div className={styles.memoryFooter}>
                      <code className={styles.panelMeta}>{memory.id}</code>
                      <button
                        type="button"
                        className={styles.buttonDanger}
                        disabled={busy}
                        onClick={() => void handleForget(memory.id)}
                      >
                        Forget
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Recall + Retrieval Trace Inspector */}
        <div className={styles.column}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>3. Recall &amp; Trace</h2>
              <span className={styles.panelMeta}>cortex.recall()</span>
            </div>

            <div className={styles.queryRow}>
              <input
                className={styles.input}
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    void handleRecall();
                  }
                }}
                placeholder="Ask a recall query..."
              />
              <label className={styles.inlineField}>
                <input
                  type="number"
                  min={0}
                  max={50}
                  aria-label="Retrieval limit"
                  title="Retrieval limit"
                  className={`${styles.input} ${styles.limitInput}`}
                  value={limit}
                  onChange={(e) =>
                    setLimit(Number.parseInt(e.target.value || "0", 10))
                  }
                />
              </label>
              <button
                type="button"
                className={styles.buttonPrimary}
                disabled={busy}
                onClick={() => void handleRecall()}
              >
                Recall
              </button>
            </div>

            <div className={styles.chipRow}>
              {SAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className={styles.chip}
                  onClick={() => {
                    setQueryInput(sample);
                    void handleRecall(sample);
                  }}
                >
                  {sample}
                </button>
              ))}
            </div>

            {lastRetrievalTrace ? (
              <>
                <div className={styles.summaryStrip}>
                  <span>
                    returned: <strong>{lastRecallMemories.length}</strong>
                  </span>
                  <span>
                    candidates:{" "}
                    <strong>{lastRetrievalTrace.candidateCount}</strong>
                  </span>
                  <span>
                    selected:{" "}
                    <strong>{lastRetrievalTrace.selectedCount}</strong>
                  </span>
                  <span>
                    duration:{" "}
                    <strong>
                      {formatDuration(lastRetrievalTrace.durationMs)}
                    </strong>
                  </span>
                </div>

                {lastRetrievalTrace.candidates.length === 0 ? (
                  <div className={styles.empty}>
                    No candidate memories found in this scope for{" "}
                    <code>&quot;{lastRetrievalTrace.query}&quot;</code>.
                  </div>
                ) : (
                  <div className={styles.cardList}>
                    {lastRetrievalTrace.candidates.map((candidate) => (
                      <div
                        key={candidate.memoryId}
                        className={`${styles.card} ${
                          candidate.selected ? styles.cardSelected : ""
                        }`}
                      >
                        <div className={styles.cardTop}>
                          <div>
                            <p className={styles.cardContent}>
                              &ldquo;
                              {candidate.content ?? candidate.memoryId}
                              &rdquo;
                            </p>
                            <div className={styles.metaRow}>
                              {candidate.rank !== undefined ? (
                                <span>rank #{candidate.rank}</span>
                              ) : null}
                              <span>id: {candidate.memoryId}</span>
                            </div>
                          </div>

                          <div className={styles.badges}>
                            {candidate.memoryType ? (
                              <span className={styles.badge}>
                                {candidate.memoryType}
                              </span>
                            ) : null}
                            <span
                              className={`${styles.badge} ${
                                candidate.selected
                                  ? styles.badgeSelected
                                  : styles.badgeReject
                              }`}
                            >
                              {candidate.selected ? "SELECTED" : "REJECTED"}
                            </span>
                          </div>
                        </div>

                        <div className={styles.scoreGrid}>
                          <ScoreRow
                            label="Relevance"
                            value={candidate.relevanceScore}
                            selected={candidate.selected}
                          />
                          <ScoreRow
                            label="Importance"
                            value={candidate.importanceScore}
                            selected={candidate.selected}
                          />
                          <ScoreRow
                            label="Recency"
                            value={candidate.recencyScore}
                            selected={candidate.selected}
                          />
                          <ScoreRow
                            label="Final Score"
                            value={candidate.finalScore}
                            selected={candidate.selected}
                            isFinal
                          />
                        </div>

                        <div className={styles.reasonBox}>
                          <span className={styles.reasonLabel}>Reason</span>
                          {candidate.reason ?? "No reason recorded."}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className={styles.empty}>
                Issue a recall query to inspect per-candidate relevance,
                importance, recency, final scores, and selection decisions.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
