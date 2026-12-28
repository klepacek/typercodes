"use client";

import { useMemo, type CSSProperties } from "react";
import type { ActiveSeasonId } from "@/lib/types";
import { SEASON_MAP } from "@/lib/seasons";

export interface SeasonalBurstState {
  id: number;
  x: number;
  y: number;
  season: ActiveSeasonId;
}

const PARTICLE_COUNT = 30;

const GLYPHS: Record<ActiveSeasonId, readonly string[]> = {
  christmas: ["❄", "✦", "❅", "✧"],
  "new-year": ["✦", "✧", "★", "✴"],
  halloween: ["✦", "☾", "👻", "🦇"],
  summer: ["☀", "✦", "✺", "❋"],
  spring: ["✿", "❀", "✧", "❁"],
  valentines: ["♥", "♡", "❤", "✧"],
};

export function SeasonalBurst({ burst }: { burst: SeasonalBurstState | null }) {
  const particles = useMemo(() => {
    if (!burst) return [];

    const colors = SEASON_MAP[burst.season].confettiColors;
    const glyphs = GLYPHS[burst.season];

    return Array.from({ length: PARTICLE_COUNT }, (_, index) => {
      const angle = (index / PARTICLE_COUNT) * Math.PI * 2 + (index % 3) * 0.13;
      const distance = 48 + ((index * 37) % 115);
      const driftX = Math.cos(angle) * distance;
      const driftY = Math.sin(angle) * distance - 28 - (index % 4) * 8;

      return {
        key: `${burst.id}-${index}`,
        glyph: glyphs[index % glyphs.length]!,
        color: colors[index % colors.length]!,
        size: 10 + ((index * 7) % 9),
        dx: `${driftX.toFixed(1)}px`,
        dy: `${driftY.toFixed(1)}px`,
        delay: `${(index % 7) * 13}ms`,
        rotation: `${(index % 2 ? 1 : -1) * (90 + (index * 23) % 220)}deg`,
      };
    });
  }, [burst]);

  if (!burst) return null;

  return (
    <div
      key={burst.id}
      aria-hidden="true"
      className="fixed inset-0 z-[80] overflow-hidden pointer-events-none"
    >
      {particles.map((particle) => (
        <span
          key={particle.key}
          className="tc-seasonal-burst-particle absolute"
          style={{
            left: burst.x,
            top: burst.y,
            color: particle.color,
            fontSize: particle.size,
            animationDelay: particle.delay,
            "--tc-burst-x": particle.dx,
            "--tc-burst-y": particle.dy,
            "--tc-burst-rotation": particle.rotation,
          } as CSSProperties}
        >
          {particle.glyph}
        </span>
      ))}
    </div>
  );
}
