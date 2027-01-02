"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Crown, MousePointer2 } from "lucide-react";
import { tokenizeCode, type TokenKind } from "@/lib/generator/tokenizer";
import { useApp } from "./AppContext";
import { MobileSymbolBar } from "./MobileSymbolBar";
import type { HighlightMode, IndicateTyposMode, LanguageId } from "@/lib/types";

export interface DuelRacer {
  id: string;
  label: string;
  isSelf: boolean;
  progressPct: number;
  wpm: number;
  accuracy?: number;
  place?: number | null;
  finished?: boolean;
  color?: string;
}

export interface DuelGhostCursor {
  id: string;
  name: string;
  charIndex: number;
  color: string;
  finished?: boolean;
}

export const OPPONENT_COLORS = [
  "var(--syn-fn)",
  "var(--syn-kw)",
  "var(--syn-str)",
  "var(--syn-num)",
];

function tokenColorVar(kind: TokenKind): string {
  switch (kind) {
    case "kw": return "var(--syn-kw)";
    case "type": return "var(--syn-type)";
    case "fn": return "var(--syn-fn)";
    case "str": return "var(--syn-str)";
    case "num": return "var(--syn-num)";
    case "cmt": return "var(--syn-cmt)";
    case "op": return "var(--syn-op)";
    default: return "var(--text)";
  }
}

function typedTokenColorVar(kind: TokenKind): string {
  if (kind === "cmt") return "color-mix(in srgb, var(--text) 78%, var(--syn-cmt) 22%)";
  if (kind === "op") return "color-mix(in srgb, var(--text) 70%, var(--syn-op) 30%)";
  return tokenColorVar(kind);
}

interface LineSegment {
  isSpace: boolean;
  localIndices: number[];
}

interface ParsedLine {
  lineIdx: number;
  start: number;
  newlineIdx: number;
  chars: string[];
  segments: LineSegment[];
  tokenSlice: TokenKind[];
}

interface DuelCodeLineProps {
  line: ParsedLine;
  typedSlice: string;
  newlineTyped: string | undefined;
  isLastLine: boolean;
  lineNumbers: boolean;
  showWhitespaces: boolean;
  highlightMode: HighlightMode;
  blindMode: boolean;
  indicateTypos: IndicateTyposMode;
  flipTestColors: boolean;
  colorfulMode: boolean;
  highContrast: boolean;
  blockCaretIndex?: number;
  registerCharRef: (idx: number, el: HTMLSpanElement | null) => void;
}

const DuelCodeLine = React.memo(function DuelCodeLine({
  line,
  typedSlice,
  newlineTyped,
  isLastLine,
  lineNumbers,
  showWhitespaces,
  highlightMode,
  blindMode,
  indicateTypos,
  flipTestColors,
  colorfulMode,
  highContrast,
  blockCaretIndex = -1,
  registerCharRef,
}: DuelCodeLineProps) {
  return (
    <div className="flex items-start min-h-[1.6em]">
      {lineNumbers && (
        <span
          className="inline-block w-8 pr-4 text-right text-[var(--sub)]/45 select-none shrink-0 text-[0.72em]"
          style={{ lineHeight: 2.2 }}
        >
          {line.lineIdx + 1}
        </span>
      )}
      <div
        className="flex-1 min-w-0 whitespace-pre-wrap"
        style={{ overflowWrap: "normal", wordBreak: "normal" }}
      >
        {line.segments.map((seg, segIdx) => {
          const renderChar = (localIdx: number) => {
            const ch = line.chars[localIdx]!;
            const absIdx = line.start + localIdx;
            const isTyped = localIdx < typedSlice.length;
            const typedChar = isTyped ? typedSlice[localIdx] : undefined;
            const isCorrect = isTyped && (typedChar === ch || blindMode);
            const isError = isTyped && !blindMode && typedChar !== ch;
            const tok = line.tokenSlice[localIdx] ?? "plain";

            let color = flipTestColors
              ? "var(--text)"
              : highContrast
              ? "color-mix(in srgb, var(--text) 72%, var(--sub))"
              : "var(--sub)";
            if (isError) {
              color = "var(--error)";
            } else if (isCorrect) {
              if (flipTestColors) {
                color = highContrast
                  ? "color-mix(in srgb, var(--text) 72%, var(--sub))"
                  : "var(--sub)";
              } else {
                color =
                  highlightMode === "mono" && !colorfulMode ? "var(--text)" : typedTokenColorVar(tok);
              }
            } else if (highlightMode === "full" || colorfulMode) {
              color = tokenColorVar(tok);
            }

            const displayChar =
              isError && indicateTypos === "replace" && typedChar
                ? typedChar
                : ch === " " && showWhitespaces
                ? "·"
                : isError && ch === " "
                ? typedChar
                : ch;

            const isBelowTypo = isError && indicateTypos === "below" && Boolean(typedChar);
            const isBlockActive = blockCaretIndex === absIdx;
            if (isBlockActive) {
              color = "var(--bg)";
            }

            return (
              <span
                key={localIdx}
                ref={(el) => registerCharRef(absIdx, el)}
                className={`${isBlockActive ? "relative z-10 inline-block" : ""} ${
                  isBelowTypo ? "relative inline-block" : ""
                }`.trim() || undefined}
                style={{
                  color,
                  opacity:
                    !isTyped && (highlightMode === "full" || colorfulMode) && !flipTestColors
                      ? highContrast
                        ? 0.84
                        : colorfulMode
                        ? 0.58
                        : 0.48
                      : 1,
                  textDecoration: isError && highContrast ? "underline" : undefined,
                  backgroundColor: isError && ch === " " ? "var(--error-extra)" : undefined,
                  borderRadius: isError && ch === " " ? "2px" : undefined,
                }}
              >
                {displayChar}
                {isBelowTypo && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-[82%] text-[0.58em] leading-none text-[var(--error)] opacity-90"
                  >
                    {typedChar === " " ? "·" : typedChar}
                  </span>
                )}
              </span>
            );
          };

          if (seg.isSpace) {
            return <React.Fragment key={segIdx}>{seg.localIndices.map(renderChar)}</React.Fragment>;
          }
          return (
            <span key={segIdx} className="inline-block whitespace-pre">
              {seg.localIndices.map(renderChar)}
            </span>
          );
        })}
        {(() => {
          const missedNewline =
            newlineTyped !== undefined && !blindMode && newlineTyped !== "\n";
          return (
            <span
              ref={(el) => registerCharRef(line.newlineIdx, el)}
              className="inline-block select-none"
              style={{
                width: missedNewline || showWhitespaces ? "0.65em" : "2px",
                color: missedNewline ? "var(--error)" : "var(--sub)",
                backgroundColor: missedNewline ? "var(--error-extra)" : undefined,
                borderRadius: missedNewline ? "2px" : undefined,
                opacity: missedNewline ? 0.9 : showWhitespaces && !isLastLine ? 0.45 : 0,
              }}
            >
              {missedNewline || (showWhitespaces && !isLastLine) ? "↵" : "\u200b"}
            </span>
          );
        })()}
      </div>
    </div>
  );
});

const INPUT_SENTINEL = " ";

function normalizeMobileChar(ch: string): string {
  if (ch === "\u201C" || ch === "\u201D") return '"';
  if (ch === "\u2018" || ch === "\u2019") return "'";
  if (ch === "\u2014" || ch === "\u2013") return "-";
  if (ch === "\u00A0") return " ";
  return ch;
}

export function DuelTypingCanvas({
  code,
  language,
  typed,
  active,
  disabled = false,
  racers,
  ghosts,
  ghostTransitionMs = 220,
  inputRef,
  onChar,
  onBackspace,
  onEnter,
  onFocusChange,
  onRestartShortcut,
  onForfeitShortcut,
  waitingOverlay,
  dimmed = false,
  showProgressBar = true,
  opponentHiddenCount = 0,
}: {
  code: string;
  language: LanguageId;
  typed: string;
  active: boolean;
  disabled?: boolean;
  racers: DuelRacer[];
  ghosts: DuelGhostCursor[];
  ghostTransitionMs?: number;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChar: (ch: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  onFocusChange?: (focused: boolean) => void;
  onRestartShortcut?: () => void;
  onForfeitShortcut?: () => void;
  waitingOverlay?: React.ReactNode;
  dimmed?: boolean;
  showProgressBar?: boolean;
  opponentHiddenCount?: number;
}) {
  const { prefs } = useApp();
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const keyingTimerRef = useRef<number | null>(null);
  const tabArmedRef = useRef<number>(0);

  const [focused, setFocused] = useState(false);
  const [isKeying, setIsKeying] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [caretPos, setCaretPos] = useState<{
    left: number;
    top: number;
    height: number;
    width: number;
  }>({ left: 0, top: 0, height: 28, width: 13 });
  const [ghostCoords, setGhostCoords] = useState<
    Record<string, { left: number; top: number; height: number }>
  >({});

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsCompactViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const markKeying = useCallback(() => {
    setIsKeying(true);
    if (keyingTimerRef.current) window.clearTimeout(keyingTimerRef.current);
    keyingTimerRef.current = window.setTimeout(() => setIsKeying(false), 500);
  }, []);

  useEffect(() => {
    return () => {
      if (keyingTimerRef.current) window.clearTimeout(keyingTimerRef.current);
    };
  }, []);

  const registerCharRef = useCallback((idx: number, el: HTMLSpanElement | null) => {
    if (el) {
      charRefs.current.set(idx, el);
    } else {
      charRefs.current.delete(idx);
    }
  }, []);

  const effectiveFontSize = isCompactViewport
    ? Math.max(15, Math.min(20, Math.round(prefs.fontSize * 0.62)))
    : Math.max(18, Math.min(34, prefs.fontSize));

  const parsedLines = useMemo<ParsedLine[]>(() => {
    if (!code) return [];
    const tokens = tokenizeCode(code, language);
    const rawLines = code.split("\n");
    const result: ParsedLine[] = [];
    let offset = 0;

    for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
      const text = rawLines[lineIdx]!;
      const chars = text.split("");
      const tokenSlice = tokens.slice(offset, offset + chars.length);
      const segments: LineSegment[] = [];

      let i = 0;
      while (i < chars.length) {
        const isSpace = chars[i] === " ";
        const indices: number[] = [];
        while (i < chars.length && (chars[i] === " ") === isSpace) {
          indices.push(i);
          i++;
        }
        segments.push({ isSpace, localIndices: indices });
      }

      result.push({
        lineIdx,
        start: offset,
        newlineIdx: offset + chars.length,
        chars,
        segments,
        tokenSlice,
      });
      offset += chars.length + 1;
    }

    return result;
  }, [code, language]);

  // Measure user caret and smooth vertical line scroll
  useLayoutEffect(() => {
    const container = codeContainerRef.current;
    if (!container || !code) return;
    const clampedIdx = Math.max(0, Math.min(typed.length, code.length));
    const span = charRefs.current.get(clampedIdx) || charRefs.current.get(code.length - 1);
    if (!span) return;

    const cRect = container.getBoundingClientRect();
    const sRect = span.getBoundingClientRect();
    const top = sRect.top - cRect.top;
    const left = sRect.left - cRect.left;
    const height = Math.max(20, sRect.height || effectiveFontSize * 1.45);
    const width =
      sRect.width >= 4
        ? sRect.width
        : Math.max(8, Math.round(effectiveFontSize * 0.62));

    setCaretPos({ left, top, height, width });

    const wrapHeight = scrollWrapRef.current?.clientHeight ?? 360;
    const lineHeightPx = Math.max(height, effectiveFontSize * 1.6);
    const targetOffset =
      top > lineHeightPx * 1.6 ? Math.max(0, Math.round(top - lineHeightPx * 1.25)) : 0;
    const maxScroll = Math.max(0, container.scrollHeight - wrapHeight);
    setScrollOffset(Math.min(maxScroll, targetOffset));
  }, [code, effectiveFontSize, parsedLines, typed.length]);

  // Measure opponent ghost cursor(s)
  const ghostSignature = ghosts.map((g) => `${g.id}:${g.charIndex}`).join("|");
  useLayoutEffect(() => {
    const container = codeContainerRef.current;
    if (!container || !code || ghosts.length === 0) {
      setGhostCoords({});
      return;
    }
    const cRect = container.getBoundingClientRect();
    const next: Record<string, { left: number; top: number; height: number }> = {};

    for (const ghost of ghosts) {
      const idx = Math.max(0, Math.min(Math.floor(ghost.charIndex), code.length));
      const span =
        charRefs.current.get(idx) ||
        charRefs.current.get(Math.max(0, code.length - 1));
      if (!span) continue;
      const sRect = span.getBoundingClientRect();
      next[ghost.id] = {
        left: sRect.left - cRect.left,
        top: sRect.top - cRect.top,
        height: Math.max(20, sRect.height || effectiveFontSize * 1.45),
      };
    }

    setGhostCoords(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, effectiveFontSize, ghostSignature, parsedLines]);

  const caretTransitionMs = useMemo(() => {
    if (!prefs.smoothCaret) return 0;
    if (prefs.smoothCaretSpeed === "slow") return 150;
    if (prefs.smoothCaretSpeed === "fast") return 55;
    return 95;
  }, [prefs.smoothCaret, prefs.smoothCaretSpeed]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      tabArmedRef.current = Date.now();
    }
    if (e.key === "Enter" && Date.now() - tabArmedRef.current < 1500) {
      e.preventDefault();
      e.stopPropagation();
      tabArmedRef.current = 0;
      onRestartShortcut?.();
      return;
    }
    if (e.key === "Enter" && e.shiftKey && onForfeitShortcut) {
      e.preventDefault();
      e.stopPropagation();
      onForfeitShortcut();
      return;
    }
    if (!active || disabled) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (
      e.key === "Unidentified" ||
      e.key === "Process" ||
      e.nativeEvent.isComposing ||
      e.keyCode === 229
    ) {
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      markKeying();
      onBackspace();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      markKeying();
      onEnter();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      markKeying();
      onChar(" ");
      onChar(" ");
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      markKeying();
      onChar(normalizeMobileChar(e.key));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.currentTarget.value;
    e.currentTarget.value = INPUT_SENTINEL;
    if (!active || disabled) return;
    if (val.length === 0) {
      markKeying();
      onBackspace();
      return;
    }
    const inserted = val.startsWith(INPUT_SENTINEL) ? val.slice(INPUT_SENTINEL.length) : val;
    for (const ch of inserted) {
      markKeying();
      if (ch === "\n" || ch === "\r") {
        onEnter();
      } else {
        onChar(normalizeMobileChar(ch));
      }
    }
  };

  const showOutOfFocus = active && !disabled && !focused && !waitingOverlay;

  return (
    <div className="w-full max-w-[1320px] mx-auto flex flex-col gap-5">
      {/* Slim frameless progress bars above the code (toggleable) */}
      {showProgressBar && (
        <div className="flex flex-col gap-2.5">
          {racers.map((r, idx) => {
          const fillColor = r.isSelf
            ? "var(--main)"
            : r.color || OPPONENT_COLORS[idx % OPPONENT_COLORS.length]!;
          const pct = Math.max(0, Math.min(100, r.progressPct));
          return (
            <div key={r.id} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-3 text-xs tabular-nums">
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  {r.place === 1 && (
                    <Crown size={12} className="shrink-0 text-[var(--main)] fill-current" />
                  )}
                  {r.place && r.place > 1 && (
                    <span className="text-[var(--sub)] shrink-0">#{r.place}</span>
                  )}
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: fillColor }}
                  />
                  <span className={r.isSelf ? "text-[var(--text)] font-medium truncate" : "text-[var(--sub)] truncate"}>
                    {r.label}
                  </span>
                </span>
                <span className="text-[var(--sub)] shrink-0">
                  <span className={r.isSelf ? "text-[var(--text)]" : "text-[var(--sub)]"}>
                    {Math.round(r.wpm)}
                  </span>{" "}
                  wpm
                  {typeof r.accuracy === "number" ? ` · ${Math.round(r.accuracy)}%` : ""} ·{" "}
                  {Math.round(pct)}%
                </span>
              </div>
              <div className="w-full h-[3px] rounded-full bg-[var(--sub-alt)]/55 overflow-hidden">
                <div
                  className="h-full w-full origin-left rounded-full transition-transform duration-200 ease-out"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})`,
                    backgroundColor: fillColor,
                  }}
                />
              </div>
            </div>
          );
        })}
        {opponentHiddenCount > 0 && (
          <div className="text-[11px] text-[var(--sub)]/75">
            {opponentHiddenCount === 1
              ? "1 opponent hidden until finish"
              : `${opponentHiddenCount} opponents hidden until finish`}
          </div>
        )}
        </div>
      )}

      {/* Frameless typing canvas — matches TypingTest.tsx */}
      <div
        onClick={() => {
          if (disabled) return;
          inputRef.current?.focus();
          setFocused(true);
          onFocusChange?.(true);
        }}
        className="relative w-full h-[260px] sm:h-[360px] cursor-text select-none pt-3"
      >
        <textarea
          ref={inputRef}
          data-tc-typing-input="true"
          rows={1}
          defaultValue={INPUT_SENTINEL}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={(e) => {
            e.currentTarget.value = INPUT_SENTINEL;
            setFocused(true);
            onFocusChange?.(true);
          }}
          onBlur={() => {
            setFocused(false);
            onFocusChange?.(false);
          }}
          onPaste={(e) => e.preventDefault()}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="enter"
          aria-label="Duel typing input"
          style={{ fontSize: "16px" }}
          className="absolute top-0 left-0 opacity-0 w-px h-px pointer-events-none resize-none overflow-hidden"
        />

        <div
          ref={scrollWrapRef}
          style={{
            maskImage: "linear-gradient(to bottom, black 0%, black 85%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 85%, transparent 100%)",
          }}
          className={`relative overflow-hidden transition-[filter,opacity] duration-150 ease-out h-[260px] sm:h-[360px] pt-5 ${
            dimmed
              ? "opacity-40 blur-[1px]"
              : showOutOfFocus
              ? "opacity-40 blur-[3px]"
              : "opacity-100 blur-0"
          }`}
        >
          <div
            ref={codeContainerRef}
            style={{
              fontSize: `${effectiveFontSize}px`,
              lineHeight: 1.6,
              transform: `translate3d(0, -${scrollOffset}px, 0)`,
              transition: prefs.smoothLineScroll
                ? "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)"
                : "none",
            }}
            className="relative will-change-transform font-mono-code whitespace-pre pb-16"
          >
            {/* Opponent ghost cursor(s) */}
            {ghosts.map((ghost) => {
              const coord = ghostCoords[ghost.id];
              if (!coord || ghost.finished) return null;
              return (
                <div
                  key={ghost.id}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 z-[6] will-change-transform"
                  style={{
                    transform: `translate3d(${coord.left - 1}px, ${coord.top + 2}px, 0)`,
                    transition: `transform ${ghostTransitionMs}ms linear`,
                  }}
                >
                  <span
                    className="absolute -top-4 left-0 text-[10px] leading-none px-1.5 py-[2px] rounded font-sans font-medium whitespace-nowrap"
                    style={{
                      backgroundColor: ghost.color,
                      color: "var(--bg)",
                    }}
                  >
                    {ghost.name}
                  </span>
                  <span
                    className="block rounded-full"
                    style={{
                      width: "2.5px",
                      height: `${Math.max(18, coord.height - 4)}px`,
                      backgroundColor: ghost.color,
                      opacity: 0.88,
                    }}
                  />
                </div>
              );
            })}

            {/* Liquid GPU-composited user caret */}
            {focused && !disabled && active && prefs.caretStyle !== "off" && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 will-change-transform ${
                  prefs.caretStyle === "block" ? "z-0" : "z-10"
                } ${
                  !isKeying && prefs.caretStyle !== "outline" ? "tc-caret-blink" : ""
                }`}
                style={{
                  boxSizing: "border-box",
                  transform: `translate3d(${
                    prefs.caretStyle === "line" ? caretPos.left - 1 : caretPos.left
                  }px, ${
                    prefs.caretStyle === "underline"
                      ? caretPos.top + caretPos.height - 3
                      : prefs.caretStyle === "line"
                      ? caretPos.top + 2
                      : caretPos.top
                  }px, 0)`,
                  transition:
                    caretTransitionMs > 0
                      ? `transform ${caretTransitionMs}ms cubic-bezier(0.22, 0.9, 0.32, 1), opacity 140ms ease`
                      : "opacity 140ms ease",
                  width: prefs.caretStyle === "line" ? "2.5px" : `${caretPos.width}px`,
                  height:
                    prefs.caretStyle === "underline"
                      ? "3px"
                      : prefs.caretStyle === "line"
                      ? `${Math.max(18, caretPos.height - 4)}px`
                      : `${caretPos.height}px`,
                  backgroundColor:
                    prefs.caretStyle === "outline" ? "transparent" : "var(--caret)",
                  border:
                    prefs.caretStyle === "outline" ? "2px solid var(--caret)" : "none",
                  borderRadius:
                    prefs.caretStyle === "line" || prefs.caretStyle === "underline"
                      ? "9999px"
                      : "4px",
                  opacity: 1,
                }}
              />
            )}

            {parsedLines.map((line) => {
              const sliceLen = Math.max(
                0,
                Math.min(line.chars.length, typed.length - line.start)
              );
              const typedSlice =
                sliceLen > 0 ? typed.slice(line.start, line.start + sliceLen) : "";
              const newlineTyped =
                typed.length > line.newlineIdx ? typed[line.newlineIdx] : undefined;
              return (
                <DuelCodeLine
                  key={line.lineIdx}
                  line={line}
                  typedSlice={typedSlice}
                  newlineTyped={newlineTyped}
                  isLastLine={line.lineIdx === parsedLines.length - 1}
                  lineNumbers={prefs.lineNumbers}
                  showWhitespaces={prefs.showWhitespaces}
                  highlightMode={prefs.highlightMode}
                  blindMode={prefs.blindMode}
                  indicateTypos={prefs.indicateTypos}
                  flipTestColors={prefs.flipTestColors}
                  colorfulMode={prefs.colorfulMode}
                  highContrast={prefs.highContrast}
                  blockCaretIndex={focused && active && !disabled && prefs.caretStyle === "block" ? typed.length : -1}
                  registerCharRef={registerCharRef}
                />
              );
            })}
          </div>
        </div>

        {waitingOverlay ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {waitingOverlay}
          </div>
        ) : showOutOfFocus ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center tc-modal-backdrop">
            <div className="flex items-center gap-2.5 text-sm sm:text-base text-[var(--text)] tracking-tight px-4 text-center">
              <MousePointer2 size={18} className="fill-current opacity-85 shrink-0" />
              <span>
                {isCompactViewport
                  ? "Tap here to start typing"
                  : "Click here or press any key to focus"}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Mobile-only language-aware code symbol bar */}
      <MobileSymbolBar
        language={language}
        nextExpected={code.slice(typed.length, typed.length + 2)}
        disabled={!active || disabled}
        onInsert={(sym) => {
          if (!active || disabled) return;
          inputRef.current?.focus({ preventScroll: true });
          for (const ch of sym) {
            markKeying();
            onChar(ch);
          }
        }}
      />
    </div>
  );
}
