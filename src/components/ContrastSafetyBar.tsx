"use client";

import { useMemo } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useApp } from "./AppContext";
import { DEFAULT_CUSTOM_THEME } from "@/lib/types";

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0]! + clean[0]!, 16),
      parseInt(clean[1]! + clean[1]!, 16),
      parseInt(clean[2]! + clean[2]!, 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const chan = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function contrastRatio(hexA: string, hexB: string): number | null {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return null;
  const la = relLuminance(a);
  const lb = relLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function ContrastSafetyBar() {
  const { prefs, updatePrefs } = useApp();

  const lowContrast = useMemo(() => {
    if (prefs.themeMode !== "custom") return false;
    const c = prefs.customTheme;
    if (!c?.bg || !c?.text) return false;
    const textRatio = contrastRatio(c.bg, c.text);
    const mainRatio = c.main ? contrastRatio(c.bg, c.main) : 4.5;
    if (textRatio !== null && textRatio < 2.5) return true;
    if (mainRatio !== null && mainRatio < 2.0) return true;
    return false;
  }, [prefs.themeMode, prefs.customTheme]);

  if (!lowContrast) return null;

  return (
    <div
      role="alert"
      style={{
        backgroundColor: "#141418",
        color: "#f4f4f6",
        border: "1px solid #3f3f46",
      }}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-2rem)] max-w-xl rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle size={15} style={{ color: "#f59e0b" }} className="shrink-0" />
        <span className="truncate">
          Low contrast custom theme detected. Reset if text is hard to see.
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => updatePrefs({ themeMode: "preset", theme: "typer-dark" })}
          style={{ backgroundColor: "#a78bfa", color: "#141418" }}
          className="px-3 py-1.5 rounded-lg font-medium cursor-pointer hover:opacity-90"
        >
          Reset to Typer Dark
        </button>
        <button
          type="button"
          onClick={() => updatePrefs({ customTheme: DEFAULT_CUSTOM_THEME })}
          style={{ backgroundColor: "#27272f", color: "#f4f4f6" }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer hover:opacity-90"
        >
          <RotateCcw size={12} />
          <span>Reset colors</span>
        </button>
      </div>
    </div>
  );
}
