"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ActiveSeasonId } from "@/lib/types";
import { SEASON_MAP } from "@/lib/seasons";
import {
  drawBat,
  drawFlower,
  drawGhost,
  drawHeart,
  drawPetal,
  drawSnowflake,
  drawSpark,
  drawSun,
  drawWave,
  type SeasonalSpriteKind,
} from "@/lib/seasonalSprites";

export interface SeasonalBurstState {
  id: number;
  x: number;
  y: number;
  season: ActiveSeasonId;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  phase: number;
  life: number;
  maxLife: number;
  color: string;
  kind: SeasonalSpriteKind;
}

const PARTICLE_COUNT = 30;
const SEASON_KINDS: Record<ActiveSeasonId, readonly SeasonalSpriteKind[]> = {
  christmas: ["snowflake"],
  "new-year": ["spark"],
  halloween: ["ghost", "bat"],
  summer: ["sun", "wave"],
  spring: ["flower", "petal"],
  valentines: ["heart"],
};

function spawnBurst(burst: SeasonalBurstState): BurstParticle[] {
  const colors = SEASON_MAP[burst.season].confettiColors;
  const kinds = SEASON_KINDS[burst.season];
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const kind = kinds[i % kinds.length]!;
    // Outward confetti fountain cone angled gently down/right from top-left logo
    const baseAngle = -Math.PI * 0.25 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = 3.2 + Math.random() * 6.4;
    return {
      x: burst.x,
      y: burst.y,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed - (1.8 + Math.random() * 2.2),
      size:
        kind === "ghost" || kind === "wave"
          ? 8 + Math.random() * 5
          : kind === "bat"
          ? 7 + Math.random() * 4
          : 6 + Math.random() * 5,
      rot: kind === "ghost" || kind === "wave" || kind === "bat" ? 0 : Math.random() * Math.PI * 2,
      vrot: kind === "ghost" || kind === "wave" || kind === "bat" ? 0 : (Math.random() - 0.5) * 0.16,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: 1050 + Math.random() * 420,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      kind,
    };
  });
}

function drawSprite(ctx: CanvasRenderingContext2D, p: BurstParticle, tSec: number) {
  switch (p.kind) {
    case "snowflake":
      drawSnowflake(ctx, p.size, p.color);
      break;
    case "ghost":
      drawGhost(ctx, p.size, p.color);
      break;
    case "bat":
      drawBat(ctx, p.size, Math.sin(tSec * 14 + p.phase), p.color);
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
    case "spark":
      drawSpark(ctx, p.size, p.color);
      break;
  }
}

export function SeasonalBurst({ burst }: { burst: SeasonalBurstState | null }) {
  const [mounted, setMounted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<BurstParticle[]>([]);
  const rafRef = useRef<number>(0);
  const lastTsRef = useRef<number | null>(null);
  const lastBurstIdRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mounted || !burst || burst.id === lastBurstIdRef.current) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    lastBurstIdRef.current = burst.id;
    particlesRef.current.push(...spawnBurst(burst));
    // Cap particle pool on rapid spam clicks
    if (particlesRef.current.length > 180) {
      particlesRef.current = particlesRef.current.slice(-180);
    }

    if (rafRef.current) return;

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = 0;
        return;
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafRef.current = 0;
        return;
      }

      if (lastTsRef.current === null) lastTsRef.current = now;
      const dtMs = Math.min(50, now - lastTsRef.current);
      lastTsRef.current = now;
      const dtScale = dtMs / 16.667;
      const tSec = now / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const alive: BurstParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += dtMs;
        if (p.life >= p.maxLife) continue;
        p.vx *= Math.pow(0.975, dtScale);
        p.vy += 0.22 * dtScale;
        p.x += (p.vx + Math.sin(tSec * 5 + p.phase) * 0.25) * dtScale;
        p.y += p.vy * dtScale;
        p.rot += p.vrot * dtScale;

        const progress = p.life / p.maxLife;
        const alpha = progress < 0.15 ? progress / 0.15 : Math.pow(1 - progress, 1.4);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        drawSprite(ctx, p, tSec);
        ctx.restore();
        alive.push(p);
      }
      particlesRef.current = alive;

      if (alive.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, vw, vh);
        lastTsRef.current = null;
        rafRef.current = 0;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [burst, mounted]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen z-[80] pointer-events-none"
    />,
    document.body
  );
}
