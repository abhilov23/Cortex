"use client";

import { useMemo } from "react";

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function bayer(x: number, y: number): number {
  return (BAYER_4[y & 3]![x & 3]! + 0.5) / 16;
}

interface Dot {
  x: number;
  y: number;
  level: 1 | 2 | 3 | 4;
}

/** Generate isometric server rack (3 stacked blades + beveled roof + front LEDs). */
function buildServerDots(w: number, h: number): Dot[] {
  const dots: Dot[] = [];
  const cx = w / 2;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = x - cx;
      let shade = 0;

      // Isometric diamond top face
      if (y >= 4 && y <= 14) {
        const ty = y - 4;
        const half = ty <= 5 ? ty * 2.1 : (10 - ty) * 2.1;
        if (Math.abs(dx) <= half) {
          shade = 0.38 + (1 - ty / 11) * 0.22;
        }
      }

      // Main rack body (left lit face + right deep shadow face)
      if (y >= 9 && y <= 41) {
        const topLine = 9 + Math.abs(dx) * 0.48;
        const botLine = 36 + (10 - Math.abs(dx)) * 0.48;
        if (Math.abs(dx) <= 10.6 && y >= topLine && y <= Math.min(41, botLine)) {
          const isLeft = dx < 0;
          const slot = (y - Math.floor(topLine)) % 8;
          // Horizontal rack blade gaps
          if (slot === 0 && y > topLine + 1 && y < 39) {
            shade = isLeft ? 0.14 : 0.22;
          } else if (slot >= 1 && slot <= 2 && Math.abs(dx) > 2 && Math.abs(dx) < 8.5) {
            shade = isLeft ? 0.88 : 0.96;
          } else {
            shade = isLeft ? 0.56 : 0.78;
          }
          // Subtle base shadow
          if (y >= 38 && Math.abs(dx) > 1) shade *= 0.82;
        }
      }

      if (shade > 0 && shade > bayer(x, y) * 0.88) {
        const level: 1 | 2 | 3 | 4 =
          shade >= 0.82 ? 4 : shade >= 0.62 ? 3 : shade >= 0.4 ? 2 : 1;
        dots.push({ x, y, level });
      }
    }
  }
  return dots;
}

/** Generate layered isometric cloud silhouette with soft dither shading. */
function buildCloudDots(w: number, h: number): Dot[] {
  const dots: Dot[] = [];
  const puffs = [
    { cx: 24, cy: 20, rx: 10.5, ry: 9.5 },
    { cx: 14, cy: 26, rx: 8.2, ry: 6.5 },
    { cx: 34, cy: 25, rx: 9.2, ry: 7.4 },
    { cx: 29, cy: 36, rx: 7.4, ry: 3.4 },
  ];

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let best = 0;
      for (const p of puffs) {
        const nx = (x - p.cx) / p.rx;
        const ny = (y - p.cy) / p.ry;
        const d = nx * nx + ny * ny;
        if (d <= 1) {
          const edge = 1 - d;
          const lower = Math.max(0, (y - (p.cy - 2)) / (p.ry * 1.4));
          const s = 0.28 + edge * 0.34 + lower * 0.42;
          if (s > best) best = s;
        }
      }

      // Flatten main cloud underside
      if (y >= 24 && y <= 31 && x >= 7 && x <= 42) {
        const flat = 0.56 + ((y - 24) / 7) * 0.36;
        if (best > 0) best = Math.max(best, flat);
      }

      if (best > 0 && best > bayer(x, y) * 0.92) {
        const level: 1 | 2 | 3 | 4 =
          best >= 0.84 ? 4 : best >= 0.62 ? 3 : best >= 0.42 ? 2 : 1;
        dots.push({ x, y, level });
      }
    }
  }
  return dots;
}

/** Generate isometric open laptop with angled screen frame & shaded keyboard deck. */
function buildLaptopDots(w: number, h: number): Dot[] {
  const dots: Dot[] = [];

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let shade = 0;

      // Upright isometric screen panel (left-back)
      if (x >= 11 && x <= 29) {
        const t = (x - 11) / 18;
        const syTop = 5 + t * 8;
        const syBot = 24 + t * 8;
        if (y >= syTop && y <= syBot) {
          const border =
            x <= 12 || x >= 28 || y <= syTop + 1.4 || y >= syBot - 1.4;
          if (border) {
            shade = 0.92;
          } else if (bayer(x, y) < 0.22) {
            shade = 0.24;
          }
        }
      }

      // Angled keyboard deck (front-right isometric quad)
      if (y >= 24 && y <= 41) {
        const dx = x - 24;
        const topEdge = 24 + (x >= 12 ? (x - 12) * 0.46 : 99);
        const leftEdge = 11 + (y - 24) * 0.95;
        const rightEdge = 29 + (y - 24) * 0.95;
        const botEdge = 32 + (x - 19) * 0.46;

        if (x >= leftEdge && x <= rightEdge && y >= topEdge && y <= botEdge) {
          const keyRow = (y - 25) % 2;
          const keyCol = (x + y) % 3;
          if (x > 21 && y > 31 && keyRow === 0 && keyCol !== 0) {
            shade = 0.46;
          } else {
            shade = 0.72 + Math.max(0, dx / 22) * 0.24;
          }
        }
      }

      if (shade > 0 && shade > bayer(x, y) * 0.9) {
        const level: 1 | 2 | 3 | 4 =
          shade >= 0.85 ? 4 : shade >= 0.64 ? 3 : shade >= 0.42 ? 2 : 1;
        dots.push({ x, y, level });
      }
    }
  }
  return dots;
}

function DitherMatrix({
  dots,
  cols,
  rows,
  label,
}: {
  dots: Dot[];
  cols: number;
  rows: number;
  label: string;
}) {
  const step = 4;
  return (
    <svg
      className="dither-svg"
      viewBox={`0 0 ${cols * step} ${rows * step}`}
      role="img"
      aria-label={label}
    >
      {dots.map((d) => (
        <rect
          key={`${d.x}-${d.y}`}
          x={d.x * step}
          y={d.y * step}
          width={2.9}
          height={2.9}
          className={`dither-dot dither-dot--${d.level}`}
        />
      ))}
    </svg>
  );
}

export function DitherServerIcon() {
  const dots = useMemo(() => buildServerDots(48, 46), []);
  return (
    <DitherMatrix
      dots={dots}
      cols={48}
      rows={46}
      label="Isometric pixel-dithered server rack illustration"
    />
  );
}

export function DitherCloudIcon() {
  const dots = useMemo(() => buildCloudDots(48, 46), []);
  return (
    <DitherMatrix
      dots={dots}
      cols={48}
      rows={46}
      label="Isometric pixel-dithered cloud illustration"
    />
  );
}

export function DitherLaptopIcon() {
  const dots = useMemo(() => buildLaptopDots(48, 46), []);
  return (
    <DitherMatrix
      dots={dots}
      cols={48}
      rows={46}
      label="Isometric pixel-dithered laptop illustration"
    />
  );
}

/** Full-width footer pixel-dithered brand mark + wordmark (`cortex`). */
export function DitherWordmark() {
  return (
    <svg
      className="dither-wordmark"
      viewBox="0 0 1200 185"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="cortex-dot-grid"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="0.7"
            y="0.7"
            width="4.5"
            height="4.5"
            fill="var(--dither-word-top)"
          />
        </pattern>
        <linearGradient id="cortex-dot-mask-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.42" />
        </linearGradient>
        <mask id="cortex-wordmark-mask">
          <g fill="url(#cortex-dot-mask-fill)">
            <rect
              x="56"
              y="26"
              width="128"
              height="128"
              rx="18"
              fill="none"
              stroke="url(#cortex-dot-mask-fill)"
              strokeWidth="22"
            />
            <rect x="109" y="48" width="22" height="84" />
            <rect x="78" y="79" width="84" height="22" />
            <text
              x="244"
              y="146"
              fontFamily="var(--font-display), system-ui, sans-serif"
              fontSize="168"
              fontWeight="600"
              letterSpacing="16"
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
        height="185"
        fill="url(#cortex-dot-grid)"
        mask="url(#cortex-wordmark-mask)"
      />
    </svg>
  );
}
