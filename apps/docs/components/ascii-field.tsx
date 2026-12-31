"use client";

import { useEffect, useRef } from "react";

const CELL_W = 8;
const CELL_H = 16;
const RAMPS = [" ", ".", ":", "-", "=", "+", "*", "#", "%"];

export function AsciiField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rootStyles = getComputedStyle(document.documentElement);
    const glyphColors = [
      rootStyles.getPropertyValue("--color-glyph-1").trim() || "#dbe3f0",
      rootStyles.getPropertyValue("--color-glyph-2").trim() || "#bfd0ea",
      rootStyles.getPropertyValue("--color-glyph-3").trim() || "#8eb1e6",
      rootStyles.getPropertyValue("--color-glyph-4").trim() || "#5f8fdb",
    ];
    const monoFont =
      rootStyles.getPropertyValue("--font-outlier").trim() || "monospace";

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let rafId = 0;
    let isVisible = true;
    let lastDraw = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width: rect.width, height: rect.height };
    };

    let size = resize();

    const drawFrame = (timeMs: number) => {
      const t = reducedMotion ? 0 : timeMs * 0.00045;
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.font = `11px ${monoFont}`;
      ctx.textBaseline = "top";

      const cols = Math.ceil(size.width / CELL_W);
      const rows = Math.ceil(size.height / CELL_H);

      for (let r = 0; r < rows; r += 1) {
        const ny = r / Math.max(1, rows - 1);
        for (let c = 0; c < cols; c += 1) {
          const nx = c / Math.max(1, cols - 1);

          // Flow settles gently from diffuse observations on the edges toward structured lanes on the right
          const wave =
            Math.sin(nx * 9 - t * 2.2 + Math.cos(ny * 5 + t)) *
            Math.cos(ny * 7 - t * 1.1);
          const ridge = Math.exp(-Math.pow((ny - 0.52) * 3.1, 2));
          const mask = Math.min(1, Math.max(0, (wave * 0.5 + 0.5) * ridge));

          if (mask < 0.28 || nx < 0.04) continue;

          const rampIdx = Math.min(
            RAMPS.length - 1,
            Math.floor(mask * RAMPS.length),
          );
          const ch = RAMPS[rampIdx];
          if (!ch || ch === " ") continue;

          const colorIdx = Math.min(
            glyphColors.length - 1,
            Math.floor(mask * glyphColors.length),
          );
          ctx.fillStyle = glyphColors[colorIdx] ?? glyphColors[0]!;
          ctx.fillText(ch, c * CELL_W, r * CELL_H);
        }
      }
    };

    drawFrame(0);

    const onResize = () => {
      size = resize();
      drawFrame(performance.now());
    };

    const observer = new IntersectionObserver((entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);
    window.addEventListener("resize", onResize);

    const loop = (now: number) => {
      if (!reducedMotion && isVisible && now - lastDraw >= 33) {
        lastDraw = now;
        drawFrame(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
}
