"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { HighlightedCode } from "./highlighted-code";

interface HeroTab {
  id: string;
  label: string;
  filename: string;
  code: string;
}

const HERO_TABS: HeroTab[] = [
  {
    id: "sdk",
    label: "runtime.ts",
    filename: "TypeScript SDK",
    code: `import { Cortex } from "@abhilov/cortex-core";
import { InMemoryStore } from "@abhilov/cortex-storage";
import {
  BasicMemoryFormer,
  HybridRetriever,
} from "@abhilov/cortex-memory";

const store = new InMemoryStore();
const cortex = new Cortex({
  store,
  former: new BasicMemoryFormer(),
  retriever: new HybridRetriever({ store }),
});

const saved = await cortex.remember({
  content: "I use TypeScript for backend APIs.",
  scope: { userId: "user_1" },
});

const recalled = await cortex.recall({
  query: "server programming language",
  scope: { userId: "user_1" },
  limit: 5,
});`,
  },
  {
    id: "trace",
    label: "trace.json",
    filename: "RetrievalTrace",
    code: `{
  "strategy": "hybrid",
  "stageSummary": {
    "total": 4,
    "temporallyValid": 3,
    "active": 2,
    "selected": 1
  },
  "candidates": [
    {
      "memoryId": "mem_1",
      "rank": 1,
      "preRerankRank": 2,
      "semanticScore": 0.71,
      "relevanceScore": 0.44,
      "importanceScore": 0.90,
      "rerankAdjustment": 0.08,
      "finalScore": 0.69,
      "selected": true,
      "reason": "Selected within limit."
    }
  ]
}`,
  },
  {
    id: "context",
    label: "context.ts",
    filename: "ContextEngine",
    code: `import { ContextEngine } from "@abhilov/cortex-memory";

const engine = new ContextEngine({ traceStore });
const result = await engine.assemble({
  query: "backend language",
  scope: { userId: "user_1" },
  tokenBudget: 120,
  deduplicate: true,
  compress: true,
  staticItems: [
    systemPromptItem,
    ...recalled.memories.map(toContextItem),
  ],
});

// Inspect exactly what reached the model
// and what was dropped with reasons:
result.trace.includedCount;
result.trace.droppedCount;
result.trace.tokensSaved;
result.trace.sourceErrors;
result.trace.items;`,
  },
];

export function HeroCodeCard() {
  const [activeId, setActiveId] = useState(HERO_TABS[0]!.id);
  const [copied, setCopied] = useState(false);

  const active = HERO_TABS.find((tab) => tab.id === activeId) ?? HERO_TABS[0]!;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <motion.div
      className="hero-aside blueprint-frame"
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <span className="arch-corner arch-corner--tl" aria-hidden="true" />
      <span className="arch-corner arch-corner--br" aria-hidden="true" />
      <div className="graphite-bar">
        <div className="hero-code-tabs" role="tablist" aria-label="Code preview">
          {HERO_TABS.map((tab) => {
            const isActive = tab.id === active.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`hero-code-tab ${isActive ? "hero-code-tab--active" : ""}`}
                onClick={() => setActiveId(tab.id)}
              >
                {isActive ? (
                  <motion.span
                    layoutId="hero-tab-bg"
                    className="motion-tab-bg"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                  />
                ) : null}
                <span className="motion-tab-label">{tab.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="code-copy-btn"
          onClick={() => void handleCopy()}
          aria-label={`Copy ${active.label}`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="hero-code-viewport">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <HighlightedCode code={active.code} />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="hero-code-foot">
        <span className="graphite-filename">
          <span className="arch-legend-dot" style={{ marginRight: 8 }} aria-hidden="true" />
          {active.filename}
        </span>
        <span className="arch-kicker">ZERO DEPS IN @CORTEX/CORE</span>
      </div>
    </motion.div>
  );
}
