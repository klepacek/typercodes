"use client";

import { useEffect, useState } from "react";
import { Check, Copy, LifeBuoy, Mail, Star, X } from "lucide-react";

function GithubIcon({ size = 15, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.69-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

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
      <div className="relative flex items-stretch gap-3 pt-4">
        {/* Rotated Y-axis label */}
        <div className="flex items-center justify-center w-4 shrink-0">
          <span className="-rotate-90 text-[0.7rem] text-[var(--sub)] tracking-wide whitespace-nowrap">
            Tests
          </span>
        </div>

        {/* Y-axis numeric ticks */}
        <div className="flex flex-col justify-between text-right text-[0.68rem] text-[var(--sub)] tabular-nums pr-1 pb-9 h-[210px] shrink-0">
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
              className="pointer-events-none absolute -top-3 z-20 px-2.5 py-1.5 rounded-md bg-[#18191b] text-[var(--text)] text-[0.7rem] shadow-lg whitespace-nowrap tc-tooltip-in"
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

          {/* Grid + Bars */}
          <div className="relative h-[174px] w-full flex items-end gap-[3px] sm:gap-[5px]">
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
                  className="relative z-10 flex-1 h-full flex items-end cursor-default group"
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

          {/* Angled X-axis labels */}
          <div className="flex items-start gap-[3px] sm:gap-[5px] h-9 pt-2">
            {buckets.map((b, idx) => (
              <div key={b.label} className="flex-1 flex justify-center overflow-visible">
                <span
                  className={`text-[0.6rem] sm:text-[0.64rem] tabular-nums whitespace-nowrap origin-top-right -rotate-[28deg] translate-y-0.5 transition-colors duration-100 ${
                    hoveredIdx === idx ? "text-[var(--text)]" : "text-[var(--sub)]"
                  } ${idx % 2 === 1 ? "hidden sm:inline-block" : "inline-block"}`}
                >
                  {b.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom-right Monkeytype-style caption */}
      <div className="text-right text-[0.72rem] text-[var(--sub)] leading-snug">
        <div>distribution of typing results (wpm)</div>
        <div className="tabular-nums">
          {totalResults.toLocaleString()} total result{totalResults === 1 ? "" : "s"}
        </div>
      </div>
    </div>
  );
}

export function SupportSection() {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);

  const closeModal = () => {
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 140);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("https://typercodes.klepacek.workers.dev");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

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
        onClick={() => setOpen(true)}
        className="tc-mt-btn w-full py-6 text-sm rounded-xl"
      >
        <LifeBuoy size={16} strokeWidth={2.2} />
        <span>support</span>
      </button>

      {open && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 backdrop-blur-[2px] ${
            closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
          }`}
          onMouseDown={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Support typer.codes"
            className={`w-full max-w-md rounded-2xl bg-[var(--bg)] shadow-2xl p-6 flex flex-col gap-4 ${
              closing ? "tc-modal-panel-out" : "tc-modal-panel"
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[var(--main)]">
                <LifeBuoy size={18} />
                <h3 className="text-base font-medium">support typer.codes</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close support dialog"
                className="p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-[var(--sub)] leading-relaxed">
              Every star, bug report, and share helps typer.codes reach more developers.
            </p>

            <div className="flex flex-col gap-2.5">
              <a
                href="https://github.com/klepacek/typercodes"
                target="_blank"
                rel="noreferrer"
                className="tc-mt-btn w-full py-3.5 justify-between px-4"
              >
                <span className="flex items-center gap-2.5">
                  <Star size={15} />
                  <span>star on github</span>
                </span>
                <GithubIcon size={14} className="opacity-65" />
              </a>

              <a
                href="mailto:vojtechklep@gmail.com?subject=Supporting%20typer.codes"
                className="tc-mt-btn w-full py-3.5 justify-between px-4"
              >
                <span className="flex items-center gap-2.5">
                  <Mail size={15} />
                  <span>sponsor / get in touch</span>
                </span>
                <span className="text-[0.7rem] opacity-65">vojtechklep@gmail.com</span>
              </a>

              <button
                type="button"
                onClick={handleCopy}
                className="tc-mt-btn w-full py-3.5 justify-between px-4"
              >
                <span className="flex items-center gap-2.5">
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? "link copied!" : "copy share link"}</span>
                </span>
                <span className="text-[0.7rem] opacity-65">typercodes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
