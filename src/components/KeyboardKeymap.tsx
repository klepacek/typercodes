"use client";

import { useEffect, useState } from "react";
import type { KeymapMode } from "@/lib/types";

interface KeyDef {
  id: string;
  label: string;
  shiftLabel?: string;
  width?: number; // flex-grow factor
  match?: string[];
}

const KEY_ROWS: KeyDef[][] = [
  [
    { id: "`", label: "`", shiftLabel: "~" },
    { id: "1", label: "1", shiftLabel: "!" },
    { id: "2", label: "2", shiftLabel: "@" },
    { id: "3", label: "3", shiftLabel: "#" },
    { id: "4", label: "4", shiftLabel: "$" },
    { id: "5", label: "5", shiftLabel: "%" },
    { id: "6", label: "6", shiftLabel: "^" },
    { id: "7", label: "7", shiftLabel: "&" },
    { id: "8", label: "8", shiftLabel: "*" },
    { id: "9", label: "9", shiftLabel: "(" },
    { id: "0", label: "0", shiftLabel: ")" },
    { id: "-", label: "-", shiftLabel: "_" },
    { id: "=", label: "=", shiftLabel: "+" },
    { id: "backspace", label: "⌫", width: 1.55 },
  ],
  [
    { id: "tab", label: "tab", width: 1.35 },
    { id: "q", label: "q" },
    { id: "w", label: "w" },
    { id: "e", label: "e" },
    { id: "r", label: "r" },
    { id: "t", label: "t" },
    { id: "y", label: "y" },
    { id: "u", label: "u" },
    { id: "i", label: "i" },
    { id: "o", label: "o" },
    { id: "p", label: "p" },
    { id: "[", label: "[", shiftLabel: "{" },
    { id: "]", label: "]", shiftLabel: "}" },
    { id: "\\", label: "\\", shiftLabel: "|", width: 1.2 },
  ],
  [
    { id: "caps", label: "caps", width: 1.6 },
    { id: "a", label: "a" },
    { id: "s", label: "s" },
    { id: "d", label: "d" },
    { id: "f", label: "f" },
    { id: "g", label: "g" },
    { id: "h", label: "h" },
    { id: "j", label: "j" },
    { id: "k", label: "k" },
    { id: "l", label: "l" },
    { id: ";", label: ";", shiftLabel: ":" },
    { id: "'", label: "'", shiftLabel: '"' },
    { id: "enter", label: "↵", width: 1.85 },
  ],
  [
    { id: "shift-l", label: "shift", width: 2.05, match: ["shift"] },
    { id: "z", label: "z" },
    { id: "x", label: "x" },
    { id: "c", label: "c" },
    { id: "v", label: "v" },
    { id: "b", label: "b" },
    { id: "n", label: "n" },
    { id: "m", label: "m" },
    { id: ",", label: ",", shiftLabel: "<" },
    { id: ".", label: ".", shiftLabel: ">" },
    { id: "/", label: "/", shiftLabel: "?" },
    { id: "shift-r", label: "shift", width: 2.25, match: ["shift"] },
  ],
  [
    { id: "space", label: "space", width: 6 },
  ],
];

const SHIFT_MAP: Record<string, string> = {
  "~": "`",
  "!": "1",
  "@": "2",
  "#": "3",
  "$": "4",
  "%": "5",
  "^": "6",
  "&": "7",
  "*": "8",
  "(": "9",
  ")": "0",
  "_": "-",
  "+": "=",
  "{": "[",
  "}": "]",
  "|": "\\",
  ":": ";",
  '"': "'",
  "<": ",",
  ">": ".",
  "?": "/",
};

function resolveTargetKeys(ch: string): Set<string> {
  const out = new Set<string>();
  if (!ch) return out;
  if (ch === " ") {
    out.add("space");
    return out;
  }
  if (ch === "\n") {
    out.add("enter");
    return out;
  }
  if (ch === "\t") {
    out.add("tab");
    return out;
  }
  if (SHIFT_MAP[ch]) {
    out.add(SHIFT_MAP[ch]!);
    out.add("shift");
    return out;
  }
  const lower = ch.toLowerCase();
  if (lower !== ch && /[a-z]/.test(lower)) {
    out.add(lower);
    out.add("shift");
    return out;
  }
  out.add(lower);
  return out;
}

export interface LastPressedKey {
  key: string;
  error: boolean;
  seq: number;
}

export function KeyboardKeymap({
  mode,
  nextChar,
  lastPressed,
}: {
  mode: KeymapMode;
  nextChar: string;
  lastPressed: LastPressedKey | null;
}) {
  const [flash, setFlash] = useState<{ keys: Set<string>; error: boolean } | null>(null);

  useEffect(() => {
    if (mode !== "react" || !lastPressed) return;
    const keys = resolveTargetKeys(
      lastPressed.key === "Backspace"
        ? "backspace"
        : lastPressed.key === "Enter"
        ? "\n"
        : lastPressed.key
    );
    if (lastPressed.key === "Backspace") {
      keys.clear();
      keys.add("backspace");
    }
    setFlash({ keys, error: lastPressed.error });
    const t = window.setTimeout(() => setFlash(null), 160);
    return () => window.clearTimeout(t);
  }, [lastPressed, mode]);

  if (mode === "off") return null;

  const nextKeys = mode === "next" ? resolveTargetKeys(nextChar) : null;

  return (
    <div
      aria-hidden="true"
      className="hidden sm:flex flex-col gap-1.5 w-full max-w-[600px] mx-auto pt-2 select-none"
    >
      {KEY_ROWS.map((row, rIdx) => {
        const isSpaceRow = rIdx === KEY_ROWS.length - 1;
        return (
          <div
            key={rIdx}
            className={`flex items-center gap-1.5 ${isSpaceRow ? "justify-center px-[22%]" : ""}`}
          >
            {row.map((k) => {
              const aliases = k.match ?? [k.id];
              const isNext = nextKeys ? aliases.some((a) => nextKeys.has(a)) : false;
              const isFlashing = flash ? aliases.some((a) => flash.keys.has(a)) : false;
              const isErrorFlash = isFlashing && Boolean(flash?.error);

              return (
                <div
                  key={k.id}
                  style={{ flexGrow: k.width ?? 1, flexBasis: 0 }}
                  className={`h-8 rounded-md border flex items-center justify-center text-[0.7rem] font-mono-code transition-colors duration-100 ${
                    isErrorFlash
                      ? "bg-[var(--error)]/25 border-[var(--error)]/60 text-[var(--error)]"
                      : isFlashing || isNext
                      ? "bg-[var(--main)] text-[var(--bg)] border-transparent font-medium"
                      : "bg-[var(--bg-alt)] border-[var(--sub-alt)]/55 text-[var(--sub)]"
                  }`}
                >
                  {k.id === "f" || k.id === "j" ? (
                    <span className="border-b border-current leading-tight">{k.label}</span>
                  ) : (
                    <span>{k.label}</span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
