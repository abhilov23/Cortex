"use client";

import { useEffect, useRef } from "react";

const CELL_W = 8;
const CELL_H = 16;
const RAMPS = [" ", ".", ":", "-", "=", "+", "*", "#"];

export function AsciiField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const readPalette = () => {
      const styles = getComputedStyle(document.documentElement);
      return [
        styles.getPropertyValue("--color-glyph-1").trim() || "#dbe3f0",
        styles.getPropertyValue("--color-glyph-2").trim() || "#c3d2ec",
        styles.getPropertyValue("--color-glyph-3").trim() || "#97b7e8",
      ];
    };

    let glyphColors = readPalette();
    const monoFont =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--font-outlier")
        .trim() || "monospace";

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
      const t = reducedMotion ? 0 : timeMs * 0.00038;
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.font = `10px ${monoFont}`;
      ctx.textBaseline = "top";

      const cols = Math.ceil(size.width / CELL_W);
      const rows = Math.ceil(size.height / CELL_H);

      for (let r = 0; r < rows; r += 1) {
        const ny = r / Math.max(1, rows - 1);
        for (let c = 0; c < cols; c += 1) {
          const nx = c / Math.max(1, cols - 1);

          // Keep the left headline column crisp and clear; fade glyphs gently toward the right visual
          const leftFade = Math.max(0, Math.min(1, (nx - 0.34) / 0.36));
          if (leftFade <= 0.02) continue;

          const wave =
            Math.sin(nx * 8.5 - t * 2 + Math.cos(ny * 4.5 + t)) *
            Math.cos(ny * 6.5 - t);
          const band = Math.exp(-Math.pow((ny - 0.5) * 2.4, 2));
          const mask =
            Math.min(1, Math.max(0, (wave * 0.5 + 0.5) * band)) * leftFade;

          if (mask < 0.24) continue;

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
          ctx.globalAlpha = 0.55 * leftFade;
          ctx.fillStyle = glyphColors[colorIdx] ?? glyphColors[0]!;
          ctx.fillText(ch, c * CELL_W, r * CELL_H);
        }
      }
      ctx.globalAlpha = 1;
    };

    drawFrame(0);

    const onResize = () => {
      size = resize();
      drawFrame(performance.now());
    };

    const onThemeChange = () => {
      glyphColors = readPalette();
      drawFrame(performance.now());
    };

    const observer = new IntersectionObserver((entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);
    window.addEventListener("resize", onResize);
    window.addEventListener("cortex-theme-change", onThemeChange);

    const loop = (now: number) => {
      if (!reducedMotion && isVisible && now - lastDraw >= 40) {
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
      window.removeEventListener("cortex-theme-change", onThemeChange);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
}
