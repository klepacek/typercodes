"use client";

import { useEffect, useRef } from "react";
import { useApp } from "./AppContext";
import { resolveEffectiveSeason } from "@/lib/seasons";
import type { ActiveSeasonId } from "@/lib/types";

type SpriteKind = "snowflake" | "ghost" | "bat" | "heart" | "flower" | "petal" | "sun" | "wave";

interface Sprite {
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
  kind: SpriteKind;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  len: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  targetY: number;
  vy: number;
  color: string;
  exploded: boolean;
  sparks: FireworkSpark[];
}

function pickEdgeX(w: number): number {
  if (Math.random() < 0.8) {
    return Math.random() < 0.5
      ? w * (0.03 + Math.random() * 0.2)
      : w * (0.77 + Math.random() * 0.2);
  }
  return w * (0.25 + Math.random() * 0.5);
}

function createSprites(season: ActiveSeasonId, w: number, h: number): Sprite[] {
  if (season === "christmas") {
    const colors = ["#e8f2fa", "#cfe3f5", "#ffffff"];
    return Array.from({ length: 7 }, () => ({
      x: pickEdgeX(w),
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.16,
      vy: 0.25 + Math.random() * 0.25,
      size: 6 + Math.random() * 4.5,
      alpha: 0.13 + Math.random() * 0.09,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.008,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      kind: "snowflake",
    }));
  }

  if (season === "halloween") {
    return Array.from({ length: 5 }, (_, idx) => {
      const isGhost = idx < 3;
      if (isGhost) {
        return {
          x: pickEdgeX(w),
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.12,
          vy: -(0.12 + Math.random() * 0.1),
          size: 11 + Math.random() * 5,
          alpha: 0.13 + Math.random() * 0.09,
          phase: Math.random() * Math.PI * 2,
          rot: 0,
          vrot: 0,
          color: idx % 2 === 0 ? "#ece6f8" : "#d9cff2",
          kind: "ghost",
        };
      }
      const goRight = idx % 2 === 0;
      return {
        x: pickEdgeX(w),
        y: Math.random() * h * 0.72,
        vx: (goRight ? 1 : -1) * (0.4 + Math.random() * 0.25),
        vy: (Math.random() - 0.5) * 0.08,
        size: 10 + Math.random() * 4,
        alpha: 0.14 + Math.random() * 0.08,
        phase: Math.random() * Math.PI * 2,
        rot: 0,
        vrot: 0,
        color: idx === 3 ? "#b78bfa" : "#ff8c24",
        kind: "bat",
      };
    });
  }

  if (season === "valentines") {
    const colors = ["#fb7185", "#f9a8d4", "#fda4af"];
    return Array.from({ length: 6 }, () => ({
      x: pickEdgeX(w),
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.1,
      vy: -(0.18 + Math.random() * 0.12),
      size: 7 + Math.random() * 5,
      alpha: 0.14 + Math.random() * 0.08,
      phase: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.25,
      vrot: (Math.random() - 0.5) * 0.005,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      kind: "heart",
    }));
  }

  if (season === "spring") {
    const colors = ["#f4a7b9", "#fbcfe8", "#ffe4e9"];
    return Array.from({ length: 7 }, (_, idx) => {
      const isFlower = idx < 4;
      return {
        x: pickEdgeX(w),
        y: Math.random() * h,
        vx: 0.18 + Math.random() * 0.14,
        vy: 0.2 + Math.random() * 0.16,
        size: isFlower ? 7 + Math.random() * 3.5 : 5 + Math.random() * 3,
        alpha: 0.14 + Math.random() * 0.08,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * (isFlower ? 0.01 : 0.02),
        color: colors[Math.floor(Math.random() * colors.length)]!,
        kind: isFlower ? "flower" : "petal",
      };
    });
  }

  if (season === "summer") {
    return Array.from({ length: 5 }, (_, idx) => {
      const isSun = idx < 3;
      return {
        x: pickEdgeX(w),
        y: isSun ? h * (0.12 + Math.random() * 0.55) : h * (0.62 + Math.random() * 0.24),
        vx: isSun ? (Math.random() - 0.5) * 0.08 : 0.18 + Math.random() * 0.14,
        vy: isSun ? (Math.random() - 0.5) * 0.06 : 0,
        size: isSun ? 8 + Math.random() * 4 : 13 + Math.random() * 5,
        alpha: 0.13 + Math.random() * 0.07,
        phase: Math.random() * Math.PI * 2,
        rot: isSun ? Math.random() * Math.PI * 2 : 0,
        vrot: isSun ? 0.004 : 0,
        color: isSun
          ? idx % 2 === 0 ? "#fde047" : "#ff9e5e"
          : idx % 2 === 0 ? "#2dd4bf" : "#7dd3fc",
        kind: isSun ? "sun" : "wave",
      };
    });
  }

  return [];
}

function drawSnowflake(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    // Symmetric V-branches along arm
    const b1 = r * 0.52;
    const b2 = r * 0.76;
    ctx.moveTo(0, -b1);
    ctx.lineTo(-r * 0.26, -(b1 + r * 0.22));
    ctx.moveTo(0, -b1);
    ctx.lineTo(r * 0.26, -(b1 + r * 0.22));
    ctx.moveTo(0, -b2);
    ctx.lineTo(-r * 0.18, -(b2 + r * 0.16));
    ctx.moveTo(0, -b2);
    ctx.lineTo(r * 0.18, -(b2 + r * 0.16));
    ctx.stroke();
    ctx.restore();
  }
}

function drawGhost(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -s * 0.2, s * 0.65, Math.PI, 0, false);
  ctx.lineTo(s * 0.65, s * 0.58);
  // 3 soft scalloped waves at bottom
  ctx.quadraticCurveTo(s * 0.44, s * 0.36, s * 0.22, s * 0.58);
  ctx.quadraticCurveTo(0, s * 0.36, -s * 0.22, s * 0.58);
  ctx.quadraticCurveTo(-s * 0.44, s * 0.36, -s * 0.65, s * 0.58);
  ctx.closePath();
  ctx.fill();

  // Subtle dark oval eyes
  ctx.fillStyle = "rgba(18, 14, 29, 0.75)";
  ctx.beginPath();
  ctx.ellipse(-s * 0.22, -s * 0.2, s * 0.11, s * 0.15, 0, 0, Math.PI * 2);
  ctx.ellipse(s * 0.22, -s * 0.2, s * 0.11, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBat(ctx: CanvasRenderingContext2D, s: number, flap: number, color: string) {
  ctx.fillStyle = color;
  const wingLift = flap * s * 0.38;
  // Body + ears
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.22, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.2);
  ctx.lineTo(-s * 0.24, -s * 0.48);
  ctx.lineTo(-s * 0.02, -s * 0.26);
  ctx.moveTo(s * 0.16, -s * 0.2);
  ctx.lineTo(s * 0.24, -s * 0.48);
  ctx.lineTo(s * 0.02, -s * 0.26);
  ctx.fill();
  // Left wing
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(-s * 0.7, -s * 0.6 - wingLift, -s * 1.15, -s * 0.08 - wingLift);
  ctx.quadraticCurveTo(-s * 0.78, s * 0.05 - wingLift * 0.4, -s * 0.52, s * 0.22);
  ctx.quadraticCurveTo(-s * 0.34, s * 0.05, -s * 0.14, s * 0.16);
  ctx.closePath();
  ctx.fill();
  // Right wing
  ctx.beginPath();
  ctx.moveTo(s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(s * 0.7, -s * 0.6 - wingLift, s * 1.15, -s * 0.08 - wingLift);
  ctx.quadraticCurveTo(s * 0.78, s * 0.05 - wingLift * 0.4, s * 0.52, s * 0.22);
  ctx.quadraticCurveTo(s * 0.34, s * 0.05, s * 0.14, s * 0.16);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, size: number, color: string) {
  ctx.fillStyle = color;
  const s = size * 0.72;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.45, -s * 0.1, -s * 1.15, -s * 1.35, 0, -s * 0.38);
  ctx.bezierCurveTo(s * 1.15, -s * 1.35, s * 1.45, -s * 0.1, 0, s * 0.85);
  ctx.closePath();
  ctx.fill();
}

function drawFlower(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.56, s * 0.32, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.8);
  ctx.quadraticCurveTo(s * 0.65, -s * 0.15, 0, s * 0.8);
  ctx.quadraticCurveTo(-s * 0.65, -s * 0.15, 0, -s * 0.8);
  ctx.closePath();
  ctx.fill();
}

function drawSun(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.68, Math.sin(angle) * r * 0.68);
    ctx.lineTo(Math.cos(angle) * r * 1.0, Math.sin(angle) * r * 1.0);
    ctx.stroke();
  }
}

function drawWave(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const dy of [-3, 3]) {
    ctx.beginPath();
    ctx.moveTo(-s, dy);
    ctx.quadraticCurveTo(-s * 0.5, dy - 4.2, 0, dy);
    ctx.quadraticCurveTo(s * 0.5, dy + 4.2, s, dy);
    ctx.stroke();
  }
}

const FIREWORK_COLORS = ["#f3cf7a", "#7ee8fa", "#e879f9", "#ffffff"];

function spawnRocket(w: number, h: number): FireworkRocket {
  const onLeft = Math.random() < 0.5;
  return {
    x: onLeft
      ? w * (0.06 + Math.random() * 0.18)
      : w * (0.76 + Math.random() * 0.18),
    y: h + 10,
    targetY: h * (0.16 + Math.random() * 0.34),
    vy: -(3.6 + Math.random() * 1.6),
    color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)]!,
    exploded: false,
    sparks: [],
  };
}

export function SeasonalOverlay() {
  const { siteSettings, prefs, isTypingActive } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const season = resolveEffectiveSeason(siteSettings.seasonal);
  const enabled =
    season !== "none" &&
    Boolean(siteSettings.seasonal?.ambientEffects) &&
    prefs.seasonalEffects !== false;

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
    let sprites = createSprites(season, w, h);
    let rockets: FireworkRocket[] = season === "new-year" ? [spawnRocket(w, h)] : [];
    let nextLaunchAt = performance.now() + 900;
    let raf = 0;
    let running = !document.hidden;

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      sprites = createSprites(season, w, h);
    };

    const drawFrame = (now: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      const t = now * 0.001;

      if (season === "new-year") {
        if (rockets.length < 1 && now >= nextLaunchAt) {
          rockets.push(spawnRocket(w, h));
          nextLaunchAt = now + 3200 + Math.random() * 1800;
        }
        rockets = rockets.filter((rocket) => {
          if (!rocket.exploded) {
            rocket.y += rocket.vy;
            ctx.save();
            ctx.strokeStyle = rocket.color;
            ctx.globalAlpha = 0.22;
            ctx.lineWidth = 1.8;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(rocket.x, rocket.y);
            ctx.lineTo(rocket.x, rocket.y + 16);
            ctx.stroke();
            ctx.restore();
            if (rocket.y <= rocket.targetY) {
              rocket.exploded = true;
              const sparkCount = 10 + Math.floor(Math.random() * 4);
              rocket.sparks = Array.from({ length: sparkCount }, (_, idx) => {
                const angle = (idx / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
                const speed = 1.2 + Math.random() * 1.6;
                return {
                  x: rocket.x,
                  y: rocket.y,
                  vx: Math.cos(angle) * speed,
                  vy: Math.sin(angle) * speed,
                  life: 0,
                  maxLife: 44 + Math.random() * 22,
                  color: rocket.color,
                  len: 4 + Math.random() * 4,
                };
              });
            }
            return true;
          }

          rocket.sparks = rocket.sparks.filter((sp) => {
            sp.life += 1;
            if (sp.life >= sp.maxLife) return false;
            const prevX = sp.x;
            const prevY = sp.y;
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.vx *= 0.965;
            sp.vy = sp.vy * 0.965 + 0.03;
            const alpha = (1 - sp.life / sp.maxLife) * 0.26;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = 1.8;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(sp.x, sp.y);
            ctx.stroke();
            ctx.restore();
            return true;
          });
          return rocket.sparks.length > 0;
        });
      } else {
        for (const p of sprites) {
          const sway =
            p.kind === "snowflake"
              ? Math.sin(t * 0.85 + p.phase) * 0.42
              : p.kind === "ghost"
              ? Math.sin(t * 1.1 + p.phase) * 0.3
              : p.kind === "heart"
              ? Math.sin(t * 1.2 + p.phase) * 0.32
              : p.kind === "flower" || p.kind === "petal"
              ? Math.sin(t * 1.0 + p.phase) * 0.42
              : p.kind === "bat"
              ? 0
              : Math.sin(t * 0.65 + p.phase) * 0.14;

          p.x += p.vx + sway;
          p.y += p.vy + (p.kind === "bat" ? Math.sin(t * 3.5 + p.phase) * 0.25 : 0);
          p.rot += p.vrot;

          if (p.y > h + 24) {
            p.y = -24;
            p.x = Math.random() * w;
          } else if (p.y < -24) {
            p.y = h + 24;
            p.x = Math.random() * w;
          }
          if (p.x > w + 28) p.x = -28;
          else if (p.x < -28) p.x = w + 28;

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          if (p.rot) ctx.rotate(p.rot);

          switch (p.kind) {
            case "snowflake":
              drawSnowflake(ctx, p.size, p.color);
              break;
            case "ghost":
              drawGhost(ctx, p.size, p.color);
              break;
            case "bat":
              drawBat(ctx, p.size, Math.sin(t * 5 + p.phase), p.color);
              break;
            case "heart":
              drawHeart(ctx, p.size, p.color);
              break;
            case "flower":
              drawFlower(ctx, p.size, p.color);
              break;
            case "petal":
              drawPetal(ctx, p.size, p.color);
              break;
            case "sun":
              drawSun(ctx, p.size, p.color);
              break;
            case "wave":
              drawWave(ctx, p.size, p.color);
              break;
          }
          ctx.restore();
        }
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
      style={{
        maskImage:
          "radial-gradient(ellipse 46% 38% at 50% 46%, transparent 0%, transparent 55%, rgba(0, 0, 0, 0.45) 82%, black 100%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 46% 38% at 50% 46%, transparent 0%, transparent 55%, rgba(0, 0, 0, 0.45) 82%, black 100%)",
      }}
      className={`fixed inset-0 w-screen h-screen pointer-events-none z-0 transition-opacity duration-300 ${
        isTypingActive ? "opacity-0" : "opacity-100"
      }`}
    />
  );
}
