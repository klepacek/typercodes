"use client";

import { useEffect, useRef, useState } from "react";

const QUICK_SWATCHES = [
  "#58c9a5",
  "#7eb6e6",
  "#a7cf8c",
  "#d9b56c",
  "#e06370",
  "#e6eaef",
  "#66707c",
  "#24272b",
];

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { h: 46, s: 0.9, v: 0.89 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function CustomColorPicker({
  label,
  value,
  draftValue,
  onChange,
  inline = false,
  onDragStart,
  studioTone = false,
}: {
  label: string;
  value: string;
  draftValue: string;
  onChange: (hex: string) => void;
  inline?: boolean;
  onDragStart?: () => void;
  studioTone?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const wrapRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const svDragging = useRef(false);
  const hueDragging = useRef(false);

  useEffect(() => {
    if (!svDragging.current && !hueDragging.current) {
      setHsv(hexToHsv(value));
    }
  }, [value]);

  useEffect(() => {
    if (inline || !open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [inline, open]);

  const updateSv = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = { h: hsv.h, s, v };
    setHsv(next);
    onChange(hsvToHex(next.h, next.s, next.v));
  };

  const updateHue = (clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const next = { h: ratio * 359.9, s: hsv.s, v: hsv.v };
    setHsv(next);
    onChange(hsvToHex(next.h, next.s, next.v));
  };

  const surfaceCls = studioTone
    ? "bg-[#1c1e24] border-[#2c2f38] focus-within:border-[#f3f4f6]"
    : "bg-[var(--bg)] border-[var(--sub-alt)] focus-within:border-[var(--main)]";
  const inputCls = studioTone
    ? "bg-transparent text-[#f3f4f6] font-mono-code text-xs w-full outline-none no-focus-ring"
    : "bg-transparent text-[var(--text)] font-mono-code text-xs w-full outline-none no-focus-ring";
  const labelCls = studioTone ? "text-[#9ca3af]" : "text-[var(--sub)]";

  const controls = (
    <>
      {/* Saturation / Value square */}
      <div
        ref={svRef}
        onPointerDown={(e) => {
          onDragStart?.();
          e.currentTarget.setPointerCapture(e.pointerId);
          svDragging.current = true;
          updateSv(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!svDragging.current) return;
          updateSv(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          svDragging.current = false;
        }}
        onPointerCancel={() => {
          svDragging.current = false;
        }}
        style={{
          backgroundColor: `hsl(${hsv.h} 100% 50%)`,
          backgroundImage:
            "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
        }}
        className="relative w-full h-32 rounded-lg cursor-crosshair select-none touch-none overflow-hidden"
      >
        <span
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow"
        />
      </div>

      {/* Hue bar */}
      <div
        ref={hueRef}
        onPointerDown={(e) => {
          onDragStart?.();
          e.currentTarget.setPointerCapture(e.pointerId);
          hueDragging.current = true;
          updateHue(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!hueDragging.current) return;
          updateHue(e.clientX);
        }}
        onPointerUp={() => {
          hueDragging.current = false;
        }}
        onPointerCancel={() => {
          hueDragging.current = false;
        }}
        style={{
          background:
            "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
        className="relative w-full h-3 rounded-full cursor-pointer select-none touch-none"
      >
        <span
          style={{ left: `${(hsv.h / 360) * 100}%` }}
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow bg-transparent"
        />
      </div>
    </>
  );

  if (inline) {
    return (
      <div ref={wrapRef} className="flex flex-col gap-2.5 text-xs">
        {controls}
        <div className={`flex items-center gap-2 rounded-lg px-2 py-1.5 border transition-colors ${surfaceCls}`}>
          <span
            aria-hidden="true"
            style={{ backgroundColor: value }}
            className="w-6 h-6 rounded-md border border-white/15 shrink-0"
          />
          <input
            type="text"
            maxLength={7}
            aria-label={`${label} hex value`}
            value={draftValue}
            onChange={(e) => onChange(e.target.value)}
            className={inputCls}
          />
        </div>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative flex flex-col gap-1.5 text-xs">
      <span className={labelCls}>{label}</span>
      <div className={`flex items-center gap-2 rounded-lg px-2 py-1.5 border transition-colors ${surfaceCls}`}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`Pick ${label} color`}
          style={{ backgroundColor: value }}
          className="w-6 h-6 rounded-md border border-white/15 cursor-pointer shrink-0 transition-transform active:scale-95"
        />
        <input
          type="text"
          maxLength={7}
          aria-label={`${label} hex value`}
          value={draftValue}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={`${label} color picker`}
          className={`absolute left-0 top-[calc(100%+6px)] z-40 w-[212px] rounded-xl border p-3 shadow-md flex flex-col gap-3 ${
            studioTone
              ? "bg-[#141519] border-[#2c2f38]"
              : "bg-[var(--bg)] border-[var(--sub-alt)]/70"
          }`}
        >
          {controls}

          {/* Quick swatches */}
          <div className="flex items-center justify-between gap-1">
            {QUICK_SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                onClick={() => onChange(sw)}
                aria-label={`Select ${sw}`}
                style={{ backgroundColor: sw }}
                className="w-5 h-5 rounded border border-white/15 cursor-pointer hover:ring-1 hover:ring-[var(--main)] transition-shadow"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
