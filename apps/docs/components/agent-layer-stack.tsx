"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PlatePattern = "cells" | "ledger" | "bars" | "funnel" | "hub";
type StageTheme = "dark" | "light";

interface StackEntry {
  id: string;
  num: string;
  title: string;
  tag: string;
  pkg: string;
  pattern: PlatePattern;
  headline: string;
  body: string;
  metric: string;
  emits: string[];
  snippet: string;
}

const INTRO: Omit<StackEntry, "num" | "pattern"> = {
  id: "intro",
  tag: "ARCHITECTURE · 01–05",
  title: "Cortex layer stack",
  pkg: "Overview",
  headline: "After the prompt, *every* memory decision runs through *five* layers.",
  body: "Each stage emits structured traces instead of opaque logs. Hover a plate, click to pin a layer, or use arrow keys to step through the stack.",
  metric: "5 layers · 8 trace kinds",
  emits: ["formation", "retrieval", "context", "diagnosis"],
  snippet: "pnpm --filter @cortex/studio studio -- --seed",
};

// Ordered bottom (01: Storage) to top (05: Agents & Surfaces)
const LAYERS: StackEntry[] = [
  {
    id: "storage",
    num: "01",
    title: "Storage & TraceStore",
    tag: "PERSISTENCE",
    pkg: "@cortex/storage · sqlite · postgres",
    pattern: "cells",
    headline: "Zero-dep *contracts* for local or cloud stores.",
    body: "Swap InMemoryStore, JSON files, WAL SQLite, Postgres + pgvector, Supermemory, or Mem0 without changing a single call site. Stream events over JSONL or webhooks.",
    metric: "0 deps in @cortex/core",
    emits: ["storage", "TraceSink", "WAL"],
    snippet: 'new SqliteMemoryStore("./cortex.db")',
  },
  {
    id: "lifecycle",
    num: "02",
    title: "Formation & Lifecycle",
    tag: "LIFECYCLE",
    pkg: "BasicMemoryFormer · MemoryLifecycle",
    pattern: "ledger",
    headline: "Extract facts, link *conflicts*, preserve history.",
    body: "Skips greetings and questions, reinforces duplicates, links opposing claims with mutual conflictsWith IDs, and tracks validFrom to validUntil windows without overwrites.",
    metric: "versioned · non-destructive",
    emits: ["formation", "lifecycle", "decay"],
    snippet: "cortex.remember({ content, scope, correlationId })",
  },
  {
    id: "retrieval",
    num: "03",
    title: "Retrieval & Rerank",
    tag: "SCORING",
    pkg: "HybridRetriever · LocalHashEmbedder",
    pattern: "bars",
    headline: "Hybrid ranking with *explainable* penalties.",
    body: "Applies hard scope and temporal asOf filters, blends seven semantic, lexical, importance, and recency signals, and deducts 0.12 on unresolved conflicts.",
    metric: "-0.12 conflict penalty",
    emits: ["retrieval", "preRerankRank", "scores"],
    snippet: 'cortex.recall({ query, scope, strategy: "hybrid" })',
  },
  {
    id: "context",
    num: "04",
    title: "Context Engine",
    tag: "BUDGET",
    pkg: "ContextEngine · BasicContextBuilder",
    pattern: "funnel",
    headline: "Prove what *actually* reached the model.",
    body: "Merges system prompts, memories, RAG chunks, and tool outputs inside a hard token ceiling — recording every dropped item, reason, and tokensSaved.",
    metric: "hard token ceiling",
    emits: ["context", "tokensSaved", "dropped"],
    snippet: "engine.assemble({ query, scope, tokenBudget: 240 })",
  },
  {
    id: "agents",
    num: "05",
    title: "Agents & Surfaces",
    tag: "RUNTIME",
    pkg: "@cortex/mcp · @cortex/studio",
    pattern: "hub",
    headline: "One MCP server. *Live* Studio traces.",
    body: "Antigravity, Claude, and ChatGPT share seven MCP tools while Cortex Studio streams .cortex-traces.json updates live over SSE at 127.0.0.1:4400.",
    metric: "7 MCP tools · SSE live",
    emits: ["model_call", "correlationId", "SSE"],
    snippet: "npx cortex studio --sqlite ./cortex.db",
  },
];

// Display list in top-down reading order (05 at top -> 01 at bottom) matching the 3D stack
const LAYER_DISPLAY_ORDER = [4, 3, 2, 1, 0] as const;

const INTERVAL_MS = 4600;
const PLATE_W = 236;
const PLATE_D = 198;
const PLATE_TH = 12;
const PLATE_CHAMFER = 15;
const CAM = {
  baseRot: -0.66,
  baseTilt: 0.56,
  swayAmp: 0.045,
  swaySpeed: 0.42,
  parallaxRot: 0.14,
  parallaxTilt: 0.08,
  fov: 1080,
};

interface Pt2 {
  x: number;
  y: number;
}

interface Pt3 {
  x: number;
  y: number;
  z: number;
}

interface PortSpec {
  x: number;
  y: number;
  phase: number;
}

const PORTS: PortSpec[] = [
  { x: -0.58, y: -0.44, phase: 0.0 },
  { x: 0.56, y: -0.42, phase: 0.27 },
  { x: 0.6, y: 0.46, phase: 0.52 },
  { x: -0.54, y: 0.48, phase: 0.78 },
  { x: 0.0, y: 0.0, phase: 0.4 },
];

interface Packet {
  from: number;
  to: number;
  portIdx: number;
  t: number;
  speed: number;
  hue: "accent" | "pin";
}

function createInitialPackets(): Packet[] {
  const packets: Packet[] = [];
  for (let i = 0; i < 14; i++) {
    const up = i % 3 !== 0;
    const base = i % (LAYERS.length - 1);
    packets.push({
      from: up ? base : base + 1,
      to: up ? base + 1 : base,
      portIdx: i % PORTS.length,
      t: (i * 0.23) % 1,
      speed: 0.22 + (i % 5) * 0.045,
      hue: i % 4 === 0 ? "pin" : "accent",
    });
  }
  return packets;
}

interface ThemePalette {
  stageBg: string;
  glow: string;
  gridLine: string;
  gridDot: string;
  plateTopIdle: string;
  plateTopActive: string;
  plateTopHover: string;
  plateStrokeIdle: string;
  plateStrokeActive: string;
  sideLeftIdle: string;
  sideRightIdle: string;
  sideLeftActive: string;
  sideRightActive: string;
  sideStroke: string;
  patternLine: string;
  patternFill: string;
  patternActive: string;
  railIdle: string;
  railActive: string;
  portIdle: string;
  portActive: string;
  packetAccent: string;
  packetPin: string;
  shadow: string;
  labelIdle: string;
  labelActive: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accent: string;
  pin: string;
}

const STAGE_THEMES: Record<StageTheme, ThemePalette> = {
  dark: {
    stageBg: "#07122c",
    glow: "rgba(5, 98, 239, 0.34)",
    gridLine: "rgba(111, 168, 255, 0.14)",
    gridDot: "rgba(111, 168, 255, 0.3)",
    plateTopIdle: "rgba(16, 38, 88, 0.88)",
    plateTopHover: "rgba(24, 54, 118, 0.94)",
    plateTopActive: "rgba(18, 62, 164, 0.96)",
    plateStrokeIdle: "rgba(148, 184, 236, 0.34)",
    plateStrokeActive: "#8ab8ff",
    sideLeftIdle: "rgba(10, 24, 58, 0.94)",
    sideRightIdle: "rgba(6, 15, 38, 0.96)",
    sideLeftActive: "rgba(5, 98, 239, 0.86)",
    sideRightActive: "rgba(4, 62, 166, 0.94)",
    sideStroke: "rgba(148, 184, 236, 0.24)",
    patternLine: "rgba(148, 184, 236, 0.28)",
    patternFill: "rgba(111, 168, 255, 0.14)",
    patternActive: "rgba(226, 238, 255, 0.82)",
    railIdle: "rgba(111, 168, 255, 0.14)",
    railActive: "rgba(138, 184, 255, 0.45)",
    portIdle: "rgba(148, 184, 236, 0.42)",
    portActive: "#fbc499",
    packetAccent: "#6fa8ff",
    packetPin: "#fbc499",
    shadow: "rgba(2, 6, 18, 0.56)",
    labelIdle: "rgba(193, 208, 229, 0.62)",
    labelActive: "#f1f7ff",
    badgeBg: "rgba(7, 18, 46, 0.86)",
    badgeBorder: "rgba(111, 168, 255, 0.42)",
    badgeText: "#fbc499",
    accent: "#6fa8ff",
    pin: "#fbc499",
  },
  light: {
    stageBg: "#f2f6fd",
    glow: "rgba(5, 98, 239, 0.16)",
    gridLine: "rgba(5, 98, 239, 0.11)",
    gridDot: "rgba(5, 98, 239, 0.28)",
    plateTopIdle: "rgba(255, 255, 255, 0.92)",
    plateTopHover: "rgba(234, 242, 255, 0.96)",
    plateTopActive: "rgba(5, 98, 239, 0.94)",
    plateStrokeIdle: "rgba(15, 34, 78, 0.2)",
    plateStrokeActive: "#033f9e",
    sideLeftIdle: "rgba(213, 226, 246, 0.96)",
    sideRightIdle: "rgba(182, 202, 234, 0.96)",
    sideLeftActive: "rgba(4, 78, 194, 0.94)",
    sideRightActive: "rgba(3, 55, 140, 0.96)",
    sideStroke: "rgba(15, 34, 78, 0.14)",
    patternLine: "rgba(15, 34, 78, 0.18)",
    patternFill: "rgba(5, 98, 239, 0.11)",
    patternActive: "rgba(255, 255, 255, 0.88)",
    railIdle: "rgba(5, 98, 239, 0.16)",
    railActive: "rgba(5, 98, 239, 0.5)",
    portIdle: "rgba(15, 34, 78, 0.28)",
    portActive: "#f59e0b",
    packetAccent: "#0562ef",
    packetPin: "#ea580c",
    shadow: "rgba(11, 27, 65, 0.16)",
    labelIdle: "rgba(15, 34, 78, 0.58)",
    labelActive: "#0552c7",
    badgeBg: "rgba(255, 255, 255, 0.94)",
    badgeBorder: "rgba(5, 98, 239, 0.35)",
    badgeText: "#0552c7",
    accent: "#0562ef",
    pin: "#f59e0b",
  },
};

function makePlatePolygon(hw: number, hd: number, c: number): Array<{ x: number; y: number }> {
  return [
    { x: -hw + c, y: hd },
    { x: hw - c, y: hd },
    { x: hw, y: hd - c },
    { x: hw, y: -hd + c },
    { x: hw - c, y: -hd },
    { x: -hw + c, y: -hd },
    { x: -hw, y: -hd + c },
    { x: -hw, y: hd - c },
  ];
}

const PLATE_POLY = makePlatePolygon(PLATE_W / 2, PLATE_D / 2, PLATE_CHAMFER);

function pointInPolygon(px: number, py: number, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i]!;
    const pj = poly[j]!;
    const intersects =
      pi.y > py !== pj.y > py &&
      px < ((pj.x - pi.x) * (py - pi.y)) / (pj.y - pi.y + 1e-6) + pi.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function splitHeadlineWords(text: string): Array<{ word: string; em: boolean }> {
  const tokens: Array<{ word: string; em: boolean }> = [];
  const regex = /(\*[^*]+\*|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1]!;
    if (raw.startsWith("*") && raw.endsWith("*")) {
      const inner = raw.slice(1, -1).split(/\s+/);
      for (const w of inner) {
        if (w) tokens.push({ word: w, em: true });
      }
    } else {
      tokens.push({ word: raw, em: false });
    }
  }
  return tokens;
}

interface PlatePhysics {
  z: number;
  vz: number;
  focus: number;
  vf: number;
  hover: number;
  vh: number;
}

function computeTargetZs(activeIdx: number | null): number[] {
  const gaps: number[] = [];
  for (let i = 0; i < LAYERS.length - 1; i++) {
    if (activeIdx === null) {
      gaps.push(44);
    } else if (i === activeIdx || i + 1 === activeIdx) {
      gaps.push(64);
    } else {
      gaps.push(34);
    }
  }
  const zs: number[] = [0];
  for (let i = 0; i < gaps.length; i++) {
    zs.push(zs[i]! + gaps[i]!);
  }
  const mid = (zs[0]! + zs[zs.length - 1]!) / 2;
  return zs.map((z) => z - mid);
}

function drawPolygonPath(ctx: CanvasRenderingContext2D, pts: Pt2[]) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i]!.x, pts[i]!.y);
  }
  ctx.closePath();
}

export function AgentLayerStack() {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stageTheme, setStageTheme] = useState<StageTheme>("dark");
  const [tourProgress, setTourProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);

  // Live refs read inside the requestAnimationFrame loop without re-subscribing
  const activeRef = useRef<number | null>(null);
  const hoveredRef = useRef<number | null>(null);
  const themeRef = useRef<StageTheme>("dark");
  const reducedRef = useRef(false);
  const pointerRef = useRef({ nx: 0, ny: 0, px: -999, py: -999 });
  const camRef = useRef({ rot: CAM.baseRot, tilt: CAM.baseTilt });
  const hitPolysRef = useRef<Array<{ idx: number; poly: Pt2[] }>>([]);
  const packetsRef = useRef<Packet[]>(createInitialPackets());
  const platesRef = useRef<PlatePhysics[]>(
    computeTargetZs(null).map((z) => ({ z, vz: 0, focus: 0, vf: 0, hover: 0, vh: 0 })),
  );
  const visibleRef = useRef(true);
  const drawFrameRef = useRef<((dt: number, elapsed: number) => void) | null>(null);

  const visualActiveIdx = hoveredIdx ?? selectedIdx;
  const activeEntry: Omit<StackEntry, "num" | "pattern"> & { num?: string } =
    visualActiveIdx !== null ? LAYERS[visualActiveIdx]! : INTRO;

  useEffect(() => {
    activeRef.current = visualActiveIdx;
  }, [visualActiveIdx]);

  useEffect(() => {
    hoveredRef.current = hoveredIdx;
  }, [hoveredIdx]);

  useEffect(() => {
    themeRef.current = stageTheme;
  }, [stageTheme]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reducedRef.current = mq.matches;
      setReducedMotion(mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Auto-advancing tour with progress bar
  useEffect(() => {
    if (paused || pinned || hoveredIdx !== null || reducedMotion) {
      return;
    }
    const tickMs = 80;
    let elapsed = 0;
    const id = window.setInterval(() => {
      elapsed += tickMs;
      setTourProgress(Math.min(1, elapsed / INTERVAL_MS));
      if (elapsed >= INTERVAL_MS) {
        elapsed = 0;
        setTourProgress(0);
        setSelectedIdx((prev) => {
          if (prev === null) return 0;
          return (prev + 1) % LAYERS.length;
        });
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [paused, pinned, hoveredIdx, reducedMotion]);

  const selectLayer = useCallback((idx: number, shouldPin: boolean) => {
    setSelectedIdx(idx);
    setTourProgress(0);
    if (shouldPin) setPinned(true);
  }, []);

  const togglePlay = useCallback(() => {
    setPinned(false);
    setTourProgress(0);
    setPaused((p) => !p);
  }, []);

  const resumeIntro = useCallback(() => {
    setPinned(false);
    setSelectedIdx(null);
    setHoveredIdx(null);
    setPaused(false);
    setTourProgress(0);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        const current = selectedIdx ?? -1;
        const next = current < 0 ? 0 : (current + 1) % LAYERS.length;
        selectLayer(next, true);
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        const current = selectedIdx ?? 0;
        const next = (current - 1 + LAYERS.length) % LAYERS.length;
        selectLayer(next, true);
      } else if (e.key === "Escape") {
        resumeIntro();
      } else if (e.key === " ") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "BUTTON") {
          e.preventDefault();
          togglePlay();
        }
      }
    },
    [selectedIdx, selectLayer, resumeIntro, togglePlay],
  );

  // Main high-DPI HTML5 canvas renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      width = Math.max(280, Math.round(rect.width));
      height = Math.max(320, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const drawPattern = (
      pattern: PlatePattern,
      z: number,
      project: (pt: Pt3) => Pt2,
      palette: ThemePalette,
      focus: number,
      elapsed: number,
    ) => {
      const activeAlpha = 0.25 + focus * 0.75;
      const strokeColor = focus > 0.45 ? palette.patternActive : palette.patternLine;

      ctx.save();
      if (pattern === "cells") {
        const cols = 6;
        const rows = 4;
        const cw = (PLATE_W - 62) / cols;
        const cd = (PLATE_D - 54) / rows;
        const x0 = -(PLATE_W - 62) / 2;
        const y0 = -(PLATE_D - 54) / 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = x0 + c * cw + 3;
            const y = y0 + r * cd + 3;
            const w = cw - 6;
            const d = cd - 6;
            const quad = [
              project({ x, y, z }),
              project({ x: x + w, y, z }),
              project({ x: x + w, y: y + d, z }),
              project({ x, y: y + d, z }),
            ];
            drawPolygonPath(ctx, quad);
            const lit = (r * 7 + c * 3) % 5 === 0 || (r === 1 && c === 2);
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.1 + r * 1.1 + c * 0.7);
            if (lit) {
              ctx.fillStyle = focus > 0.35 ? palette.patternActive : palette.accent;
              ctx.globalAlpha = (0.18 + 0.28 * pulse) * activeAlpha + 0.14;
              ctx.fill();
            } else {
              ctx.fillStyle = palette.patternFill;
              ctx.globalAlpha = 0.75;
              ctx.fill();
            }
            ctx.globalAlpha = 0.75;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      } else if (pattern === "ledger") {
        const rows = 5;
        for (let r = 0; r < rows; r++) {
          const y = -62 + r * 31;
          const pA = project({ x: -86, y, z });
          const pB = project({ x: 86, y, z });
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = r === 2 ? 1.5 : 1;
          ctx.globalAlpha = r === 2 ? 0.9 : 0.55;
          ctx.stroke();

          const stops = r === 2 ? [-66, -20, 26, 62] : [-58 + (r % 2) * 18, 8, 52];
          for (let s = 0; s < stops.length; s++) {
            const np = project({ x: stops[s]!, y, z });
            const isConflict = r === 2 && s === 2;
            ctx.save();
            ctx.translate(np.x, np.y);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = isConflict
              ? palette.pin
              : s === stops.length - 1
                ? palette.accent
                : strokeColor;
            ctx.globalAlpha = isConflict ? 0.95 : 0.7;
            const sz = isConflict ? 5.2 : 3.6;
            ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
            ctx.restore();
          }
        }
      } else if (pattern === "bars") {
        const barVals = [0.84, 0.62, 0.76, 0.9, 0.48, 0.68, 0.34];
        const bx0 = -84;
        const step = 28;
        for (let i = 0; i < barVals.length; i++) {
          const wave = reducedRef.current ? 0 : Math.sin(elapsed * 2.2 + i * 0.85) * 0.06;
          const h = Math.max(0.18, Math.min(1, barVals[i]! + wave)) * 116;
          const x = bx0 + i * step;
          const yBot = 58;
          const yTop = yBot - h;
          const quad = [
            project({ x: x - 7, y: yBot, z }),
            project({ x: x + 7, y: yBot, z }),
            project({ x: x + 7, y: yTop, z }),
            project({ x: x - 7, y: yTop, z }),
          ];
          drawPolygonPath(ctx, quad);
          const isPenalty = i === barVals.length - 1;
          ctx.fillStyle = isPenalty
            ? palette.pin
            : focus > 0.35
              ? palette.patternActive
              : palette.accent;
          ctx.globalAlpha = isPenalty ? 0.78 : 0.25 + (i % 2 === 0 ? 0.35 : 0.2) * activeAlpha + 0.12;
          ctx.fill();
          ctx.strokeStyle = strokeColor;
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      } else if (pattern === "funnel") {
        const lanes = [
          { y0: -68, y1: -48, hw: 88, fill: false },
          { y0: -38, y1: -18, hw: 70, fill: true },
          { y0: -8, y1: 12, hw: 54, fill: true },
          { y0: 22, y1: 42, hw: 40, fill: true },
          { y0: 52, y1: 68, hw: 88, fill: false },
        ];
        for (let i = 0; i < lanes.length; i++) {
          const lane = lanes[i]!;
          const quad = [
            project({ x: -lane.hw, y: lane.y0, z }),
            project({ x: lane.hw, y: lane.y0, z }),
            project({ x: lane.hw, y: lane.y1, z }),
            project({ x: -lane.hw, y: lane.y1, z }),
          ];
          drawPolygonPath(ctx, quad);
          ctx.fillStyle = lane.fill
            ? focus > 0.35
              ? palette.patternActive
              : palette.accent
            : palette.patternFill;
          ctx.globalAlpha = lane.fill ? 0.3 + 0.35 * activeAlpha : 0.55;
          ctx.fill();
          ctx.strokeStyle = lane.fill ? strokeColor : palette.patternLine;
          ctx.lineWidth = 0.95;
          ctx.globalAlpha = lane.fill ? 0.9 : 0.45;
          ctx.stroke();
        }
      } else {
        // Hub: chamfered Cortex emblem in center + 4 orthogonal traces to edge ports
        const traces = [
          [
            { x: -26, y: 0 },
            { x: -64, y: 0 },
            { x: -64, y: -42 },
          ],
          [
            { x: 26, y: 0 },
            { x: 66, y: 0 },
            { x: 66, y: -40 },
          ],
          [
            { x: 0, y: 26 },
            { x: 0, y: 52 },
            { x: -60, y: 52 },
          ],
          [
            { x: 0, y: -26 },
            { x: 0, y: -50 },
            { x: 62, y: -50 },
          ],
        ];
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = 0.72;
        for (const trace of traces) {
          ctx.beginPath();
          const start = project({ x: trace[0]!.x, y: trace[0]!.y, z });
          ctx.moveTo(start.x, start.y);
          for (let k = 1; k < trace.length; k++) {
            const p = project({ x: trace[k]!.x, y: trace[k]!.y, z });
            ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }

        const emblem = makePlatePolygon(28, 28, 8).map((pt) =>
          project({ x: pt.x, y: pt.y, z }),
        );
        drawPolygonPath(ctx, emblem);
        ctx.fillStyle = focus > 0.35 ? palette.patternActive : palette.accent;
        ctx.globalAlpha = 0.28 + 0.35 * activeAlpha;
        ctx.fill();
        ctx.strokeStyle = focus > 0.35 ? palette.patternActive : palette.accent;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.95;
        ctx.stroke();

        // Crosshair "+" matching Cortex mark
        const pH1 = project({ x: -12, y: 0, z });
        const pH2 = project({ x: 12, y: 0, z });
        const pV1 = project({ x: 0, y: -12, z });
        const pV2 = project({ x: 0, y: 12, z });
        ctx.strokeStyle = focus > 0.35 ? palette.stageBg : palette.patternActive;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pH1.x, pH1.y);
        ctx.lineTo(pH2.x, pH2.y);
        ctx.moveTo(pV1.x, pV1.y);
        ctx.lineTo(pV2.x, pV2.y);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawFrame = (dt: number, elapsed: number) => {
      const palette = STAGE_THEMES[themeRef.current];
      const activeIdx = activeRef.current;
      const hovered = hoveredRef.current;
      const isReduced = reducedRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Background fill + subtle ambient glow
      ctx.fillStyle = palette.stageBg;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.51;
      const scale = Math.min(width / 470, height / 420);

      const grad = ctx.createRadialGradient(
        cx,
        cy - 18 * scale,
        12 * scale,
        cx,
        cy,
        Math.max(width, height) * 0.58,
      );
      grad.addColorStop(0, palette.glow);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Smooth camera sway + mouse parallax
      const sway = isReduced ? 0 : Math.sin(elapsed * CAM.swaySpeed) * CAM.swayAmp;
      const targetRot = CAM.baseRot + sway + pointerRef.current.nx * CAM.parallaxRot;
      const targetTilt = CAM.baseTilt + pointerRef.current.ny * CAM.parallaxTilt;
      const camLerp = isReduced ? 1 : Math.min(1, dt * 6);
      camRef.current.rot += (targetRot - camRef.current.rot) * camLerp;
      camRef.current.tilt += (targetTilt - camRef.current.tilt) * camLerp;

      const rot = camRef.current.rot;
      const tilt = camRef.current.tilt;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const project = (pt: Pt3): Pt2 => {
        const rx = pt.x * cosR - pt.y * sinR;
        const ry = pt.x * sinR + pt.y * cosR;
        const camZ = ry * cosT + pt.z * sinT;
        const p = CAM.fov / Math.max(420, CAM.fov - camZ);
        const syRaw = ry * sinT - pt.z * cosT;
        return {
          x: cx + rx * p * scale,
          y: cy + syRaw * p * scale,
        };
      };

      // Update damped spring physics for each plate
      const targetZs = computeTargetZs(activeIdx);
      const stiffness = 170;
      const damping = 18;
      const plates = platesRef.current;

      for (let i = 0; i < plates.length; i++) {
        const pl = plates[i]!;
        const tz = targetZs[i]! + (activeIdx === i ? 4 : 0);
        const tf = activeIdx === i ? 1 : 0;
        const th = hovered === i ? 1 : 0;

        if (isReduced) {
          pl.z = tz;
          pl.vz = 0;
          pl.focus = tf;
          pl.vf = 0;
          pl.hover = th;
          pl.vh = 0;
        } else {
          const az = (tz - pl.z) * stiffness - pl.vz * damping;
          pl.vz += az * dt;
          pl.z += pl.vz * dt;

          const af = (tf - pl.focus) * 190 - pl.vf * 20;
          pl.vf += af * dt;
          pl.focus += pl.vf * dt;

          const ah = (th - pl.hover) * 200 - pl.vh * 21;
          pl.vh += ah * dt;
          pl.hover += pl.vh * dt;
        }
      }

      // 1. Floor perspective grid
      const floorZ = plates[0]!.z - 48;
      const gridHalf = 220;
      const cellStep = 44;
      ctx.save();
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 1;
      for (let g = -gridHalf; g <= gridHalf; g += cellStep) {
        const a = project({ x: g, y: -gridHalf, z: floorZ });
        const b = project({ x: g, y: gridHalf, z: floorZ });
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const c = project({ x: -gridHalf, y: g, z: floorZ });
        const d = project({ x: gridHalf, y: g, z: floorZ });
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
      ctx.fillStyle = palette.gridDot;
      for (let gx = -gridHalf; gx <= gridHalf; gx += cellStep) {
        for (let gy = -gridHalf; gy <= gridHalf; gy += cellStep) {
          const p = project({ x: gx, y: gy, z: floorZ });
          ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
        }
      }

      // Ground drop shadow under stack
      const shadowPoly = PLATE_POLY.map((pt) =>
        project({ x: pt.x * 1.06, y: pt.y * 1.06, z: floorZ + 0.5 }),
      );
      drawPolygonPath(ctx, shadowPoly);
      ctx.fillStyle = palette.shadow;
      ctx.fill();
      ctx.restore();

      // Update travelling light packets
      const packets = packetsRef.current;
      if (!isReduced) {
        for (const pkt of packets) {
          const speedBoost =
            activeIdx !== null && (pkt.from === activeIdx || pkt.to === activeIdx)
              ? 1.55
              : 1;
          pkt.t += pkt.speed * speedBoost * dt;
          if (pkt.t >= 1) {
            pkt.t -= 1;
            const prevFrom = pkt.from;
            pkt.from = pkt.to;
            // Bounce toward adjacent plate randomly-deterministically
            if (pkt.from === 0) pkt.to = 1;
            else if (pkt.from === LAYERS.length - 1) pkt.to = LAYERS.length - 2;
            else pkt.to = prevFrom < pkt.from ? pkt.from + 1 : pkt.from - 1;
          }
        }
      }

      // Record projected top polygons for pointer hit-testing (top-to-bottom checked later)
      const hitPolys: Array<{ idx: number; poly: Pt2[] }> = [];

      // 2. Draw plates bottom-to-top + inter-plate guide rails & light pulses
      for (let i = 0; i < LAYERS.length; i++) {
        const layer = LAYERS[i]!;
        const pl = plates[i]!;
        const focus = Math.max(0, Math.min(1, pl.focus));
        const hover = Math.max(0, Math.min(1, pl.hover));
        const zTop = pl.z + PLATE_TH / 2;
        const zBot = pl.z - PLATE_TH / 2;

        // Inter-plate rails & packets going from i-1 up to i
        if (i > 0) {
          const prevZTop = plates[i - 1]!.z + PLATE_TH / 2;
          const railActive =
            activeIdx === i || activeIdx === i - 1;
          ctx.save();
          ctx.strokeStyle = railActive ? palette.railActive : palette.railIdle;
          ctx.lineWidth = railActive ? 1.2 : 0.9;
          ctx.setLineDash([3, 4]);
          for (const port of PORTS) {
            const px = port.x * (PLATE_W / 2);
            const py = port.y * (PLATE_D / 2);
            const p0 = project({ x: px, y: py, z: prevZTop });
            const p1 = project({ x: px, y: py, z: zBot });
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          ctx.setLineDash([]);

          for (const pkt of packets) {
            const segLo = Math.min(pkt.from, pkt.to);
            const segHi = Math.max(pkt.from, pkt.to);
            if (segLo !== i - 1 || segHi !== i) continue;
            const port = PORTS[pkt.portIdx]!;
            const px = port.x * (PLATE_W / 2);
            const py = port.y * (PLATE_D / 2);
            const goingUp = pkt.to > pkt.from;
            const ratio = goingUp ? pkt.t : 1 - pkt.t;
            const pz = prevZTop + (zBot - prevZTop) * ratio;
            const pzTail = prevZTop + (zBot - prevZTop) * Math.max(0, Math.min(1, ratio + (goingUp ? -0.22 : 0.22)));
            const head = project({ x: px, y: py, z: pz });
            const tail = project({ x: px, y: py, z: pzTail });
            const color = pkt.hue === "pin" ? palette.packetPin : palette.packetAccent;

            ctx.strokeStyle = color;
            ctx.lineWidth = railActive ? 2.4 : 1.7;
            ctx.globalAlpha = railActive ? 0.95 : 0.62;
            ctx.beginPath();
            ctx.moveTo(tail.x, tail.y);
            ctx.lineTo(head.x, head.y);
            ctx.stroke();

            ctx.fillStyle = color;
            ctx.globalAlpha = railActive ? 1 : 0.8;
            ctx.beginPath();
            ctx.arc(head.x, head.y, railActive ? 2.8 : 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const topPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zTop }));
        const botPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zBot }));

        // Draw camera-facing vertical side quads (bevels & edges)
        for (let e = 0; e < PLATE_POLY.length; e++) {
          const eNext = (e + 1) % PLATE_POLY.length;
          const a = PLATE_POLY[e]!;
          const b = PLATE_POLY[eNext]!;
          // Outward normal for CCW polygon in XY: (dy, -dx)
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const nx = dy;
          const ny = -dx;
          const rny = nx * sinR + ny * cosR;
          if (rny <= 0.001) continue;
          const rnx = nx * cosR - ny * sinR;
          const isLeft = rnx < 0;

          drawPolygonPath(ctx, [topPts[e]!, topPts[eNext]!, botPts[eNext]!, botPts[e]!]);
          ctx.fillStyle =
            focus > 0.45
              ? isLeft
                ? palette.sideLeftActive
                : palette.sideRightActive
              : isLeft
                ? palette.sideLeftIdle
                : palette.sideRightIdle;
          ctx.fill();
          ctx.strokeStyle = palette.sideStroke;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        // Top face
        drawPolygonPath(ctx, topPts);
        ctx.fillStyle =
          focus > 0.45
            ? palette.plateTopActive
            : hover > 0.35
              ? palette.plateTopHover
              : palette.plateTopIdle;
        ctx.fill();
        ctx.strokeStyle =
          focus > 0.35 || hover > 0.35 ? palette.plateStrokeActive : palette.plateStrokeIdle;
        ctx.lineWidth = focus > 0.35 ? 1.8 : 1.1;
        ctx.stroke();

        // Top surface procedural pattern
        drawPattern(layer.pattern, zTop + 0.3, project, palette, focus, elapsed);

        // Glowing surface ports
        for (const port of PORTS) {
          const pp = project({
            x: port.x * (PLATE_W / 2),
            y: port.y * (PLATE_D / 2),
            z: zTop + 0.4,
          });
          ctx.fillStyle = focus > 0.35 ? palette.portActive : palette.portIdle;
          const r = focus > 0.35 ? 2.5 : 1.7;
          ctx.beginPath();
          ctx.arc(pp.x, pp.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Plate number badge projecting slightly off the front-right edge
        const anchor = project({ x: PLATE_W / 2 + 12, y: 0, z: pl.z });
        const tickStart = project({ x: PLATE_W / 2 + 2, y: 0, z: pl.z });
        ctx.save();
        ctx.strokeStyle = focus > 0.35 ? palette.plateStrokeActive : palette.gridDot;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tickStart.x, tickStart.y);
        ctx.lineTo(anchor.x + 8, anchor.y);
        ctx.stroke();

        ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textBaseline = "middle";
        const bx = anchor.x + 12;
        const by = anchor.y;
        const labelText = `${layer.num}`;
        if (focus > 0.35) {
          const bw = 28 * scale;
          const bh = 18 * scale;
          ctx.fillStyle = palette.badgeBg;
          ctx.strokeStyle = palette.badgeBorder;
          ctx.lineWidth = 1;
          ctx.fillRect(bx - 3, by - bh / 2, bw, bh);
          ctx.strokeRect(bx - 3, by - bh / 2, bw, bh);
          ctx.fillStyle = palette.badgeText;
        } else {
          ctx.fillStyle = palette.labelIdle;
        }
        ctx.fillText(labelText, bx + 3, by + 0.5);
        ctx.restore();

        hitPolys.push({ idx: i, poly: topPts });
      }

      // Store reversed so top plates win pointer hit tests
      hitPolysRef.current = hitPolys.reverse();
    };

    drawFrameRef.current = drawFrame;
    resize();
    drawFrame(0.016, 0);

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(0.016, 0);
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    io.observe(stage);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const loop = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (visibleRef.current) {
        elapsed += dt;
        drawFrame(dt, elapsed);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      drawFrameRef.current = null;
    };
  }, []);

  // Trigger an instant redraw when state flips under reduced motion
  useEffect(() => {
    if (reducedMotion && drawFrameRef.current) {
      drawFrameRef.current(0.016, 0);
    }
  }, [visualActiveIdx, stageTheme, reducedMotion]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    pointerRef.current.px = px;
    pointerRef.current.py = py;
    pointerRef.current.nx = (px / rect.width - 0.5) * 2;
    pointerRef.current.ny = (py / rect.height - 0.5) * 2;

    let hit: number | null = null;
    for (const candidate of hitPolysRef.current) {
      if (pointInPolygon(px, py, candidate.poly)) {
        hit = candidate.idx;
        break;
      }
    }
    setHoveredIdx((prev) => (prev === hit ? prev : hit));
  }, []);

  const handlePointerLeave = useCallback(() => {
    pointerRef.current.nx = 0;
    pointerRef.current.ny = 0;
    setHoveredIdx(null);
  }, []);

  const handleCanvasClick = useCallback(() => {
    if (hoveredRef.current !== null) {
      selectLayer(hoveredRef.current, true);
    } else {
      resumeIntro();
    }
  }, [selectLayer, resumeIntro]);

  const headlineTokens = splitHeadlineWords(activeEntry.headline);

  return (
    <div
      ref={shellRef}
      className={`als-shell als-shell--${stageTheme}`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Interactive Cortex 3D agent layer stack"
    >
      <div className="als-panel">
        <div className="als-panel-top">
          <div className="als-meta-row">
            <span className="als-tag">{activeEntry.tag}</span>
            <span className="als-metric">{activeEntry.metric}</span>
          </div>

          <h3 key={activeEntry.id} className="als-headline">
            {headlineTokens.map((tok, i) => (
              <span
                key={`${activeEntry.id}-${i}`}
                className={`als-word ${tok.em ? "als-word--em" : ""}`}
                style={{ animationDelay: `${Math.min(i * 26, 260)}ms` }}
              >
                {tok.word}{" "}
              </span>
            ))}
          </h3>

          <p className="als-body">{activeEntry.body}</p>

          <div className="als-emits">
            <span className="als-pkg-pill">{activeEntry.pkg}</span>
            {activeEntry.emits.map((evt) => (
              <span key={evt} className="als-emit-chip">
                {evt}
              </span>
            ))}
          </div>

          <div className="als-snippet">
            <code>{activeEntry.snippet}</code>
          </div>
        </div>

        <div className="als-list-head">
          <span className="als-list-label">
            {pinned
              ? "PINNED · CLICK ACTIVE OR ESC"
              : paused
                ? "TOUR PAUSED"
                : "AUTO TOUR · 4.6S"}
          </span>
          <div className="als-controls">
            <button
              type="button"
              className="als-ctrl-btn"
              onClick={togglePlay}
              aria-label={paused || pinned ? "Resume auto tour" : "Pause auto tour"}
            >
              {paused || pinned ? "Play" : "Pause"}
            </button>
          </div>
        </div>

        <div className="als-list" role="tablist" aria-label="Cortex architecture layers">
          {LAYER_DISPLAY_ORDER.map((idx) => {
            const layer = LAYERS[idx]!;
            const isActive = visualActiveIdx === idx;
            const showProgress = !paused && !pinned && hoveredIdx === null && selectedIdx === idx;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`als-item ${isActive ? "als-item--active" : ""}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
                onClick={() => selectLayer(idx, true)}
              >
                <span className="als-item-num">{layer.num}</span>
                <span className="als-item-title">{layer.title}</span>
                <span className="als-item-tag">{layer.tag}</span>
                {showProgress && (
                  <span
                    className="als-item-progress"
                    style={{ transform: `scaleX(${tourProgress})` }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Compact progress bars under 900px */}
        <div className="als-bars" aria-hidden="true">
          {LAYERS.map((layer, idx) => {
            const isActive = visualActiveIdx === idx;
            return (
              <button
                key={layer.id}
                type="button"
                className={`als-bar-btn ${isActive ? "als-bar-btn--active" : ""}`}
                onClick={() => selectLayer(idx, true)}
              >
                <span className="als-bar-fill" style={{ width: isActive ? "100%" : "0%" }} />
              </button>
            );
          })}
        </div>
      </div>

      <div ref={stageRef} className="als-stage">
        <canvas
          ref={canvasRef}
          className="als-canvas"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={handleCanvasClick}
          aria-hidden="true"
        />
        <div className="als-grain" aria-hidden="true" />
        <div className="als-stage-chrome">
          <span className="als-stage-hint">
            {hoveredIdx !== null
              ? `Click to pin ${LAYERS[hoveredIdx]!.num}`
              : "Move cursor · click plate"}
          </span>
          <button
            type="button"
            className="als-theme-btn"
            onClick={() => setStageTheme((t) => (t === "dark" ? "light" : "dark"))}
            aria-label={`Switch 3D stage to ${stageTheme === "dark" ? "light" : "dark"} mode`}
          >
            {stageTheme === "dark" ? "Light stage" : "Dark stage"}
          </button>
        </div>
      </div>
    </div>
  );
}
