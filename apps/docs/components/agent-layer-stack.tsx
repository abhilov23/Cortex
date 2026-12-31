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
const PLATE_SIZE = 224;
const PLATE_HW = PLATE_SIZE / 2;
const PLATE_HD = PLATE_SIZE / 2;
const PLATE_TH = 15;
const PLATE_CHAMFER = 22;

const CAM = {
  baseRot: -Math.PI / 4, // Exact symmetric -45° isometric diamond
  baseTilt: 0.44, // ~25° elevation: thick legible faces & clean vertical separation
  swayAmp: 0.032,
  swaySpeed: 0.38,
  parallaxRot: 0.11,
  parallaxTilt: 0.06,
  fov: 1250,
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
}

// 4 symmetric corner vias (never overlaps center artwork)
const PORTS: PortSpec[] = [
  { x: -0.7, y: -0.7 },
  { x: 0.7, y: -0.7 },
  { x: 0.7, y: 0.7 },
  { x: -0.7, y: 0.7 },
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
  for (let i = 0; i < 12; i++) {
    const up = i % 3 !== 0;
    const base = i % (LAYERS.length - 1);
    packets.push({
      from: up ? base : base + 1,
      to: up ? base + 1 : base,
      portIdx: i % PORTS.length,
      t: (i * 0.27) % 1,
      speed: 0.24 + (i % 4) * 0.045,
      hue: i % 4 === 0 ? "pin" : "accent",
    });
  }
  return packets;
}

interface ThemePalette {
  stageBg: string;
  stageBgEdge: string;
  glow: string;
  glowActive: string;
  gridRgb: string;
  gridDotRgb: string;
  topIdleA: string;
  topIdleB: string;
  topHoverA: string;
  topHoverB: string;
  topActiveA: string;
  topActiveB: string;
  innerFrameIdle: string;
  innerFrameActive: string;
  rimIdle: string;
  rimSpecular: string;
  rimActive: string;
  sideLeftIdle: string;
  sideFrontIdle: string;
  sideRightIdle: string;
  sideLeftActive: string;
  sideFrontActive: string;
  sideRightActive: string;
  sideEdgeLine: string;
  patternStrokeIdle: string;
  patternStrokeActive: string;
  patternFillIdle: string;
  patternFillActive: string;
  railIdle: string;
  railActive: string;
  portRingIdle: string;
  portRingActive: string;
  portCoreIdle: string;
  portCoreActive: string;
  packetAccent: string;
  packetPin: string;
  shadowColor: string;
  leaderIdle: string;
  leaderActive: string;
  labelIdle: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accent: string;
  pin: string;
  emblemCore: string;
  emblemBg: string;
}

const STAGE_THEMES: Record<StageTheme, ThemePalette> = {
  dark: {
    stageBg: "#08142e",
    stageBgEdge: "#040a19",
    glow: "rgba(37, 117, 252, 0.24)",
    glowActive: "rgba(56, 139, 255, 0.36)",
    gridRgb: "111, 168, 255",
    gridDotRgb: "138, 184, 255",
    topIdleA: "rgba(19, 44, 98, 0.86)",
    topIdleB: "rgba(11, 27, 65, 0.9)",
    topHoverA: "rgba(28, 64, 138, 0.92)",
    topHoverB: "rgba(15, 38, 88, 0.95)",
    topActiveA: "rgba(29, 98, 240, 0.97)",
    topActiveB: "rgba(12, 54, 148, 0.97)",
    innerFrameIdle: "rgba(148, 184, 236, 0.16)",
    innerFrameActive: "rgba(226, 238, 255, 0.34)",
    rimIdle: "rgba(138, 184, 255, 0.36)",
    rimSpecular: "rgba(226, 238, 255, 0.72)",
    rimActive: "#b8d6ff",
    sideLeftIdle: "#112858",
    sideFrontIdle: "#0a1a3d",
    sideRightIdle: "#07122b",
    sideLeftActive: "#1f70f2",
    sideFrontActive: "#0f4ec2",
    sideRightActive: "#093691",
    sideEdgeLine: "rgba(148, 184, 236, 0.24)",
    patternStrokeIdle: "rgba(148, 184, 236, 0.34)",
    patternStrokeActive: "rgba(241, 247, 255, 0.88)",
    patternFillIdle: "rgba(111, 168, 255, 0.14)",
    patternFillActive: "rgba(241, 247, 255, 0.26)",
    railIdle: "rgba(111, 168, 255, 0.2)",
    railActive: "rgba(148, 200, 255, 0.65)",
    portRingIdle: "rgba(148, 184, 236, 0.52)",
    portRingActive: "#fbc499",
    portCoreIdle: "rgba(111, 168, 255, 0.7)",
    portCoreActive: "#fff3e6",
    packetAccent: "#7ab5ff",
    packetPin: "#fbc499",
    shadowColor: "rgba(2, 6, 18, 0.22)",
    leaderIdle: "rgba(148, 184, 236, 0.28)",
    leaderActive: "#8ab8ff",
    labelIdle: "rgba(193, 208, 229, 0.64)",
    badgeBg: "rgba(7, 18, 46, 0.92)",
    badgeBorder: "rgba(138, 184, 255, 0.6)",
    badgeText: "#fbc499",
    accent: "#6fa8ff",
    pin: "#fbc499",
    emblemCore: "#ffffff",
    emblemBg: "rgba(5, 24, 72, 0.58)",
  },
  light: {
    stageBg: "#f5f8ff",
    stageBgEdge: "#e6eefb",
    glow: "rgba(5, 98, 239, 0.14)",
    glowActive: "rgba(5, 98, 239, 0.22)",
    gridRgb: "5, 98, 239",
    gridDotRgb: "5, 98, 239",
    topIdleA: "rgba(255, 255, 255, 0.96)",
    topIdleB: "rgba(235, 242, 252, 0.96)",
    topHoverA: "rgba(234, 242, 255, 0.98)",
    topHoverB: "rgba(216, 230, 253, 0.98)",
    topActiveA: "rgba(29, 108, 245, 0.98)",
    topActiveB: "rgba(5, 76, 198, 0.98)",
    innerFrameIdle: "rgba(15, 34, 78, 0.1)",
    innerFrameActive: "rgba(255, 255, 255, 0.35)",
    rimIdle: "rgba(15, 34, 78, 0.22)",
    rimSpecular: "rgba(255, 255, 255, 0.95)",
    rimActive: "#b8d6ff",
    sideLeftIdle: "#d7e4f8",
    sideFrontIdle: "#b9cde9",
    sideRightIdle: "#9fb8de",
    sideLeftActive: "#1a68e8",
    sideFrontActive: "#044ec2",
    sideRightActive: "#033b96",
    sideEdgeLine: "rgba(15, 34, 78, 0.14)",
    patternStrokeIdle: "rgba(15, 34, 78, 0.24)",
    patternStrokeActive: "rgba(255, 255, 255, 0.9)",
    patternFillIdle: "rgba(5, 98, 239, 0.1)",
    patternFillActive: "rgba(255, 255, 255, 0.26)",
    railIdle: "rgba(5, 98, 239, 0.2)",
    railActive: "rgba(5, 98, 239, 0.62)",
    portRingIdle: "rgba(15, 34, 78, 0.32)",
    portRingActive: "#fbbf24",
    portCoreIdle: "rgba(5, 98, 239, 0.55)",
    portCoreActive: "#ffffff",
    packetAccent: "#0562ef",
    packetPin: "#ea580c",
    shadowColor: "rgba(11, 27, 65, 0.08)",
    leaderIdle: "rgba(15, 34, 78, 0.22)",
    leaderActive: "#0562ef",
    labelIdle: "rgba(15, 34, 78, 0.58)",
    badgeBg: "#ffffff",
    badgeBorder: "rgba(5, 98, 239, 0.45)",
    badgeText: "#0552c7",
    accent: "#0562ef",
    pin: "#d97706",
    emblemCore: "#ffffff",
    emblemBg: "rgba(3, 52, 134, 0.45)",
  },
};

// Strictly CCW polygon in XY plane (+x right, +y front/toward camera)
function makePlatePolygon(hw: number, hd: number, c: number): Array<{ x: number; y: number }> {
  return [
    { x: -hw + c, y: hd }, // front-left
    { x: hw - c, y: hd }, // front-right
    { x: hw, y: hd - c }, // right-front
    { x: hw, y: -hd + c }, // right-back
    { x: hw - c, y: -hd }, // back-right
    { x: -hw + c, y: -hd }, // back-left
    { x: -hw, y: -hd + c }, // left-back
    { x: -hw, y: hd - c }, // left-front
  ];
}

const PLATE_POLY = makePlatePolygon(PLATE_HW, PLATE_HD, PLATE_CHAMFER);
const INNER_POLY = makePlatePolygon(PLATE_HW - 11, PLATE_HD - 11, PLATE_CHAMFER - 5);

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
      gaps.push(52);
    } else if (i === activeIdx || i + 1 === activeIdx) {
      gaps.push(78);
    } else {
      gaps.push(42);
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

  const activeRef = useRef<number | null>(null);
  const hoveredRef = useRef<number | null>(null);
  const themeRef = useRef<StageTheme>("dark");
  const reducedRef = useRef(false);
  const pointerRef = useRef({ nx: 0, ny: 0 });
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
      height = Math.max(340, Math.round(rect.height));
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
      const strokeCol = focus > 0.35 ? palette.patternStrokeActive : palette.patternStrokeIdle;
      const fillCol = focus > 0.35 ? palette.patternFillActive : palette.patternFillIdle;
      const emph = 0.48 + focus * 0.52;

      ctx.save();
      if (pattern === "cells") {
        const cols = 4;
        const rows = 4;
        const span = 128;
        const cell = span / cols;
        const x0 = -span / 2;
        const y0 = -span / 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = x0 + c * cell + 4;
            const y = y0 + r * cell + 4;
            const sz = cell - 8;
            drawPolygonPath(ctx, [
              project({ x, y, z }),
              project({ x: x + sz, y, z }),
              project({ x: x + sz, y: y + sz, z }),
              project({ x, y: y + sz, z }),
            ]);
            const lit = (r * 3 + c) % 4 === 0 || (r === 1 && c === 2);
            const pulse = reducedRef.current
              ? 0.5
              : 0.5 + 0.5 * Math.sin(elapsed * 2 + r * 0.9 + c * 0.7);
            ctx.fillStyle = lit
              ? focus > 0.4
                ? palette.pin
                : palette.accent
              : fillCol;
            ctx.globalAlpha = lit ? (0.32 + 0.35 * pulse) * emph : 0.7 * emph;
            ctx.fill();
            ctx.strokeStyle = strokeCol;
            ctx.globalAlpha = 0.75 * emph;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      } else if (pattern === "ledger") {
        for (let r = 0; r < 4; r++) {
          const y = -48 + r * 32;
          const a = project({ x: -66, y, z });
          const b = project({ x: 66, y, z });
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = strokeCol;
          ctx.globalAlpha = (r === 1 ? 0.92 : 0.58) * emph;
          ctx.lineWidth = r === 1 ? 1.5 : 1;
          ctx.stroke();

          const stops = r === 1 ? [-48, -14, 24, 52] : [-42 + (r % 2) * 14, 8, 44];
          for (let s = 0; s < stops.length; s++) {
            const np = project({ x: stops[s]!, y, z });
            const isConflict = r === 1 && s === 2;
            ctx.save();
            ctx.translate(np.x, np.y);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = isConflict
              ? palette.pin
              : s === stops.length - 1
                ? strokeCol
                : palette.accent;
            ctx.globalAlpha = isConflict ? 0.98 * emph : 0.85 * emph;
            const sz = isConflict ? 6.5 : 4.2;
            ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
            ctx.restore();
          }
        }
        // Dashed conflict link bracket between row 1 & row 2
        const c1 = project({ x: 24, y: -16, z });
        const c2 = project({ x: 8, y: 16, z });
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = palette.pin;
        ctx.globalAlpha = 0.82 * emph;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (pattern === "bars") {
        const vals = [0.84, 0.58, 0.72, 0.94, 0.46, 0.3];
        const x0 = -58;
        const step = 23;
        // Baseline ruler
        const bl0 = project({ x: -70, y: 52, z });
        const bl1 = project({ x: 70, y: 52, z });
        ctx.strokeStyle = strokeCol;
        ctx.globalAlpha = 0.55 * emph;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bl0.x, bl0.y);
        ctx.lineTo(bl1.x, bl1.y);
        ctx.stroke();

        for (let i = 0; i < vals.length; i++) {
          const wave = reducedRef.current ? 0 : Math.sin(elapsed * 2.1 + i * 0.9) * 0.05;
          const h = Math.max(0.18, Math.min(0.98, vals[i]! + wave)) * 102;
          const x = x0 + i * step;
          const yBot = 50;
          const yTop = yBot - h;
          drawPolygonPath(ctx, [
            project({ x: x - 6.5, y: yBot, z }),
            project({ x: x + 6.5, y: yBot, z }),
            project({ x: x + 6.5, y: yTop, z }),
            project({ x: x - 6.5, y: yTop, z }),
          ]);
          const isPenalty = i === vals.length - 1;
          ctx.fillStyle = isPenalty
            ? palette.pin
            : focus > 0.35
              ? palette.patternStrokeActive
              : palette.accent;
          ctx.globalAlpha = isPenalty ? 0.85 * emph : (0.34 + (i % 2 === 0 ? 0.28 : 0.14)) * emph;
          ctx.fill();
          ctx.strokeStyle = strokeCol;
          ctx.globalAlpha = 0.85 * emph;
          ctx.lineWidth = 0.95;
          ctx.stroke();
        }
      } else if (pattern === "funnel") {
        // Concentric narrowing token budget lanes
        const bands = [
          { hw: 70, y0: -56, y1: -36, active: false },
          { hw: 56, y0: -26, y1: -6, active: true },
          { hw: 44, y0: 4, y1: 24, active: true },
          { hw: 32, y0: 34, y1: 52, active: true },
        ];
        for (const band of bands) {
          drawPolygonPath(ctx, [
            project({ x: -band.hw, y: band.y0, z }),
            project({ x: band.hw, y: band.y0, z }),
            project({ x: band.hw, y: band.y1, z }),
            project({ x: -band.hw, y: band.y1, z }),
          ]);
          ctx.fillStyle = band.active ? fillCol : "transparent";
          ctx.globalAlpha = band.active ? 0.95 * emph : 0.55 * emph;
          if (band.active) ctx.fill();
          if (!band.active) ctx.setLineDash([4, 4]);
          ctx.strokeStyle = band.active ? strokeCol : palette.patternStrokeIdle;
          ctx.lineWidth = band.active ? 1.25 : 1;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        // Hub: 4 clean radial diagonal bus lines straight from central Cortex mark corners to the 4 corner vias
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.78 * emph;
        for (const port of PORTS) {
          const sx = Math.sign(port.x) * 28;
          const sy = Math.sign(port.y) * 28;
          const ex = port.x * PLATE_HW;
          const ey = port.y * PLATE_HD;
          const p0 = project({ x: sx, y: sy, z });
          const p1 = project({ x: ex, y: ey, z });
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }

        // Chamfered Cortex mark right at center (with clean upright "+" projected in plate plane!)
        const emblemOuter = makePlatePolygon(32, 32, 10).map((pt) =>
          project({ x: pt.x, y: pt.y, z }),
        );
        drawPolygonPath(ctx, emblemOuter);
        ctx.fillStyle = palette.emblemBg;
        ctx.globalAlpha = 0.92 * emph;
        ctx.fill();
        ctx.strokeStyle = focus > 0.35 ? palette.emblemCore : palette.accent;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.98 * emph;
        ctx.stroke();

        // Pure crisp "+" aligned with plate X/Y axes (no dot covering it!)
        ctx.strokeStyle = palette.emblemCore;
        ctx.lineWidth = 3.2;
        ctx.lineCap = "square";
        ctx.globalAlpha = 0.96 * emph;
        const h1 = project({ x: -13, y: 0, z });
        const h2 = project({ x: 13, y: 0, z });
        const v1 = project({ x: 0, y: -13, z });
        const v2 = project({ x: 0, y: 13, z });
        ctx.beginPath();
        ctx.moveTo(h1.x, h1.y);
        ctx.lineTo(h2.x, h2.y);
        ctx.moveTo(v1.x, v1.y);
        ctx.lineTo(v2.x, v2.y);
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

      // Subtle atmospheric backdrop gradient
      const bgGrad = ctx.createRadialGradient(
        width * 0.45,
        height * 0.48,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72,
      );
      bgGrad.addColorStop(0, palette.stageBg);
      bgGrad.addColorStop(1, palette.stageBgEdge);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Shift stack slightly left & up so floor grid + right label column breathe effortlessly
      const scale = Math.min(width / 525, height / 480);
      const cx = width * 0.46;
      const cy = height * 0.48;

      // Ambient radial glow under stack
      const glowGrad = ctx.createRadialGradient(
        cx,
        cy - 10 * scale,
        18 * scale,
        cx,
        cy,
        240 * scale,
      );
      glowGrad.addColorStop(0, activeIdx !== null ? palette.glowActive : palette.glow);
      glowGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      // Smooth camera sway + pointer parallax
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
        const p = CAM.fov / Math.max(520, CAM.fov - camZ);
        const syRaw = ry * sinT - pt.z * cosT;
        return {
          x: cx + rx * p * scale,
          y: cy + syRaw * p * scale,
        };
      };

      // Update damped spring physics per plate
      const targetZs = computeTargetZs(activeIdx);
      const plates = platesRef.current;

      for (let i = 0; i < plates.length; i++) {
        const pl = plates[i]!;
        const tz = targetZs[i]! + (activeIdx === i ? 5 : 0);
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
          pl.vz += ((tz - pl.z) * 165 - pl.vz * 18) * dt;
          pl.z += pl.vz * dt;
          pl.vf += ((tf - pl.focus) * 185 - pl.vf * 20) * dt;
          pl.focus += pl.vf * dt;
          pl.vh += ((th - pl.hover) * 195 - pl.vh * 21) * dt;
          pl.hover += pl.vh * dt;
        }
      }

      // 1. Perspective floor grid with radial fade (never clips abruptly at canvas edge)
      const floorZ = plates[0]!.z - 46;
      const gridHalf = 240;
      const step = 40;
      const segs = 12;

      ctx.save();
      ctx.lineWidth = 1;
      for (let g = -gridHalf; g <= gridHalf; g += step) {
        for (let s = 0; s < segs; s++) {
          const t0 = -gridHalf + (2 * gridHalf * s) / segs;
          const t1 = -gridHalf + (2 * gridHalf * (s + 1)) / segs;
          const tm = (t0 + t1) / 2;

          // X-parallel line
          const dA = Math.hypot(g, tm) / gridHalf;
          const alphaA = Math.max(0, 1 - dA * dA) * 0.24;
          if (alphaA > 0.01) {
            const p0 = project({ x: g, y: t0, z: floorZ });
            const p1 = project({ x: g, y: t1, z: floorZ });
            ctx.strokeStyle = `rgba(${palette.gridRgb}, ${alphaA.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }

          // Y-parallel line
          const dB = Math.hypot(tm, g) / gridHalf;
          const alphaB = Math.max(0, 1 - dB * dB) * 0.24;
          if (alphaB > 0.01) {
            const p0 = project({ x: t0, y: g, z: floorZ });
            const p1 = project({ x: t1, y: g, z: floorZ });
            ctx.strokeStyle = `rgba(${palette.gridRgb}, ${alphaB.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
      }
      for (let gx = -gridHalf; gx <= gridHalf; gx += step) {
        for (let gy = -gridHalf; gy <= gridHalf; gy += step) {
          const d = Math.hypot(gx, gy) / gridHalf;
          const alpha = Math.max(0, 1 - d * d) * 0.36;
          if (alpha <= 0.02) continue;
          const p = project({ x: gx, y: gy, z: floorZ });
          ctx.fillStyle = `rgba(${palette.gridDotRgb}, ${alpha.toFixed(3)})`;
          ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
        }
      }

      // Soft multi-pass floor drop shadow
      for (const s of [1.14, 1.04, 0.94]) {
        const sp = PLATE_POLY.map((pt) =>
          project({ x: pt.x * s, y: pt.y * s, z: floorZ + 0.5 }),
        );
        drawPolygonPath(ctx, sp);
        ctx.fillStyle = palette.shadowColor;
        ctx.fill();
      }
      ctx.restore();

      // Advance travelling light packets
      const packets = packetsRef.current;
      if (!isReduced) {
        for (const pkt of packets) {
          const boost =
            activeIdx !== null && (pkt.from === activeIdx || pkt.to === activeIdx)
              ? 1.65
              : 1;
          pkt.t += pkt.speed * boost * dt;
          if (pkt.t >= 1) {
            pkt.t -= 1;
            const prevFrom = pkt.from;
            pkt.from = pkt.to;
            if (pkt.from === 0) pkt.to = 1;
            else if (pkt.from === LAYERS.length - 1) pkt.to = LAYERS.length - 2;
            else pkt.to = prevFrom < pkt.from ? pkt.from + 1 : pkt.from - 1;
          }
        }
      }

      // Precompute right corners to place aligned vertical badge column cleanly
      const plateMeta: Array<{
        idx: number;
        topPts: Pt2[];
        rightPt: Pt2;
        focus: number;
      }> = [];
      let maxRightX = 0;

      // 2. Render plates bottom-to-top + inter-plate corner rails
      for (let i = 0; i < LAYERS.length; i++) {
        const layer = LAYERS[i]!;
        const pl = plates[i]!;
        const focus = Math.max(0, Math.min(1, pl.focus));
        const hover = Math.max(0, Math.min(1, pl.hover));
        const zTop = pl.z + PLATE_TH / 2;
        const zBot = pl.z - PLATE_TH / 2;

        // Inter-plate corner vertical rails & glowing light pulses
        if (i > 0) {
          const prevZTop = plates[i - 1]!.z + PLATE_TH / 2;
          const railActive = activeIdx === i || activeIdx === i - 1;
          ctx.save();
          ctx.strokeStyle = railActive ? palette.railActive : palette.railIdle;
          ctx.lineWidth = railActive ? 1.2 : 0.9;
          ctx.setLineDash([3, 4]);
          for (const port of PORTS) {
            const px = port.x * PLATE_HW;
            const py = port.y * PLATE_HD;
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
            const px = port.x * PLATE_HW;
            const py = port.y * PLATE_HD;
            const goingUp = pkt.to > pkt.from;
            const ratio = goingUp ? pkt.t : 1 - pkt.t;
            const pz = prevZTop + (zBot - prevZTop) * ratio;
            const pzTail =
              prevZTop +
              (zBot - prevZTop) *
                Math.max(0, Math.min(1, ratio + (goingUp ? -0.26 : 0.26)));
            const head = project({ x: px, y: py, z: pz });
            const tail = project({ x: px, y: py, z: pzTail });
            const color = pkt.hue === "pin" ? palette.packetPin : palette.packetAccent;

            ctx.strokeStyle = color;
            ctx.lineWidth = railActive ? 2.6 : 1.7;
            ctx.lineCap = "round";
            ctx.globalAlpha = railActive ? 0.96 : 0.6;
            ctx.beginPath();
            ctx.moveTo(tail.x, tail.y);
            ctx.lineTo(head.x, head.y);
            ctx.stroke();

            ctx.fillStyle = color;
            ctx.globalAlpha = railActive ? 1 : 0.78;
            ctx.beginPath();
            ctx.arc(head.x, head.y, railActive ? 2.6 : 1.9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const topPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zTop }));
        const botPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zBot }));

        // Bottom cap subtle base outline for ultra-solid slab feel
        drawPolygonPath(ctx, botPts);
        ctx.fillStyle = focus > 0.4 ? palette.sideRightActive : palette.sideRightIdle;
        ctx.fill();

        // Camera-facing vertical side quads — TRUE outward normal for CCW XY polygon is (-dy, +dx)!
        for (let e = 0; e < PLATE_POLY.length; e++) {
          const eNext = (e + 1) % PLATE_POLY.length;
          const a = PLATE_POLY[e]!;
          const b = PLATE_POLY[eNext]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const nx = -dy;
          const ny = dx;
          const rny = nx * sinR + ny * cosR;
          if (rny <= 0.001) continue;
          const rnx = nx * cosR - ny * sinR;

          drawPolygonPath(ctx, [topPts[e]!, topPts[eNext]!, botPts[eNext]!, botPts[e]!]);
          let sideFill: string;
          if (focus > 0.4) {
            sideFill =
              rnx < -0.25
                ? palette.sideLeftActive
                : rnx > 0.25
                  ? palette.sideRightActive
                  : palette.sideFrontActive;
          } else {
            sideFill =
              rnx < -0.25
                ? palette.sideLeftIdle
                : rnx > 0.25
                  ? palette.sideRightIdle
                  : palette.sideFrontIdle;
          }
          ctx.fillStyle = sideFill;
          ctx.fill();
          ctx.strokeStyle = palette.sideEdgeLine;
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }

        // Top face with directional sheen gradient
        const backCorner = project({ x: -PLATE_HW, y: -PLATE_HD, z: zTop });
        const frontCorner = project({ x: PLATE_HW, y: PLATE_HD, z: zTop });
        const topGrad = ctx.createLinearGradient(
          backCorner.x,
          backCorner.y,
          frontCorner.x,
          frontCorner.y,
        );
        if (focus > 0.4) {
          topGrad.addColorStop(0, palette.topActiveA);
          topGrad.addColorStop(1, palette.topActiveB);
        } else if (hover > 0.35) {
          topGrad.addColorStop(0, palette.topHoverA);
          topGrad.addColorStop(1, palette.topHoverB);
        } else {
          topGrad.addColorStop(0, palette.topIdleA);
          topGrad.addColorStop(1, palette.topIdleB);
        }

        drawPolygonPath(ctx, topPts);
        ctx.fillStyle = topGrad;
        ctx.fill();
        ctx.strokeStyle = focus > 0.35 ? palette.rimActive : palette.rimIdle;
        ctx.lineWidth = focus > 0.35 ? 1.8 : 1.1;
        ctx.stroke();

        // Crisp front chamfer specular highlight along the lower leading rim
        for (let e = 0; e < PLATE_POLY.length; e++) {
          const eNext = (e + 1) % PLATE_POLY.length;
          const a = PLATE_POLY[e]!;
          const b = PLATE_POLY[eNext]!;
          const nx = -(b.y - a.y);
          const ny = b.x - a.x;
          const rny = nx * sinR + ny * cosR;
          if (rny > 0.45) {
            ctx.beginPath();
            ctx.moveTo(topPts[e]!.x, topPts[e]!.y);
            ctx.lineTo(topPts[eNext]!.x, topPts[eNext]!.y);
            ctx.strokeStyle = focus > 0.35 ? palette.rimSpecular : palette.rimIdle;
            ctx.lineWidth = focus > 0.35 ? 2 : 1.25;
            ctx.stroke();
          }
        }

        // Inner machined wafer frame
        const innerPts = INNER_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zTop + 0.15 }));
        drawPolygonPath(ctx, innerPts);
        ctx.strokeStyle = focus > 0.35 ? palette.innerFrameActive : palette.innerFrameIdle;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Top procedural pattern
        drawPattern(layer.pattern, zTop + 0.35, project, palette, focus, elapsed);

        // Ringed corner port pads
        for (const port of PORTS) {
          const pp = project({
            x: port.x * PLATE_HW,
            y: port.y * PLATE_HD,
            z: zTop + 0.45,
          });
          ctx.beginPath();
          ctx.arc(pp.x, pp.y, focus > 0.35 ? 4.4 : 3.2, 0, Math.PI * 2);
          ctx.strokeStyle = focus > 0.35 ? palette.portRingActive : palette.portRingIdle;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pp.x, pp.y, focus > 0.35 ? 1.8 : 1.3, 0, Math.PI * 2);
          ctx.fillStyle = focus > 0.35 ? palette.portCoreActive : palette.portCoreIdle;
          ctx.fill();
        }

        // Track rightmost projected rim vertex for non-overlapping label column
        let rightPt = topPts[0]!;
        for (let k = 1; k < topPts.length; k++) {
          if (topPts[k]!.x > rightPt.x) rightPt = topPts[k]!;
        }
        if (rightPt.x > maxRightX) maxRightX = rightPt.x;
        plateMeta.push({ idx: i, topPts, rightPt, focus });
      }

      // 3. Draw aligned vertical label column strictly to the right of every plate (zero overlap!)
      const colX = Math.min(width - 42, maxRightX + 26 * scale);
      ctx.save();
      ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = "middle";
      for (const meta of plateMeta) {
        const layer = LAYERS[meta.idx]!;
        const isAct = meta.focus > 0.35;
        const ly = meta.rightPt.y;

        ctx.strokeStyle = isAct ? palette.leaderActive : palette.leaderIdle;
        ctx.lineWidth = isAct ? 1.35 : 0.9;
        ctx.beginPath();
        ctx.moveTo(meta.rightPt.x + 3, ly);
        ctx.lineTo(colX - 6, ly);
        ctx.stroke();

        // Small anchor diamond at the plate edge
        ctx.save();
        ctx.translate(meta.rightPt.x + 2, ly);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isAct ? palette.pin : palette.leaderIdle;
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();

        if (isAct) {
          const bw = 30 * scale;
          const bh = 20 * scale;
          ctx.fillStyle = palette.badgeBg;
          ctx.strokeStyle = palette.badgeBorder;
          ctx.lineWidth = 1.1;
          ctx.fillRect(colX - 3, ly - bh / 2, bw, bh);
          ctx.strokeRect(colX - 3, ly - bh / 2, bw, bh);
          ctx.fillStyle = palette.badgeText;
        } else {
          ctx.fillStyle = palette.labelIdle;
        }
        ctx.fillText(layer.num, colX + 3, ly + 0.5);
      }
      ctx.restore();

      // Store reversed so top plates win pointer hit tests
      hitPolysRef.current = plateMeta
        .map((m) => ({ idx: m.idx, poly: m.topPts }))
        .reverse();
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

  useEffect(() => {
    if (reducedMotion && drawFrameRef.current) {
      drawFrameRef.current(0.016, 0);
    }
  }, [visualActiveIdx, stageTheme, reducedMotion]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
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
            const showProgress =
              !paused && !pinned && hoveredIdx === null && selectedIdx === idx;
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
