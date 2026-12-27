"use client";

import { useCallback, useRef, useState } from "react";

export function CustomSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
  ariaLabel,
  className = "",
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const clampAndSnap = useCallback(
    (raw: number) => {
      const clamped = Math.max(min, Math.min(max, raw));
      const snapped = Math.round((clamped - min) / step) * step + min;
      const decimals = step.toString().includes(".") ? step.toString().split(".")[1]!.length : 0;
      return Number(Math.max(min, Math.min(max, snapped)).toFixed(decimals));
    },
    [max, min, step]
  );

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || disabled) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onChange(clampAndSnap(min + ratio * (max - min)));
    },
    [clampAndSnap, disabled, max, min, onChange]
  );

  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!dragging || disabled) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        setDragging(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(clampAndSnap(value - step));
        } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(clampAndSnap(value + step));
        } else if (e.key === "Home") {
          e.preventDefault();
          onChange(min);
        } else if (e.key === "End") {
          e.preventDefault();
          onChange(max);
        }
      }}
      className={`group relative h-6 flex items-center select-none touch-none outline-none no-focus-ring focus-visible:ring-1 focus-visible:ring-[var(--main)] rounded-full ${
        disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
      } ${className}`}
    >
      <div className="relative w-full h-1.5 rounded-full bg-[var(--sub-alt)]">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--main)]"
          style={{ width: `${pct}%` }}
        />
        <span
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[var(--main)] ring-2 ring-[var(--bg)] shadow-sm transition-shadow duration-100 ${
            dragging ? "ring-2 ring-[var(--main)]/40" : "group-hover:ring-2 group-hover:ring-[var(--main)]/25"
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}
