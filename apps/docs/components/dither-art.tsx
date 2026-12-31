"use client";

import { useMemo } from "react";

const COLS = 84;
const ROWS = 74;
const STEP = 2.4;
const DOT = 1.85;

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function bayer(x: number, y: number): number {
  return (BAYER_4[y & 3]![x & 3]! + 0.5) / 16;
}

type Pt = [number, number];
type LevelPaths = { 1: string; 2: string; 3: string; 4: string };

function pointInPoly(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    const hit =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** Standard crisp 3D isometric projection onto grid coords (x, y). */
function iso(
  cx: number,
  cy: number,
  u: number,
  v: number,
  z: number,
): Pt {
  return [cx + (u - v) * 0.866, cy + (u + v) * 0.44 - z];
}

/** Project a pixel back onto an isometric horizontal plane at height z. */
function unprojZ(
  px: number,
  py: number,
  cx: number,
  cy: number,
  z: number,
): Pt {
  const dx = (px - cx) / 0.866;
  const dy = (py - cy + z) / 0.44;
  return [(dx + dy) / 2, (dy - dx) / 2];
}

function packPaths(grid: Float32Array, w: number, h: number, thresholdBias = 0.92): LevelPaths {
  const p: LevelPaths = { 1: "", 2: "", 3: "", 4: "" };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const shade = grid[y * w + x]!;
      if (shade <= 0) continue;
      if (shade <= bayer(x, y) * thresholdBias) continue;
      const lvl: 1 | 2 | 3 | 4 =
        shade >= 0.82 ? 4 : shade >= 0.62 ? 3 : shade >= 0.4 ? 2 : 1;
      const rx = (x * STEP).toFixed(1);
      const ry = (y * STEP).toFixed(1);
      p[lvl] += `M${rx} ${ry}h${DOT}v${DOT}h-${DOT}z`;
    }
  }
  return p;
}

/** 3D isometric server rack: 3 stacked blades, clean vents, lit/shadow faces, LEDs. */
function buildServerPaths(): LevelPaths {
  const grid = new Float32Array(COLS * ROWS);
  const cx = COLS / 2;
  const cy = 54;
  const hw = 13;
  const hd = 13;

  // Faint isometric drop shadow at z = -3
  const shadowPoly: Pt[] = [
    iso(cx, cy, -hw - 1, -hd - 1, -3),
    iso(cx, cy, hw + 2, -hd - 1, -3),
    iso(cx, cy, hw + 2, hd + 2, -3),
    iso(cx, cy, -hw - 1, hd + 2, -3),
  ];

  // Top roof diamond (z = 40)
  const topPoly: Pt[] = [
    iso(cx, cy, -hw, -hd, 40),
    iso(cx, cy, hw, -hd, 40),
    iso(cx, cy, hw, hd, 40),
    iso(cx, cy, -hw, hd, 40),
  ];

  const blades: Array<[number, number]> = [
    [0, 11],
    [13, 24],
    [26, 38],
  ];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      let s = 0;

      if (pointInPoly(x, y, shadowPoly)) {
        s = 0.2;
      }

      // Draw stacked 3D rack blades
      for (const [z0, z1] of blades) {
        const leftFace: Pt[] = [
          iso(cx, cy, -hw, hd, z0),
          iso(cx, cy, 0, hd, z0),
          iso(cx, cy, hw, hd, z0),
          iso(cx, cy, hw, hd, z1),
          iso(cx, cy, 0, hd, z1),
          iso(cx, cy, -hw, hd, z1),
        ];
        const rightFace: Pt[] = [
          iso(cx, cy, hw, hd, z0),
          iso(cx, cy, hw, -hd, z0),
          iso(cx, cy, hw, -hd, z1),
          iso(cx, cy, hw, hd, z1),
        ];

        if (pointInPoly(x, y, leftFace)) {
          const vLocal = (x - (cx - hw * 0.866)) / (2 * hw * 0.866);
          const pyAtZ0 = cy + (0 + hd) * 0.44 - z0;
          const relZ = (pyAtZ0 - (y - (x - cx) * 0.508));
          const isVent =
            relZ >= 3.2 && relZ <= 4.4 || relZ >= 6.8 && relZ <= 8.0;
          const isRim = relZ >= z1 - z0 - 1.4 || vLocal < 0.08;
          s = isVent ? 0.22 : isRim ? 0.66 : 0.48 + (1 - vLocal) * 0.14;
        }

        if (pointInPoly(x, y, rightFace)) {
          const uDist = x - cx;
          const baseY = cy + (hw + hd) * 0.44 - z0 - uDist * 0.508;
          const relZ = baseY - y;
          const isSlot = relZ >= 4.0 && relZ <= 7.2 && uDist > 3 && uDist < 17;
          const isLed = z0 === 0 && relZ >= 2.2 && relZ <= 4.2 && uDist > 13.5 && uDist < 17.5;
          const isEdge = uDist < 1.2 || relZ >= z1 - z0 - 1.3;
          s = isLed ? 1.0 : isSlot ? 0.92 : isEdge ? 0.88 : 0.72;
        }

        // Blade thin top chamfer
        const bladeTop: Pt[] = [
          iso(cx, cy, -hw, -hd, z1),
          iso(cx, cy, hw, -hd, z1),
          iso(cx, cy, hw, hd, z1),
          iso(cx, cy, -hw, hd, z1),
        ];
        if (z1 < 38 && pointInPoly(x, y, bladeTop) && s === 0) {
          s = 0.34;
        }
      }

      if (pointInPoly(x, y, topPoly)) {
        const [u, v] = unprojZ(x, y, cx, cy, 40);
        const border = Math.abs(u) > hw - 2 || Math.abs(v) > hd - 2;
        const innerGrid = Math.abs(u) < hw - 4.5 && Math.abs(v) < hd - 4.5;
        s = border ? 0.52 : innerGrid ? 0.28 + ((u + v + 26) / 52) * 0.18 : 0.4;
      }

      grid[y * COLS + x] = s;
    }
  }

  return packPaths(grid, COLS, ROWS, 0.9);
}

/** Solid fluffy isometric cloud with flat continuous base & grounded shadow. */
function buildCloudPaths(): LevelPaths {
  const grid = new Float32Array(COLS * ROWS);
  const puffs = [
    { cx: 42, cy: 26, rx: 14.5, ry: 13.5 },
    { cx: 30, cy: 31, rx: 11.2, ry: 10.5 },
    { cx: 21, cy: 39, rx: 9.2, ry: 8.2 },
    { cx: 54, cy: 31, rx: 11.8, ry: 10.8 },
    { cx: 63, cy: 39, rx: 9.0, ry: 8.0 },
  ];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      let insideCloud = false;
      let s = 0;

      for (const p of puffs) {
        const nx = (x - p.cx) / p.rx;
        const ny = (y - p.cy) / p.ry;
        const d = nx * nx + ny * ny;
        if (d <= 1) {
          insideCloud = true;
          const rim = Math.sqrt(Math.max(0, 1 - d));
          const vert = Math.max(0, (y - 13) / 34);
          const horiz = Math.max(0, (x - 14) / 56);
          const candidate = 0.24 + vert * 0.48 + horiz * 0.2 - rim * 0.08;
          if (candidate > s) s = candidate;
        }
      }

      // Solid continuous flat base slab so no holes appear underneath
      if (x >= 20 && x <= 64 && y >= 35 && y <= 47) {
        insideCloud = true;
        const baseShade = 0.42 + ((y - 35) / 12) * 0.46;
        if (baseShade > s) s = baseShade;
      }

      // Soft bottom crescent bevel
      if (insideCloud && y >= 43) {
        s = Math.max(s, 0.78 + ((y - 43) / 5) * 0.2);
      }

      // Slight right/lower inner curve highlight for puffy volume
      if (insideCloud && y >= 18 && y <= 26 && x >= 34 && x <= 46) {
        s = Math.min(s, 0.34);
      }

      // Grounded centered shadow oval underneath
      if (!insideCloud) {
        const sx = (x - 42) / 23;
        const sy = (y - 60) / 3.8;
        const sd = sx * sx + sy * sy;
        if (sd <= 1) {
          s = 0.16 + (1 - sd) * 0.3;
        }
      }

      grid[y * COLS + x] = s;
    }
  }

  return packPaths(grid, COLS, ROWS, 0.9);
}

/** True 3D isometric open laptop: crisp lid bezel, wide deck, keys & trackpad. */
function buildLaptopPaths(): LevelPaths {
  const grid = new Float32Array(COLS * ROWS);
  const cx = 42;
  const cy = 48;

  const uMin = -18;
  const uMax = 18;
  const vBack = -15;
  const vFront = 15;
  const lidH = 27;

  const screenOuter: Pt[] = [
    iso(cx, cy, uMin, vBack, 0),
    iso(cx, cy, uMax, vBack, 0),
    iso(cx, cy, uMax, vBack, lidH),
    iso(cx, cy, uMin, vBack, lidH),
  ];
  const screenInner: Pt[] = [
    iso(cx, cy, uMin + 2.4, vBack, 2.6),
    iso(cx, cy, uMax - 2.4, vBack, 2.6),
    iso(cx, cy, uMax - 2.4, vBack, lidH - 2.6),
    iso(cx, cy, uMin + 2.4, vBack, lidH - 2.6),
  ];
  const screenSideThickness: Pt[] = [
    iso(cx, cy, uMin - 1.8, vBack - 1.2, 0),
    iso(cx, cy, uMin, vBack, 0),
    iso(cx, cy, uMin, vBack, lidH),
    iso(cx, cy, uMin - 1.8, vBack - 1.2, lidH),
  ];
  const deckTop: Pt[] = [
    iso(cx, cy, uMin, vBack, 0),
    iso(cx, cy, uMax, vBack, 0),
    iso(cx, cy, uMax, vFront, 0),
    iso(cx, cy, uMin, vFront, 0),
  ];
  const deckFrontLeft: Pt[] = [
    iso(cx, cy, uMin, vFront, -3.2),
    iso(cx, cy, uMax, vFront, -3.2),
    iso(cx, cy, uMax, vFront, 0),
    iso(cx, cy, uMin, vFront, 0),
  ];
  const deckFrontRight: Pt[] = [
    iso(cx, cy, uMax, vFront, -3.2),
    iso(cx, cy, uMax, vBack, -3.2),
    iso(cx, cy, uMax, vBack, 0),
    iso(cx, cy, uMax, vFront, 0),
  ];
  const deckShadow: Pt[] = [
    iso(cx, cy, uMin - 1, vBack, -5.5),
    iso(cx, cy, uMax + 2, vBack, -5.5),
    iso(cx, cy, uMax + 2, vFront + 3, -5.5),
    iso(cx, cy, uMin - 1, vFront + 3, -5.5),
  ];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      let s = 0;

      if (pointInPoly(x, y, deckShadow)) s = 0.2;

      if (pointInPoly(x, y, screenSideThickness)) s = 0.72;

      if (pointInPoly(x, y, screenOuter)) {
        if (pointInPoly(x, y, screenInner)) {
          // Subtle diagonal display sheen
          const sheen = Math.abs((x - y) % 18) < 3 ? 0.34 : 0.22;
          s = sheen;
        } else {
          s = 0.96;
        }
      }

      if (pointInPoly(x, y, deckTop)) {
        const [u, v] = unprojZ(x, y, cx, cy, 0);
        // Keycap matrix well
        if (u >= -14.5 && u <= 14.5 && v >= -11.5 && v <= 4.5) {
          const kRow = Math.abs((v + 11.5) % 3.4);
          const kCol = Math.abs((u + 14.5) % 3.8);
          const isGap = kRow < 0.85 || kCol < 0.85;
          // Long spacebar on front row
          const isSpace = v > 1.2 && Math.abs(u) < 6.8;
          s = isGap && !(isSpace && kRow >= 0.85) ? 0.28 : 0.92;
        } else if (u >= -6.2 && u <= 6.2 && v >= 6.8 && v <= 13.0) {
          // Trackpad rectangle
          const tpBorder =
            u < -5.1 || u > 5.1 || v < 7.8 || v > 12.0;
          s = tpBorder ? 0.86 : 0.42;
        } else {
          // Brushed deck palm rest
          s = 0.56 + ((u + 18) / 36) * 0.14;
        }
      }

      if (pointInPoly(x, y, deckFrontLeft)) s = 0.92;
      if (pointInPoly(x, y, deckFrontRight)) s = 0.78;

      grid[y * COLS + x] = s;
    }
  }

  return packPaths(grid, COLS, ROWS, 0.92);
}

function DitherMatrixSvg({
  paths,
  label,
}: {
  paths: LevelPaths;
  label: string;
}) {
  return (
    <svg
      className="dither-svg"
      viewBox={`0 0 ${(COLS * STEP).toFixed(1)} ${(ROWS * STEP).toFixed(1)}`}
      role="img"
      aria-label={label}
    >
      <path d={paths[1]} className="dither-dot--1" />
      <path d={paths[2]} className="dither-dot--2" />
      <path d={paths[3]} className="dither-dot--3" />
      <path d={paths[4]} className="dither-dot--4" />
    </svg>
  );
}

export function DitherServerIcon() {
  const paths = useMemo(() => buildServerPaths(), []);
  return (
    <DitherMatrixSvg
      paths={paths}
      label="Isometric pixel-dithered server rack illustration"
    />
  );
}

export function DitherCloudIcon() {
  const paths = useMemo(() => buildCloudPaths(), []);
  return (
    <DitherMatrixSvg
      paths={paths}
      label="Isometric pixel-dithered cloud illustration"
    />
  );
}

export function DitherLaptopIcon() {
  const paths = useMemo(() => buildLaptopPaths(), []);
  return (
    <DitherMatrixSvg
      paths={paths}
      label="Isometric pixel-dithered laptop illustration"
    />
  );
}

/** Full-width footer pixel-dithered brand mark + wordmark (`cortex`). */
export function DitherWordmark() {
  return (
    <svg
      className="dither-wordmark"
      viewBox="0 0 1200 192"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="cortex-dot-grid"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="0.7"
            y="0.7"
            width="3.9"
            height="3.9"
            fill="var(--dither-word-top)"
          />
        </pattern>
        <linearGradient id="cortex-dot-mask-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="65%" stopColor="#ffffff" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.34" />
        </linearGradient>
        <mask id="cortex-wordmark-mask">
          <g fill="url(#cortex-dot-mask-fill)">
            <rect
              x="12"
              y="22"
              width="148"
              height="148"
              rx="18"
              fill="none"
              stroke="url(#cortex-dot-mask-fill)"
              strokeWidth="22"
            />
            <rect x="75" y="48" width="22" height="96" />
            <rect x="38" y="85" width="96" height="22" />
            <text
              x="216"
              y="156"
              textLength="972"
              lengthAdjust="spacing"
              fontFamily="var(--font-display), system-ui, sans-serif"
              fontSize="196"
              fontWeight="600"
            >
              cortex
            </text>
          </g>
        </mask>
      </defs>
      <rect
        x="0"
        y="0"
        width="1200"
        height="192"
        fill="url(#cortex-dot-grid)"
        mask="url(#cortex-wordmark-mask)"
      />
    </svg>
  );
}
