"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PlatePattern = "stripes" | "grid" | "circuit" | "slots" | "hub";
type StageTheme = "dark" | "light";

interface StackEntry {
  id: string;
  num: string;
  edgeLabel: string;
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

const INTRO: Omit<StackEntry, "num" | "edgeLabel" | "pattern"> = {
  id: "intro",
  tag: "ARCHITECTURE · 01–05",
  title: "Cortex layer stack",
  pkg: "Overview",
  headline: "After the prompt, *every* memory decision runs through *five* layers.",
  body: "Each stage emits structured traces instead of opaque logs. Hover or click any plate to pin it, or step through with arrow keys.",
  metric: "5 layers · 8 traces",
  emits: ["formation", "retrieval", "context"],
  snippet: "npx @abhilov/cortex-studio studio --sqlite ./cortex.db",
};

// Ordered bottom (01: Storage) to top (05: Agents)
const LAYERS: StackEntry[] = [
  {
    id: "storage",
    num: "01",
    edgeLabel: "01 Storage",
    title: "Storage & TraceStore",
    tag: "PERSISTENCE",
    pkg: "@abhilov/cortex-storage",
    pattern: "stripes",
    headline: "Zero-dep *contracts* for local or cloud stores.",
    body: "Swap InMemoryStore, JSON files, WAL SQLite, Postgres + pgvector, Supermemory, or Mem0 without changing a single call site.",
    metric: "0 deps in core",
    emits: ["storage", "TraceSink", "WAL"],
    snippet: 'new SqliteMemoryStore("./cortex.db")',
  },
  {
    id: "lifecycle",
    num: "02",
    edgeLabel: "02 Lifecycle",
    title: "Formation & Lifecycle",
    tag: "LIFECYCLE",
    pkg: "MemoryLifecycle",
    pattern: "grid",
    headline: "Extract facts, link *conflicts*, preserve history.",
    body: "Skips greetings, reinforces duplicates, links opposing claims with mutual conflictsWith IDs, and tracks validFrom windows.",
    metric: "versioned history",
    emits: ["formation", "lifecycle", "decay"],
    snippet: "cortex.remember({ content, scope })",
  },
  {
    id: "retrieval",
    num: "03",
    edgeLabel: "03 Retrieval",
    title: "Retrieval & Rerank",
    tag: "SCORING",
    pkg: "HybridRetriever",
    pattern: "circuit",
    headline: "Hybrid ranking with *explainable* penalties.",
    body: "Applies hard scope and asOf filters, blends semantic, lexical, importance, and recency signals, and penalizes conflicts by -0.12.",
    metric: "-0.12 penalty",
    emits: ["retrieval", "preRerank", "scores"],
    snippet: 'cortex.recall({ query, strategy: "hybrid" })',
  },
  {
    id: "context",
    num: "04",
    edgeLabel: "04 Context",
    title: "Context Engine",
    tag: "BUDGET",
    pkg: "ContextEngine",
    pattern: "slots",
    headline: "Prove what *actually* reached the model.",
    body: "Combines prompts, memories, RAG chunks, and tool outputs inside a hard token ceiling — recording every dropped item.",
    metric: "token ceiling",
    emits: ["context", "tokensSaved", "dropped"],
    snippet: "engine.assemble({ query, tokenBudget: 240 })",
  },
  {
    id: "agents",
    num: "05",
    edgeLabel: "05 Agents",
    title: "Agents & Surfaces",
    tag: "RUNTIME",
    pkg: "@abhilov/cortex-mcp",
    pattern: "hub",
    headline: "One MCP server. *Live* Studio traces.",
    body: "Antigravity, Claude, and ChatGPT share seven MCP tools while Cortex Studio streams updates live over SSE at 127.0.0.1:4400.",
    metric: "7 MCP · live SSE",
    emits: ["model_call", "correlationId", "SSE"],
    snippet: "npx @abhilov/cortex-studio studio --seed",
  },
];

// Top-down list order matching the physical 3D stack
const LAYER_DISPLAY_ORDER = [4, 3, 2, 1, 0] as const;

const INTERVAL_MS = 4600;
const PLATE_SIZE = 248;
const PLATE_HW = PLATE_SIZE / 2;
const PLATE_HD = PLATE_SIZE / 2;
const PLATE_TH = 14;
const PLATE_RADIUS = 22;

const CAM = {
  baseRot: -0.785398, // -45° crisp diamond
  baseTilt: 0.45, // ~26° elevation showing rich front thickness + surface art
  swayAmp: 0.014,
  swaySpeed: 0.34,
  parallaxRot: 0.055,
  parallaxTilt: 0.03,
  fov: 1650,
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

// 3 triangularly balanced recessed port pads (echoing hardware vias, zero clutter over labels/hub)
const PORTS: PortSpec[] = [
  { x: -0.44, y: -0.46 },
  { x: 0.46, y: -0.2 },
  { x: -0.22, y: 0.36 },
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
  for (let i = 0; i < 10; i++) {
    const up = i % 3 !== 0;
    const base = i % (LAYERS.length - 1);
    packets.push({
      from: up ? base : base + 1,
      to: up ? base + 1 : base,
      portIdx: i % PORTS.length,
      t: (i * 0.29) % 1,
      speed: 0.22 + (i % 4) * 0.04,
      hue: i % 3 === 0 ? "pin" : "accent",
    });
  }
  return packets;
}

// Build smooth CCW rounded-square polygon in XY plane (+x right, +y front)
function makeRoundedSquare(hw: number, hd: number, r: number, segsPerCorner = 6): Pt2[] {
  const pts: Pt2[] = [];
  const corners = [
    { cx: hw - r, cy: hd - r, a0: 0, a1: Math.PI / 2 }, // front-right
    { cx: -hw + r, cy: hd - r, a0: Math.PI / 2, a1: Math.PI }, // front-left
    { cx: -hw + r, cy: -hd + r, a0: Math.PI, a1: Math.PI * 1.5 }, // back-left
    { cx: hw - r, cy: -hd + r, a0: Math.PI * 1.5, a1: Math.PI * 2 }, // back-right
  ];
  // Reversed angle traversal so winding stays strictly CCW in math coords where +y is front
  // Actually let's check: (hw, hd-r) -> (hw-r, hd) goes +y, -x. In standard (x right, y down), that's CW.
  // Going from (-hw+r, hd) -> (hw-r, hd) is +x at +hd, outward normal is (0, +1) = (-dy, +dx)!
  for (const c of corners) {
    for (let s = 0; s <= segsPerCorner; s++) {
      const a = c.a0 + ((c.a1 - c.a0) * s) / segsPerCorner;
      pts.push({ x: c.cx + Math.cos(a) * r, y: c.cy + Math.sin(a) * r });
    }
  }
  // Reverse so edge traversal yields outward normal (-dy, +dx) cleanly
  return pts.reverse();
}

const PLATE_POLY = makeRoundedSquare(PLATE_HW, PLATE_HD, PLATE_RADIUS, 6);

interface ThemePalette {
  bgCenter: string;
  bgEdge: string;
  gridRgb: string;
  topIdleA: string;
  topIdleB: string;
  topHoverA: string;
  topHoverB: string;
  topActiveA: string;
  topActiveB: string;
  rimIdle: string;
  rimHover: string;
  rimActive: string;
  rimSpecular: string;
  sideIdleDark: string;
  sideIdleMid: string;
  sideIdleLight: string;
  sideActDark: string;
  sideActMid: string;
  sideActLight: string;
  patternIdle: string;
  patternActive: string;
  patternFillIdle: string;
  patternFillActive: string;
  labelIdle: string;
  labelActive: string;
  watermarkIdle: string;
  watermarkActive: string;
  portIdleStroke: string;
  portIdleFill: string;
  portActiveStroke: string;
  portActiveGlow: string;
  railIdle: string;
  railActive: string;
  pulseAccent: string;
  pulsePin: string;
  shadow: string;
  activeGlow: string;
  emblemStroke: string;
  emblemCore: string;
}

const STAGE_THEMES: Record<StageTheme, ThemePalette> = {
  dark: {
    bgCenter: "#0a1736",
    bgEdge: "#050b1a",
    gridRgb: "111, 168, 255",
    topIdleA: "#0e1d3e",
    topIdleB: "#0a152e",
    topHoverA: "#132954",
    topHoverB: "#0d1d40",
    topActiveA: "#132b62",
    topActiveB: "#0b1a42",
    rimIdle: "rgba(148, 184, 236, 0.24)",
    rimHover: "rgba(111, 168, 255, 0.56)",
    rimActive: "#6fa8ff",
    rimSpecular: "#d8e9ff",
    sideIdleDark: "#060e21",
    sideIdleMid: "#09152f",
    sideIdleLight: "#0f2146",
    sideActDark: "#07348f",
    sideActMid: "#0f52cc",
    sideActLight: "#2f7bff",
    patternIdle: "rgba(148, 184, 236, 0.22)",
    patternActive: "rgba(138, 192, 255, 0.85)",
    patternFillIdle: "rgba(111, 168, 255, 0.09)",
    patternFillActive: "rgba(111, 168, 255, 0.22)",
    labelIdle: "rgba(193, 208, 229, 0.58)",
    labelActive: "#fbc499",
    watermarkIdle: "rgba(148, 184, 236, 0.12)",
    watermarkActive: "rgba(138, 184, 255, 0.22)",
    portIdleStroke: "rgba(251, 196, 153, 0.32)",
    portIdleFill: "rgba(5, 11, 26, 0.55)",
    portActiveStroke: "#fbc499",
    portActiveGlow: "rgba(251, 196, 153, 0.55)",
    railIdle: "rgba(251, 196, 153, 0.12)",
    railActive: "rgba(251, 196, 153, 0.48)",
    pulseAccent: "#6fa8ff",
    pulsePin: "#fbc499",
    shadow: "rgba(2, 6, 18, 0.24)",
    activeGlow: "rgba(47, 123, 255, 0.26)",
    emblemStroke: "#8ab8ff",
    emblemCore: "#f1f7ff",
  },
  light: {
    bgCenter: "#f7faff",
    bgEdge: "#e8f0fc",
    gridRgb: "5, 98, 239",
    topIdleA: "#ffffff",
    topIdleB: "#eef4fc",
    topHoverA: "#f5f9ff",
    topHoverB: "#e3edfc",
    topActiveA: "#ebf3ff",
    topActiveB: "#dceaff",
    rimIdle: "rgba(15, 34, 78, 0.16)",
    rimHover: "rgba(5, 98, 239, 0.48)",
    rimActive: "#0562ef",
    rimSpecular: "#6fa8ff",
    sideIdleDark: "#9eb6dc",
    sideIdleMid: "#b9cde9",
    sideIdleLight: "#d5e4f8",
    sideActDark: "#0341a3",
    sideActMid: "#055de6",
    sideActLight: "#3b87ff",
    patternIdle: "rgba(15, 34, 78, 0.16)",
    patternActive: "rgba(5, 98, 239, 0.82)",
    patternFillIdle: "rgba(5, 98, 239, 0.06)",
    patternFillActive: "rgba(5, 98, 239, 0.16)",
    labelIdle: "rgba(15, 34, 78, 0.56)",
    labelActive: "#0552c7",
    watermarkIdle: "rgba(15, 34, 78, 0.08)",
    watermarkActive: "rgba(5, 98, 239, 0.16)",
    portIdleStroke: "rgba(217, 119, 6, 0.34)",
    portIdleFill: "rgba(255, 255, 255, 0.7)",
    portActiveStroke: "#d97706",
    portActiveGlow: "rgba(245, 158, 11, 0.38)",
    railIdle: "rgba(217, 119, 6, 0.12)",
    railActive: "rgba(217, 119, 6, 0.42)",
    pulseAccent: "#0562ef",
    pulsePin: "#d97706",
    shadow: "rgba(11, 27, 65, 0.08)",
    activeGlow: "rgba(5, 98, 239, 0.18)",
    emblemStroke: "#0562ef",
    emblemCore: "#0552c7",
  },
};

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
      gaps.push(56);
    } else if (i === activeIdx || i + 1 === activeIdx) {
      gaps.push(86);
    } else {
      gaps.push(44);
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

function roundedRectLocal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function lerpHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 255;
  const ag = (ah >> 8) & 255;
  const ab = ah & 255;
  const br = (bh >> 16) & 255;
  const bg = (bh >> 8) & 255;
  const bb = bh & 255;
  const rr = Math.round(ar + (br - ar) * c);
  const rg = Math.round(ag + (bg - ag) * c);
  const rb = Math.round(ab + (bb - ab) * c);
  return `rgb(${rr}, ${rg}, ${rb})`;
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
  const activeEntry: Omit<StackEntry, "num" | "edgeLabel" | "pattern"> & {
    num?: string;
  } = visualActiveIdx !== null ? LAYERS[visualActiveIdx]! : INTRO;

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
      height = Math.max(360, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    // Draw etched pattern, port pads, watermark & perspective edge label in LOCAL plate XY coordinates
    const drawPlateSurfaceLocal = (
      layer: StackEntry,
      palette: ThemePalette,
      focus: number,
      hover: number,
      elapsed: number,
    ) => {
      const isLit = Math.max(focus, hover * 0.5);
      const stroke = isLit > 0.35 ? palette.patternActive : palette.patternIdle;
      const fill = isLit > 0.35 ? palette.patternFillActive : palette.patternFillIdle;
      const inner = PLATE_HW - 14;

      // Subtle inner inset hairline
      roundedRectLocal(ctx, -inner, -inner, inner * 2, inner * 2, 13);
      ctx.strokeStyle = isLit > 0.35 ? "rgba(138, 192, 255, 0.25)" : "rgba(148, 184, 236, 0.08)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Clip internal pattern smoothly inside rounded inner frame
      ctx.save();
      roundedRectLocal(ctx, -inner, -inner, inner * 2, inner * 2, 13);
      ctx.clip();

      if (layer.pattern === "stripes") {
        // Storage: precision angled hatch + WAL row highlights
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.72;
        for (let d = -PLATE_SIZE; d <= PLATE_SIZE; d += 14) {
          ctx.beginPath();
          ctx.moveTo(d, -inner);
          ctx.lineTo(d - 120, inner);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (let r = 0; r < 3; r++) {
          const rx = -84 + r * 58;
          const activePage = r === 1;
          roundedRectLocal(ctx, rx, 14, 48, 22, 3);
          ctx.fillStyle = activePage && isLit > 0.3 ? palette.pulsePin : fill;
          ctx.globalAlpha = activePage ? 0.5 + 0.3 * isLit : 0.9;
          ctx.fill();
          ctx.strokeStyle = activePage ? palette.portActiveStroke : stroke;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      } else if (layer.pattern === "grid") {
        // Lifecycle: fine blueprint matrix + timeline conflict link
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = 0.6;
        for (let g = -100; g <= 100; g += 24) {
          ctx.beginPath();
          ctx.moveTo(g, -inner);
          ctx.lineTo(g, inner);
          ctx.moveTo(-inner, g);
          ctx.lineTo(inner, g);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const nodes = [
          { x: -64, y: -24, warn: false },
          { x: -8, y: -24, warn: true },
          { x: 48, y: -24, warn: false },
          { x: -24, y: 24, warn: true },
          { x: 48, y: 24, warn: false },
        ];
        ctx.strokeStyle = isLit > 0.3 ? palette.pulsePin : stroke;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, -24);
        ctx.lineTo(-24, 24);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const n of nodes) {
          ctx.save();
          ctx.translate(n.x, n.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = n.warn ? palette.pulsePin : stroke;
          ctx.fillRect(-4.5, -4.5, 9, 9);
          ctx.restore();
        }
      } else if (layer.pattern === "circuit") {
        // Retrieval: gorgeous PCB trace graph matching reference elegance
        const paths = [
          [
            [-96, -54],
            [-40, -54],
            [-22, -36],
            [28, -36],
            [46, -18],
            [86, -18],
          ],
          [
            [-96, 8],
            [-54, 8],
            [-32, -14],
            [18, -14],
            [36, 4],
            [72, 4],
          ],
          [
            [-78, 52],
            [-28, 52],
            [-10, 34],
            [44, 34],
            [62, 16],
          ],
          [
            [-36, -86],
            [-36, -36],
          ],
          [
            [22, -84],
            [22, -36],
          ],
          [
            [12, 34],
            [12, 74],
          ],
        ];
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.35;
        for (const path of paths) {
          ctx.beginPath();
          ctx.moveTo(path[0]![0]!, path[0]![1]!);
          for (let k = 1; k < path.length; k++) {
            ctx.lineTo(path[k]![0]!, path[k]![1]!);
          }
          ctx.stroke();
        }
        const pads = [
          [-40, -54],
          [28, -36],
          [86, -18],
          [-54, 8],
          [18, -14],
          [72, 4],
          [-28, 52],
          [44, 34],
          [62, 16],
        ];
        for (let i = 0; i < pads.length; i++) {
          const [px, py] = pads[i]!;
          ctx.beginPath();
          ctx.arc(px!, py!, 4.2, 0, Math.PI * 2);
          ctx.fillStyle =
            i === 4 && isLit > 0.3
              ? palette.pulsePin
              : i % 3 === 0
                ? stroke
                : fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else if (layer.pattern === "slots") {
        // Context: crisp narrowing budget lanes + ceiling bar
        const rows = [
          { y: -62, w: 168, solid: false },
          { y: -32, w: 142, solid: true },
          { y: -2, w: 118, solid: true },
          { y: 28, w: 94, solid: true },
          { y: 58, w: 66, solid: false },
        ];
        for (const row of rows) {
          roundedRectLocal(ctx, -84, row.y, row.w, 16, 3);
          if (row.solid) {
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.25;
            ctx.stroke();
          } else {
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = palette.patternIdle;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        // Budget ceiling marker line
        ctx.strokeStyle = palette.pulsePin;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(38, -74);
        ctx.lineTo(38, 76);
        ctx.stroke();
      } else {
        // Hub (05 Agents): fine dotted wafer + crisp centered Cortex mark + clean radial lines
        ctx.fillStyle = stroke;
        ctx.globalAlpha = 0.45;
        for (let gx = -96; gx <= 96; gx += 16) {
          for (let gy = -96; gy <= 96; gy += 16) {
            if (Math.abs(gx) < 36 && Math.abs(gy) < 36) continue;
            ctx.fillRect(gx - 0.9, gy - 0.9, 1.8, 1.8);
          }
        }
        ctx.globalAlpha = 1;
        // Subtle direct leads to the 3 corner vias
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.15;
        for (const port of PORTS) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(port.x * PLATE_HW, port.y * PLATE_HD);
          ctx.stroke();
        }
        // Chamfered Cortex mark right at center (solid backdrop so leads terminate cleanly behind it)
        ctx.beginPath();
        ctx.moveTo(-18, -28);
        ctx.lineTo(28, -28);
        ctx.lineTo(28, 18);
        ctx.lineTo(18, 28);
        ctx.lineTo(-28, 28);
        ctx.lineTo(-28, -18);
        ctx.closePath();
        ctx.fillStyle = palette.topActiveB;
        ctx.fill();
        ctx.strokeStyle = isLit > 0.3 ? palette.emblemStroke : stroke;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Clean centered "+"
        ctx.strokeStyle = isLit > 0.3 ? palette.emblemCore : stroke;
        ctx.lineWidth = 4;
        ctx.lineCap = "square";
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(11, 0);
        ctx.moveTo(0, -11);
        ctx.lineTo(0, 11);
        ctx.stroke();
      }
      ctx.restore();

      // Recessed rounded-square port sockets (matching InstaLanding aesthetic!)
      const pulse = reducedRef.current ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * 2.8);
      for (const port of PORTS) {
        const px = port.x * PLATE_HW;
        const py = port.y * PLATE_HD;
        roundedRectLocal(ctx, px - 8, py - 8, 16, 16, 4);
        ctx.fillStyle = palette.portIdleFill;
        ctx.fill();
        ctx.strokeStyle = isLit > 0.3 ? palette.portActiveStroke : palette.portIdleStroke;
        ctx.lineWidth = isLit > 0.3 ? 1.5 : 1.1;
        ctx.stroke();

        if (isLit > 0.3) {
          ctx.beginPath();
          ctx.arc(px, py, 2.2 + pulse * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = palette.pulsePin;
          ctx.fill();
        }
      }

      // Faint oversized corner numeral watermark in back corner (like InstaLanding's "01")
      ctx.save();
      ctx.font = `600 44px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = isLit > 0.3 ? palette.watermarkActive : palette.watermarkIdle;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(layer.num, PLATE_HW - 20, -PLATE_HD + 14);
      ctx.restore();

      // Crisp perspective layer name etched right along the front-left leading edge!
      ctx.save();
      ctx.font = `600 13px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = isLit > 0.35 ? palette.labelActive : palette.labelIdle;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(layer.edgeLabel, -PLATE_HW + 24, PLATE_HD - 14);
      ctx.restore();
    };

    const drawFrame = (dt: number, elapsed: number) => {
      const palette = STAGE_THEMES[themeRef.current];
      const activeIdx = activeRef.current;
      const hovered = hoveredRef.current;
      const isReduced = reducedRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Deep blueprint backdrop
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72,
      );
      bgGrad.addColorStop(0, palette.bgCenter);
      bgGrad.addColorStop(1, palette.bgEdge);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Symmetrical centered framing with generous margins top & bottom
      const scale = Math.min(width / 460, height / 520);
      const cx = width * 0.5;
      const cy = height * 0.49;

      // Ambient glow behind stack
      const glowGrad = ctx.createRadialGradient(cx, cy, 24 * scale, cx, cy, 250 * scale);
      glowGrad.addColorStop(0, palette.activeGlow);
      glowGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      // Calm damped camera sway + subtle pointer parallax
      const sway = isReduced ? 0 : Math.sin(elapsed * CAM.swaySpeed) * CAM.swayAmp;
      const targetRot = CAM.baseRot + sway + pointerRef.current.nx * CAM.parallaxRot;
      const targetTilt = CAM.baseTilt + pointerRef.current.ny * CAM.parallaxTilt;
      const camLerp = isReduced ? 1 : Math.min(1, dt * 5);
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
        const p = CAM.fov / Math.max(700, CAM.fov - camZ);
        const syRaw = ry * sinT - pt.z * cosT;
        return {
          x: cx + rx * p * scale,
          y: cy + syRaw * p * scale,
        };
      };

      // Critically damped spring physics (zero wobble / bounce!)
      const targetZs = computeTargetZs(activeIdx);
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
          pl.vz += ((tz - pl.z) * 180 - pl.vz * 28) * dt;
          pl.z += pl.vz * dt;
          pl.vf += ((tf - pl.focus) * 190 - pl.vf * 29) * dt;
          pl.focus += pl.vf * dt;
          pl.vh += ((th - pl.hover) * 190 - pl.vh * 29) * dt;
          pl.hover += pl.vh * dt;
        }
      }

      // 1. Radially fading perspective floor grid
      const floorZ = plates[0]!.z - 46;
      const gridHalf = 280;
      const step = 40;
      const segs = 12;

      ctx.save();
      ctx.lineWidth = 1;
      for (let g = -gridHalf; g <= gridHalf; g += step) {
        for (let s = 0; s < segs; s++) {
          const t0 = -gridHalf + (2 * gridHalf * s) / segs;
          const t1 = -gridHalf + (2 * gridHalf * (s + 1)) / segs;
          const tm = (t0 + t1) / 2;

          const dA = Math.hypot(g, tm) / gridHalf;
          const alphaA = Math.max(0, 1 - dA * dA) * 0.22;
          if (alphaA > 0.01) {
            const p0 = project({ x: g, y: t0, z: floorZ });
            const p1 = project({ x: g, y: t1, z: floorZ });
            ctx.strokeStyle = `rgba(${palette.gridRgb}, ${alphaA.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }

          const dB = Math.hypot(tm, g) / gridHalf;
          const alphaB = Math.max(0, 1 - dB * dB) * 0.22;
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
          const alpha = Math.max(0, 1 - d * d) * 0.34;
          if (alpha <= 0.02) continue;
          const p = project({ x: gx, y: gy, z: floorZ });
          ctx.fillStyle = `rgba(${palette.gridRgb}, ${alpha.toFixed(3)})`;
          ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
        }
      }

      // Soft multi-pass shadow
      for (const s of [1.14, 1.04, 0.94]) {
        const sp = PLATE_POLY.map((pt) =>
          project({ x: pt.x * s, y: pt.y * s, z: floorZ + 0.5 }),
        );
        drawPolygonPath(ctx, sp);
        ctx.fillStyle = palette.shadow;
        ctx.fill();
      }
      ctx.restore();

      // Advance light pulses
      const packets = packetsRef.current;
      if (!isReduced) {
        for (const pkt of packets) {
          const boost =
            activeIdx !== null && (pkt.from === activeIdx || pkt.to === activeIdx)
              ? 1.5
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

      const hitPolys: Array<{ idx: number; poly: Pt2[] }> = [];

      // 2. Render plates bottom-to-top
      for (let i = 0; i < LAYERS.length; i++) {
        const layer = LAYERS[i]!;
        const pl = plates[i]!;
        const focus = Math.max(0, Math.min(1, pl.focus));
        const hover = Math.max(0, Math.min(1, pl.hover));
        const isLit = Math.max(focus, hover * 0.5);
        const zTop = pl.z + PLATE_TH / 2;
        const zBot = pl.z - PLATE_TH / 2;

        // Inter-plate light rails & pinpoint contact flare (like InstaLanding image 4!)
        if (i > 0) {
          const prevZTop = plates[i - 1]!.z + PLATE_TH / 2;
          const railActive = activeIdx === i || activeIdx === i - 1;
          ctx.save();
          ctx.strokeStyle = railActive ? palette.railActive : palette.railIdle;
          ctx.lineWidth = railActive ? 1.2 : 0.8;
          for (const port of PORTS) {
            const px = port.x * PLATE_HW;
            const py = port.y * PLATE_HD;
            const p0 = project({ x: px, y: py, z: prevZTop });
            const p1 = project({ x: px, y: py, z: zBot });
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            if (railActive) {
              const flare = ctx.createRadialGradient(p1.x, p1.y, 1, p1.x, p1.y, 14 * scale);
              flare.addColorStop(0, palette.portActiveGlow);
              flare.addColorStop(1, "rgba(0,0,0,0)");
              ctx.fillStyle = flare;
              ctx.beginPath();
              ctx.arc(p1.x, p1.y, 14 * scale, 0, Math.PI * 2);
              ctx.fill();
            }
          }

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
                Math.max(0, Math.min(1, ratio + (goingUp ? -0.32 : 0.32)));
            const head = project({ x: px, y: py, z: pz });
            const tail = project({ x: px, y: py, z: pzTail });
            const col = pkt.hue === "pin" ? palette.pulsePin : palette.pulseAccent;

            ctx.strokeStyle = col;
            ctx.lineWidth = railActive ? 2.4 : 1.5;
            ctx.lineCap = "round";
            ctx.globalAlpha = railActive ? 0.96 : 0.55;
            ctx.beginPath();
            ctx.moveTo(tail.x, tail.y);
            ctx.lineTo(head.x, head.y);
            ctx.stroke();

            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(head.x, head.y, railActive ? 2.4 : 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const topPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zTop }));
        const botPts = PLATE_POLY.map((pt) => project({ x: pt.x, y: pt.y, z: zBot }));

        // Bottom cap base so rounded side strips stay seamlessly solid
        drawPolygonPath(ctx, botPts);
        ctx.fillStyle = isLit > 0.35 ? palette.sideActDark : palette.sideIdleDark;
        ctx.fill();

        // Smooth curved side wall strips using continuous cosine shading
        for (let e = 0; e < PLATE_POLY.length; e++) {
          const eNext = (e + 1) % PLATE_POLY.length;
          const a = PLATE_POLY[e]!;
          const b = PLATE_POLY[eNext]!;
          const nx = -(b.y - a.y);
          const ny = b.x - a.x;
          const nLen = Math.hypot(nx, ny) || 1;
          const unx = nx / nLen;
          const uny = ny / nLen;
          const rny = unx * sinR + uny * cosR;
          if (rny <= 0.001) continue;
          const rnx = unx * cosR - uny * sinR;
          // Continuous shading from left bright (-1) to right dark (+1)
          const lightT = Math.max(0, Math.min(1, (1 - rnx) * 0.5));
          const col =
            isLit > 0.35
              ? lerpHex(palette.sideActDark, palette.sideActLight, lightT)
              : lerpHex(palette.sideIdleDark, palette.sideIdleLight, lightT);

          drawPolygonPath(ctx, [topPts[e]!, topPts[eNext]!, botPts[eNext]!, botPts[e]!]);
          ctx.fillStyle = col;
          ctx.fill();
          // Slight anti-alias seam stroke matching fill
          ctx.strokeStyle = col;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        // Top face (matte obsidian-navy glass so micro-artwork & label pop crisply!)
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
        ctx.strokeStyle =
          focus > 0.35
            ? palette.rimActive
            : hover > 0.35
              ? palette.rimHover
              : palette.rimIdle;
        ctx.lineWidth = focus > 0.35 ? 1.85 : 1.05;
        ctx.stroke();

        // Highlight front leading rim softly on the active plate
        if (focus > 0.35) {
          ctx.save();
          ctx.strokeStyle = palette.rimSpecular;
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = 0.72 * focus;
          ctx.beginPath();
          let started = false;
          for (let e = 0; e < PLATE_POLY.length; e++) {
            const eNext = (e + 1) % PLATE_POLY.length;
            const a = PLATE_POLY[e]!;
            const b = PLATE_POLY[eNext]!;
            const nx = -(b.y - a.y);
            const ny = b.x - a.x;
            const rny = (nx * sinR + ny * cosR) / (Math.hypot(nx, ny) || 1);
            if (rny > 0.35) {
              if (!started) {
                ctx.moveTo(topPts[e]!.x, topPts[e]!.y);
                started = true;
              }
              ctx.lineTo(topPts[eNext]!.x, topPts[eNext]!.y);
            }
          }
          ctx.stroke();
          ctx.restore();
        }

        // Affine local-plane transform so ALL internal artwork, ports & layer names lie flat in true 3D perspective!
        const p0 = project({ x: 0, y: 0, z: zTop + 0.25 });
        const pX = project({ x: 1, y: 0, z: zTop + 0.25 });
        const pY = project({ x: 0, y: 1, z: zTop + 0.25 });
        ctx.save();
        ctx.transform(
          pX.x - p0.x,
          pX.y - p0.y,
          pY.x - p0.x,
          pY.y - p0.y,
          p0.x,
          p0.y,
        );
        drawPlateSurfaceLocal(layer, palette, focus, hover, elapsed);
        ctx.restore();

        hitPolys.push({ idx: i, poly: topPts });
      }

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
                style={{ animationDelay: `${Math.min(i * 22, 220)}ms` }}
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

        <div className="als-panel-bottom">
          <div className="als-list-head">
            <span className="als-list-label">
              {pinned
                ? "PINNED · CLICK OR ESC"
                : paused
                  ? "TOUR PAUSED"
                  : "AUTO TOUR · 4.6S"}
            </span>
            <button
              type="button"
              className="als-ctrl-btn"
              onClick={togglePlay}
              aria-label={paused || pinned ? "Resume auto tour" : "Pause auto tour"}
            >
              {paused || pinned ? "Play" : "Pause"}
            </button>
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
                  <span
                    className="als-bar-fill"
                    style={{ width: isActive ? "100%" : "0%" }}
                  />
                </button>
              );
            })}
          </div>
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
              ? `Click to pin ${LAYERS[hoveredIdx]!.edgeLabel}`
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
