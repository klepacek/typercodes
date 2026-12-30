"use client";

import { useState } from "react";
import { LifeBuoy } from "lucide-react";
import { useApp } from "./AppContext";

export interface WpmBucket {
  label: string;
  count: number;
}

export function AboutStatsChart({
  buckets,
  totalResults,
}: {
  buckets: WpmBucket[];
  totalResults: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  // Build 3 clean Y-axis ticks matching Monkeytype's minimal grid
  const yMax = maxCount <= 3 ? 3 : Math.ceil(maxCount / 3) * 3;
  const yTicks = [yMax, Math.round((yMax * 2) / 3), Math.round(yMax / 3), 0];

  const hovered = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div className="w-full flex flex-col gap-2 select-none">
      <div className="relative flex items-start gap-3 pt-4">
        {/* Rotated Y-axis label */}
        <div className="flex items-center justify-center w-4 h-[174px] shrink-0">
          <span className="-rotate-90 text-[0.7rem] text-[var(--sub)] whitespace-nowrap">
            Tests
          </span>
        </div>

        {/* Y-axis numeric ticks — flush with 174px bar grid */}
        <div className="flex flex-col justify-between text-right text-[0.68rem] text-[var(--sub)] tabular-nums pr-1 h-[174px] shrink-0">
          {yTicks.map((t, i) => (
            <span key={i} className="leading-none">
              {t}
            </span>
          ))}
        </div>

        {/* Chart area */}
        <div className="relative flex-1 min-w-0">
          {/* Hover tooltip */}
          {hovered && hoveredIdx !== null && (
            <div
              className="pointer-events-none absolute -top-3 z-20 -translate-x-1/2 px-2.5 py-1.5 rounded-md bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-[var(--text)] text-[0.7rem] whitespace-nowrap tc-tooltip-in"
              style={{
                left: `${((hoveredIdx + 0.5) / buckets.length) * 100}%`,
              }}
            >
              <div className="font-semibold text-[var(--main)]">{hovered.label} wpm</div>
              <div>
                {hovered.count} test{hovered.count === 1 ? "" : "s"}
                {totalResults > 0
                  ? ` (${((hovered.count / totalResults) * 100).toFixed(1)}%)`
                  : ""}
              </div>
            </div>
          )}

          {/* Grid + Bars — exact equal-width CSS Grid columns */}
          <div
            className="relative h-[174px] w-full grid items-end gap-1 sm:gap-1.5"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {/* Horizontal grid lines */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {yTicks.map((_, i) => (
                <div
                  key={i}
                  className="w-full h-px bg-[var(--sub-alt)]/45"
                />
              ))}
            </div>

            {buckets.map((b, idx) => {
              const heightPct = totalResults > 0 && b.count > 0
                ? Math.max(3, (b.count / yMax) * 100)
                : 0;
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={b.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative z-10 min-w-0 h-full flex items-end cursor-default"
                >
                  <div
                    className="w-full rounded-t-[2px] tc-bar-grow transition-[opacity,filter] duration-150"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: "var(--main)",
                      opacity: hoveredIdx === null ? 0.92 : isHovered ? 1 : 0.45,
                      animationDelay: `${idx * 18}ms`,
                      minHeight: b.count > 0 ? "3px" : "1px",
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Angled X-axis labels — anchored directly under each column center */}
          <div
            className="w-full grid gap-1 sm:gap-1.5 h-14"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((b, idx) => (
              <div key={b.label} className="relative min-w-0 h-full">
                <span
                  className={`absolute top-2 right-1/2 origin-top-right -rotate-[35deg] text-[0.6rem] sm:text-[0.64rem] tabular-nums whitespace-nowrap transition-colors duration-100 ${
                    hoveredIdx === idx ? "text-[var(--text)]" : "text-[var(--sub)]"
                  } ${idx % 2 === 1 ? "hidden sm:block" : "block"}`}
                >
                  {b.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom-right Monkeytype-style caption with clean clearance */}
      <div className="mt-2 text-right text-[0.72rem] text-[var(--sub)] leading-snug">
        <div>distribution of typing results (wpm)</div>
        <div className="tabular-nums">
          {totalResults.toLocaleString()} total result{totalResults === 1 ? "" : "s"}
        </div>
      </div>
    </div>
  );
}

export function SupportSection() {
  const { setSupportOpen } = useApp();

  return (
    <section id="support" className="flex flex-col gap-4 scroll-mt-10">
      <div className="flex items-center gap-2.5 text-[var(--sub)]">
        <LifeBuoy size={22} strokeWidth={2} />
        <h2 className="text-[1.75rem] font-normal tracking-tight">support</h2>
      </div>

      <p className="text-sm text-[var(--text)]/90 leading-relaxed">
        Thanks to everyone who has tried, shared, and supported this project. typer.codes is free
        and built independently — your feedback, stars, and support help keep it growing.
      </p>

      <button
        type="button"
        onClick={() => setSupportOpen(true)}
        className="tc-mt-btn w-full py-6 text-sm rounded-xl"
      >
        <LifeBuoy size={16} strokeWidth={2.2} />
        <span>support</span>
      </button>
    </section>
  );
}
