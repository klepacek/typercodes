"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

export function CustomNumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  ariaLabel,
  bgClass = "bg-[var(--bg-alt)]",
  className = "",
  autoFocus = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  ariaLabel: string;
  bgClass?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clamp = (n: number) => {
    let out = n;
    if (min !== undefined) out = Math.max(min, out);
    if (max !== undefined) out = Math.min(max, out);
    return out;
  };

  const commit = (raw: string) => {
    const cleaned = raw.trim();
    if (cleaned === "" || cleaned === "-") {
      setDraft(String(value));
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clamp(parsed);
    onChange(next);
    setDraft(String(next));
  };

  const nudge = (delta: number) => {
    const next = clamp(value + delta);
    onChange(next);
    setDraft(String(next));
  };

  const atMin = min !== undefined && value <= min;
  const atMax = max !== undefined && value >= max;

  return (
    <div
      className={`flex items-center rounded-lg ${bgClass} border border-[var(--sub-alt)]/70 focus-within:border-[var(--main)] focus-within:ring-1 focus-within:ring-[var(--main)]/35 transition-colors duration-150 overflow-hidden ${className}`}
    >
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        value={draft}
        onChange={(e) => {
          const val = e.target.value;
          if (!/^-?\d*$/.test(val)) return;
          setDraft(val);
          if (val !== "" && val !== "-") {
            const parsed = Number(val);
            if (Number.isFinite(parsed)) {
              const withinBounds =
                (min === undefined || parsed >= min) &&
                (max === undefined || parsed <= max);
              if (withinBounds) {
                onChange(parsed);
              }
            }
          }
        }}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            nudge(step);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            nudge(-step);
          }
        }}
        className="flex-1 min-w-0 bg-transparent text-[var(--text)] font-mono-code text-xs py-2 pl-3 pr-1 outline-none no-focus-ring tabular-nums"
      />
      {suffix && (
        <span className="text-[0.7rem] text-[var(--sub)] pr-2 select-none shrink-0">
          {suffix}
        </span>
      )}
      <div className="flex items-center border-l border-[var(--sub-alt)]/60 shrink-0">
        <button
          type="button"
          onClick={() => nudge(-step)}
          disabled={atMin}
          aria-label={`Decrease ${ariaLabel}`}
          className="px-2 py-2 text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--sub-alt)]/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer no-focus-ring"
        >
          <Minus size={12} strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => nudge(step)}
          disabled={atMax}
          aria-label={`Increase ${ariaLabel}`}
          className="px-2 py-2 text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--sub-alt)]/40 border-l border-[var(--sub-alt)]/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer no-focus-ring"
        >
          <Plus size={12} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
