"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";

interface SampleMem {
  id: string;
  label: string;
  semantic: number;
  lexical: number;
  importance: number;
  recency: number;
}

const SAMPLES: SampleMem[] = [
  {
    id: "ts",
    label: "Use TypeScript for backend APIs.",
    semantic: 0.78,
    lexical: 0.44,
    importance: 0.9,
    recency: 0.92,
  },
  {
    id: "pnpm",
    label: "Prefer pnpm for monorepos.",
    semantic: 0.56,
    lexical: 0.85,
    importance: 0.72,
    recency: 0.8,
  },
  {
    id: "deploy",
    label: "Always run tests before deploy.",
    semantic: 0.62,
    lexical: 0.32,
    importance: 0.96,
    recency: 0.54,
  },
];

const PRESETS = [
  { id: "hybrid", label: "Hybrid", sem: 0.45, lex: 0.25, imp: 0.2, rec: 0.1 },
  { id: "semantic", label: "Semantic", sem: 0.75, lex: 0.05, imp: 0.15, rec: 0.05 },
  { id: "lexical", label: "Lexical", sem: 0.1, lex: 0.7, imp: 0.12, rec: 0.08 },
  { id: "fresh", label: "Recency", sem: 0.2, lex: 0.15, imp: 0.15, rec: 0.5 },
];

export function ScoreMixChart() {
  const [presetId, setPresetId] = useState("hybrid");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const ranked = useMemo(() => {
    return SAMPLES.map((s) => {
      const semPart = s.semantic * preset.sem;
      const lexPart = s.lexical * preset.lex;
      const impPart = s.importance * preset.imp;
      const recPart = s.recency * preset.rec;
      const total = semPart + lexPart + impPart + recPart;
      return { ...s, semPart, lexPart, impPart, recPart, total };
    }).sort((a, b) => b.total - a.total);
  }, [preset]);

  const top = ranked[0]!;
  const gaugePct = Math.round(top.total * 100);
  const circ = 2 * Math.PI * 26;

  return (
    <div className="viz-card">
      <div className="viz-head">
        <div className="viz-presets" role="group" aria-label="Weight presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`viz-preset-btn ${p.id === presetId ? "viz-preset-btn--active" : ""}`}
              onClick={() => setPresetId(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="viz-gauge" title="Top candidate finalScore">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" className="viz-gauge-track" />
            <motion.circle
              cx="32"
              cy="32"
              r="26"
              className="viz-gauge-arc"
              strokeDasharray={circ}
              initial={false}
              animate={{ strokeDashoffset: circ * (1 - top.total) }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
            />
          </svg>
          <span className="viz-gauge-val">{gaugePct}%</span>
        </div>
      </div>

      <div className="viz-bars">
        {ranked.map((row, idx) => (
          <motion.div
            key={row.id}
            layout
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="viz-row"
          >
            <div className="viz-row-top">
              <span className="viz-rank">#{idx + 1}</span>
              <span className="viz-label">{row.label}</span>
              <span className="viz-score">{row.total.toFixed(2)}</span>
            </div>
            <div className="viz-stack-track">
              <motion.span
                className="viz-seg viz-seg--sem"
                initial={false}
                animate={{ width: `${row.semPart * 100}%` }}
                transition={{ duration: 0.25 }}
                title={`Semantic ${row.semPart.toFixed(2)}`}
              />
              <motion.span
                className="viz-seg viz-seg--lex"
                initial={false}
                animate={{ width: `${row.lexPart * 100}%` }}
                transition={{ duration: 0.25 }}
                title={`Lexical ${row.lexPart.toFixed(2)}`}
              />
              <motion.span
                className="viz-seg viz-seg--imp"
                initial={false}
                animate={{ width: `${row.impPart * 100}%` }}
                transition={{ duration: 0.25 }}
                title={`Importance ${row.impPart.toFixed(2)}`}
              />
              <motion.span
                className="viz-seg viz-seg--rec"
                initial={false}
                animate={{ width: `${row.recPart * 100}%` }}
                transition={{ duration: 0.25 }}
                title={`Recency ${row.recPart.toFixed(2)}`}
              />
            </div>
          </motion.div>
        ))}
      </div>

      <div className="viz-legend">
        <span><i className="viz-dot viz-seg--sem" />Semantic {Math.round(preset.sem * 100)}%</span>
        <span><i className="viz-dot viz-seg--lex" />Lexical {Math.round(preset.lex * 100)}%</span>
        <span><i className="viz-dot viz-seg--imp" />Importance {Math.round(preset.imp * 100)}%</span>
        <span><i className="viz-dot viz-seg--rec" />Recency {Math.round(preset.rec * 100)}%</span>
      </div>
    </div>
  );
}
