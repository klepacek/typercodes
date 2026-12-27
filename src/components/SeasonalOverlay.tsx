"use client";

import { useEffect, useRef } from "react";
import { useApp } from "./AppContext";
import type { ActiveSeasonId } from "@/lib/types";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rot: number;
  vrot: number;
  color: string;
  kind: "dot" | "petal" | "heart" | "star";
}

function createParticles(season: ActiveSeasonId, w: number, h: number): Particle[] {
  const count =
    season === "christmas" ? 32 : season === "new-year" ? 28 : season === "spring" ? 22 : 24;

  const palette = ((): string[] => {
    switch (season) {
      case "christmas":
        return ["#e8f2fa", "#cfe3f5", "#ffffff"];
      case "new-year":
        return ["#f3cf7a", "#7ee8fa", "#e879f9", "#ffffff"];
      case "halloween":
        return ["#ff8c24", "#c084fc", "#f59e0b"];
      case "summer":
        return ["#fde047", "#ff9e5e", "#5eead4"];
      case "spring":
        return ["#f4a7b9", "#fbcfe8", "#fde2e4"];
      case "valentines":
        return ["#fb7185", "#f9a8d4", "#fda4af"];
    }
  })();

  return Array.from({ length: count }, () => {
    const color = palette[Math.floor(Math.random() * palette.length)]!;
    const phase = Math.random() * Math.PI * 2;
    if (season === "christmas") {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.35 + Math.random() * 0.65,
        size: 1.5 + Math.random() * 2.4,
        alpha: 0.16 + Math.random() * 0.2,
        phase,
        rot: 0,
        vrot: 0,
        color,
        kind: "dot",
      };
    }
    if (season === "new-year") {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.12,
        vy: -0.08 + Math.random() * 0.16,
        size: 1.4 + Math.random() * 2.2,
        alpha: 0.14 + Math.random() * 0.22,
        phase,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.015,
        color,
        kind: "star",
      };
    }
    if (season === "halloween") {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.22 + Math.random() * 0.45),
        size: 1.6 + Math.random() * 2.8,
        alpha: 0.14 + Math.random() * 0.2,
        phase,
        rot: 0,
        vrot: 0,
        color,
        kind: "dot",
      };
    }
    if (season === "summer") {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.2,
        vy: -(0.12 + Math.random() * 0.24),
        size: 2 + Math.random() * 3.4,
        alpha: 0.12 + Math.random() * 0.18,
        phase,
        rot: 0,
        vrot: 0,
        color,
        kind: "dot",
      };
    }
    if (season === "spring") {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: 0.28 + Math.random() * 0.42,
        vy: 0.35 + Math.random() * 0.55,
        size: 3 + Math.random() * 3,
        alpha: 0.16 + Math.random() * 0.18,
        phase,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.03,
        color,
        kind: "petal",
      };
    }
    // valentines
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(0.18 + Math.random() * 0.3),
      size: 2.6 + Math.random() * 2.8,
      alpha: 0.14 + Math.random() * 0.18,
      phase,
      rot: 0,
      vrot: 0,
      color,
      kind: Math.random() < 0.35 ? "heart" : "dot",
    };
  });
}

function drawHeart(ctx: CanvasRenderingContext2D, size: number) {
  const s = size * 0.6;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.7);
  ctx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 1.1, -s * 1.4, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 1.1, -s * 1.4, s * 1.4, -s * 0.2, 0, s * 0.7);
  ctx.closePath();
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, size: number) {
  const outer = size;
  const inner = size * 0.32;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function SeasonalOverlay() {
  const { siteSettings, isTypingActive } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const season = siteSettings.seasonal?.activeSeason ?? "none";
  const enabled = season !== "none" && Boolean(siteSettings.seasonal?.ambientEffects);

  useEffect(() => {
    if (!enabled || isTypingActive) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    let particles = createParticles(season, w, h);
    let raf = 0;
    let running = !document.hidden;

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      particles = createParticles(season, w, h);
    };

    const drawFrame = (now: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      const t = now * 0.001;

      for (const p of particles) {
        const sway =
          season === "christmas"
            ? Math.sin(t * 0.9 + p.phase) * 0.35
            : season === "spring"
            ? Math.sin(t * 1.1 + p.phase) * 0.4
            : Math.sin(t * 0.7 + p.phase) * 0.16;

        p.x += p.vx + sway;
        p.y += p.vy;
        p.rot += p.vrot;

        if (p.y > h + 14) {
          p.y = -14;
          p.x = Math.random() * w;
        } else if (p.y < -14) {
          p.y = h + 14;
          p.x = Math.random() * w;
        }
        if (p.x > w + 14) p.x = -14;
        else if (p.x < -14) p.x = w + 14;

        const twinkle =
          season === "new-year" || season === "summer"
            ? 0.55 + 0.45 * Math.sin(t * 2.1 + p.phase)
            : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0.06, p.alpha * twinkle);
        ctx.translate(p.x, p.y);
        if (p.rot) ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.kind === "petal") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.85, p.size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "heart") {
          drawHeart(ctx, p.size);
        } else if (p.kind === "star") {
          drawStar(ctx, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(drawFrame);
    };

    const onVisibilityChange = () => {
      running = !document.hidden;
      if (running) {
        raf = requestAnimationFrame(drawFrame);
      } else {
        cancelAnimationFrame(raf);
      }
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (running) {
      raf = requestAnimationFrame(drawFrame);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      ctx.clearRect(0, 0, w, h);
    };
  }, [enabled, season, isTypingActive]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-screen h-screen pointer-events-none z-0 transition-opacity duration-300 ${
        isTypingActive ? "opacity-0" : "opacity-100"
      }`}
    />
  );
}
