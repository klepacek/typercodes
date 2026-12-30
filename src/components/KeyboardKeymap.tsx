"use client";

import { useEffect, useState } from "react";
import type {
  KeymapKeys,
  KeymapLegendStyle,
  KeymapMode,
  KeymapStyle,
} from "@/lib/types";

interface KeyDef {
  id: string;
  label: string;
  shiftLabel?: string;
  width?: number;
  match?: string[];
  isAlpha?: boolean;
}

interface KeyRowDef {
  keys: KeyDef[];
  splitAfter: number;
}

const NUM_KEYS: KeyDef[] = [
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
];

const ROW_TOP: KeyDef[] = [
  { id: "q", label: "q", isAlpha: true },
  { id: "w", label: "w", isAlpha: true },
  { id: "e", label: "e", isAlpha: true },
  { id: "r", label: "r", isAlpha: true },
  { id: "t", label: "t", isAlpha: true },
  { id: "y", label: "y", isAlpha: true },
  { id: "u", label: "u", isAlpha: true },
  { id: "i", label: "i", isAlpha: true },
  { id: "o", label: "o", isAlpha: true },
  { id: "p", label: "p", isAlpha: true },
  { id: "[", label: "[", shiftLabel: "{" },
  { id: "]", label: "]", shiftLabel: "}" },
];

const ROW_HOME: KeyDef[] = [
  { id: "a", label: "a", isAlpha: true },
  { id: "s", label: "s", isAlpha: true },
  { id: "d", label: "d", isAlpha: true },
  { id: "f", label: "f", isAlpha: true },
  { id: "g", label: "g", isAlpha: true },
  { id: "h", label: "h", isAlpha: true },
  { id: "j", label: "j", isAlpha: true },
  { id: "k", label: "k", isAlpha: true },
  { id: "l", label: "l", isAlpha: true },
  { id: ";", label: ";", shiftLabel: ":" },
  { id: "'", label: "'", shiftLabel: '"' },
];

const ROW_BOTTOM: KeyDef[] = [
  { id: "z", label: "z", isAlpha: true },
  { id: "x", label: "x", isAlpha: true },
  { id: "c", label: "c", isAlpha: true },
  { id: "v", label: "v", isAlpha: true },
  { id: "b", label: "b", isAlpha: true },
  { id: "n", label: "n", isAlpha: true },
  { id: "m", label: "m", isAlpha: true },
  { id: ",", label: ",", shiftLabel: "<" },
  { id: ".", label: ".", shiftLabel: ">" },
  { id: "/", label: "/", shiftLabel: "?" },
];

function getRows(keymapKeys: KeymapKeys): KeyRowDef[] {
  if (keymapKeys === "full") {
    return [
      {
        keys: [...NUM_KEYS, { id: "backspace", label: "⌫", width: 1.45 }],
        splitAfter: 6,
      },
      {
        keys: [
          { id: "tab", label: "tab", width: 1.25 },
          ...ROW_TOP,
          { id: "\\", label: "\\", shiftLabel: "|", width: 1.1 },
        ],
        splitAfter: 6,
      },
      {
        keys: [
          { id: "caps", label: "caps", width: 1.45 },
          ...ROW_HOME,
          { id: "enter", label: "↵", width: 1.65 },
        ],
        splitAfter: 6,
      },
      {
        keys: [
          { id: "shift-l", label: "shift", width: 1.85, match: ["shift"] },
          ...ROW_BOTTOM,
          { id: "shift-r", label: "shift", width: 1.85, match: ["shift"] },
        ],
        splitAfter: 6,
      },
    ];
  }

  const base: KeyRowDef[] = [
    { keys: ROW_TOP, splitAfter: 5 },
    { keys: ROW_HOME, splitAfter: 5 },
    { keys: ROW_BOTTOM, splitAfter: 5 },
  ];

  if (keymapKeys === "minimal_numrow") {
    return [{ keys: NUM_KEYS, splitAfter: 6 }, ...base];
  }

  return base;
}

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
  _: "-",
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
  if (ch === "\n" || ch === "Enter") {
    out.add("enter");
    return out;
  }
  if (ch === "\t" || ch === "Tab") {
    out.add("tab");
    return out;
  }
  if (ch === "Backspace" || ch === "backspace") {
    out.add("backspace");
    return out;
  }
  if (ch === "CapsLock") {
    out.add("caps");
    return out;
  }
  if (ch === "Shift") {
    out.add("shift");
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
  keymapKeys = "minimal",
  keymapStyle = "staggered",
  legendStyle = "lowercase",
  keymapSize = 1.0,
  nextChar,
  lastPressed,
}: {
  mode: KeymapMode;
  keymapKeys?: KeymapKeys;
  keymapStyle?: KeymapStyle;
  legendStyle?: KeymapLegendStyle;
  keymapSize?: number;
  nextChar: string;
  lastPressed: LastPressedKey | null;
}) {
  const [flash, setFlash] = useState<{ keys: Set<string>; error: boolean } | null>(null);
  const [heldKeys, setHeldKeys] = useState<Set<string>>(() => new Set());
  const [shiftHeld, setShiftHeld] = useState(false);

  // React mode: brief highlight flash on each keypress
  useEffect(() => {
    if (mode !== "react" || !lastPressed) return;
    const keys = resolveTargetKeys(lastPressed.key);
    setFlash({ keys, error: lastPressed.error });
    const t = window.setTimeout(() => setFlash(null), 140);
    return () => window.clearTimeout(t);
  }, [lastPressed, mode]);

  // Live mode & dynamic legend shift tracking
  useEffect(() => {
    const needLive = mode === "live";
    const needShift = legendStyle === "dynamic";
    if (!needLive && !needShift) {
      setHeldKeys((prev) => (prev.size === 0 ? prev : new Set()));
      setShiftHeld(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (needShift && e.key === "Shift") {
        setShiftHeld(true);
      }
      if (needLive) {
        const keyIds = resolveTargetKeys(e.key);
        if (keyIds.size > 0) {
          setHeldKeys((prev) => {
            const next = new Set(prev);
            for (const id of keyIds) next.add(id);
            return next;
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (needShift && e.key === "Shift") {
        setShiftHeld(false);
      }
      if (needLive) {
        const keyIds = resolveTargetKeys(e.key);
        if (keyIds.size > 0) {
          setHeldKeys((prev) => {
            const next = new Set(prev);
            for (const id of keyIds) next.delete(id);
            return next;
          });
        }
      }
    };

    const onBlur = () => {
      if (needLive) setHeldKeys(new Set());
      if (needShift) setShiftHeld(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [mode, legendStyle]);

  if (mode === "off") return null;

  const scale = Math.min(1.5, Math.max(0.5, keymapSize ?? 1));
  const u = Math.round(26 * scale);
  const g = Math.max(3, Math.round(4 * scale));
  const radius = Math.max(3, Math.round(5 * scale));
  const fontSize = Math.max(8, Math.round(10.5 * scale));
  const splitGap = Math.round(u * 0.85);
  const spaceH = Math.round(u * 0.88);
  const spaceW = u * 6 + g * 5;
  const rows = getRows(keymapKeys);
  const nextKeys = mode === "next" ? resolveTargetKeys(nextChar) : null;
  const isMatrix = keymapStyle === "matrix";
  const isSplit = keymapStyle === "split";
  const spaceActive =
    (nextKeys?.has("space") ?? false) ||
    (flash?.keys.has("space") ?? false) ||
    (mode === "live" && heldKeys.has("space"));
  const spaceError = Boolean(flash?.error && flash.keys.has("space"));

  const formatLabel = (k: KeyDef): string => {
    if (legendStyle === "blank") return "";
    if (legendStyle === "dynamic" && shiftHeld) {
      if (k.shiftLabel) return k.shiftLabel;
      if (k.isAlpha) return k.label.toUpperCase();
      return k.label;
    }
    if (legendStyle === "uppercase" && k.isAlpha) {
      return k.label.toUpperCase();
    }
    return k.label;
  };

  const renderSpaceBar = (widthPx: number, showLayoutLabel: boolean, keyProp: string) => (
    <div
      key={keyProp}
      style={{
        width: `${widthPx}px`,
        height: `${spaceH}px`,
        borderRadius: `${radius}px`,
        fontSize: `${Math.max(7, Math.round(fontSize * 0.78))}px`,
      }}
      className={`flex items-center justify-center font-mono-code transition-colors duration-100 ${
        spaceError
          ? "bg-[var(--error)] text-[var(--bg)] font-medium"
          : spaceActive
          ? "bg-[var(--main)] text-[var(--bg)] font-medium"
          : "bg-[var(--bg-alt)] text-[var(--sub)]/70"
      }`}
    >
      {showLayoutLabel && legendStyle !== "blank" ? "qwerty" : ""}
    </div>
  );

  return (
    <div aria-hidden="true" className="hidden sm:flex justify-center w-full select-none">
      <div
        style={{ gap: `${g}px` }}
        className={`inline-flex flex-col ${isMatrix ? "items-start" : "items-center"}`}
      >
        {rows.map((row, rIdx) => (
          <div
            key={rIdx}
            style={{ gap: `${g}px` }}
            className={`flex items-center ${isMatrix ? "justify-start" : "justify-center"}`}
          >
            {row.keys.map((k, kIdx) => {
              const aliases = k.match ?? [k.id];
              const isNext = nextKeys ? aliases.some((a) => nextKeys.has(a)) : false;
              const isFlashing = flash ? aliases.some((a) => flash.keys.has(a)) : false;
              const isHeld = mode === "live" && aliases.some((a) => heldKeys.has(a));
              const isErrorFlash = isFlashing && Boolean(flash?.error);
              const isActive = isFlashing || isHeld || isNext;
              const keyWidth = isMatrix ? u : Math.round(u * (k.width ?? 1));
              const isHoming = k.id === "f" || k.id === "j";
              const label = formatLabel(k);
              const marginRight = isSplit && kIdx === row.splitAfter - 1 ? splitGap : 0;

              return (
                <div
                  key={k.id}
                  style={{
                    width: `${keyWidth}px`,
                    height: `${u}px`,
                    borderRadius: `${radius}px`,
                    fontSize: `${fontSize}px`,
                    marginRight: marginRight > 0 ? `${marginRight}px` : undefined,
                  }}
                  className={`flex items-center justify-center font-mono-code leading-none transition-colors duration-100 ${
                    isErrorFlash
                      ? "bg-[var(--error)] text-[var(--bg)] font-medium"
                      : isActive
                      ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                      : "bg-[var(--bg-alt)] text-[var(--sub)]"
                  }`}
                >
                  {isHoming ? (
                    legendStyle === "blank" ? (
                      <span
                        className="inline-block bg-current opacity-60 rounded-full"
                        style={{
                          width: `${Math.max(5, Math.round(u * 0.28))}px`,
                          height: "1.5px",
                        }}
                      />
                    ) : (
                      <span className="border-b border-current/70 leading-tight">{label}</span>
                    )
                  ) : (
                    <span>{label}</span>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Spacebar row */}
        <div
          style={{ gap: `${isSplit ? splitGap : g}px` }}
          className={`flex items-center justify-center ${isMatrix ? "self-center" : ""}`}
        >
          {isSplit ? (
            <>
              {renderSpaceBar(Math.round(spaceW * 0.42), true, "space-l")}
              {renderSpaceBar(Math.round(spaceW * 0.42), false, "space-r")}
            </>
          ) : (
            renderSpaceBar(spaceW, true, "space")
          )}
        </div>
      </div>
    </div>
  );
}
