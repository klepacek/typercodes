"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, RotateCcw, Swords } from "lucide-react";
import { tokenizeCode, type TokenKind } from "@/lib/generator/tokenizer";
import {
  compileReplayTimeline,
  getReplayStepAt,
  type ReplayFrame,
} from "@/lib/replay";
import { calcAccuracy, calcWpm } from "@/lib/scoring";
import type { LanguageId } from "@/lib/types";

function tokenColorVar(kind: TokenKind): string {
  switch (kind) {
    case "kw":
      return "var(--syn-kw)";
    case "type":
      return "var(--syn-type)";
    case "fn":
      return "var(--syn-fn)";
    case "str":
      return "var(--syn-str)";
    case "num":
      return "var(--syn-num)";
    case "cmt":
      return "var(--syn-cmt)";
    case "op":
      return "var(--syn-op)";
    default:
      return "var(--text)";
  }
}

function typedTokenColorVar(kind: TokenKind): string {
  if (kind === "cmt") return "color-mix(in srgb, var(--text) 78%, var(--syn-cmt) 22%)";
  if (kind === "op") return "color-mix(in srgb, var(--text) 70%, var(--syn-op) 30%)";
  return tokenColorVar(kind);
}

const SPEEDS = [0.5, 1, 1.5, 2] as const;

export function ReplayPlayer({
  targetCode,
  language,
  frames,
  finalWpm,
  finalAccuracy,
  autoPlay = false,
  compact = false,
  ghostHref = null,
}: {
  targetCode: string;
  language: LanguageId;
  frames: ReplayFrame[];
  finalWpm?: number;
  finalAccuracy?: number;
  autoPlay?: boolean;
  compact?: boolean;
  ghostHref?: string | null;
}) {
  const compiled = useMemo(
    () => compileReplayTimeline(targetCode, frames),
    [targetCode, frames]
  );

  const tokens = useMemo(
    () => tokenizeCode(targetCode, language),
    [targetCode, language]
  );

  const parsedLines = useMemo(() => {
    const rawLines = targetCode.split("\n");
    let offset = 0;
    return rawLines.map((text, lineIdx) => {
      const start = offset;
      const chars = text.split("");
      const tokenSlice = tokens.slice(start, start + chars.length);
      offset += chars.length + 1;
      return {
        lineIdx,
        start,
        newlineIdx: start + chars.length,
        chars,
        tokenSlice,
      };
    });
  }, [targetCode, tokens]);

  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState<number>(1);
  const [elapsedMs, setElapsedMs] = useState(0);
  const lastFrameRef = useRef<number | null>(null);
  const scrubRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const [caretPos, setCaretPos] = useState<{ left: number; top: number; height: number }>({
    left: 0,
    top: 0,
    height: 20,
  });
  const [scrollOffset, setScrollOffset] = useState(0);

  // Reset timeline if a new replay is passed in
  useEffect(() => {
    setElapsedMs(0);
    setPlaying(autoPlay);
    lastFrameRef.current = null;
  }, [targetCode, frames, autoPlay]);

  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(100, now - lastFrameRef.current);
      lastFrameRef.current = now;
      setElapsedMs((prev) => {
        const next = prev + dt * speed;
        if (next >= compiled.totalDurationMs) {
          setPlaying(false);
          return compiled.totalDurationMs;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, compiled.totalDurationMs]);

  const step = useMemo(
    () => getReplayStepAt(compiled.steps, elapsedMs),
    [compiled.steps, elapsedMs]
  );

  const registerCharRef = useCallback((idx: number, el: HTMLSpanElement | null) => {
    if (el) charRefs.current.set(idx, el);
    else charRefs.current.delete(idx);
  }, []);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const viewport = viewportRef.current;
    if (!container || !viewport || !targetCode) return;
    const idx = Math.max(0, Math.min(step.charIndex, targetCode.length));
    const span =
      charRefs.current.get(idx) || charRefs.current.get(Math.max(0, targetCode.length - 1));
    if (!span) return;

    const cRect = container.getBoundingClientRect();
    const sRect = span.getBoundingClientRect();
    const left = sRect.left - cRect.left;
    const top = sRect.top - cRect.top;
    const height = Math.max(16, sRect.height || 20);
    setCaretPos({ left, top, height });

    const viewH = viewport.clientHeight;
    const centerOffset = Math.max(0, Math.round(top - viewH * 0.45));
    const maxScroll = Math.max(0, container.scrollHeight - viewH + 24);
    setScrollOffset(Math.min(maxScroll, centerOffset));
  }, [step.charIndex, targetCode, parsedLines]);

  const finished = elapsedMs >= compiled.totalDurationMs;
  const elapsedSec = Math.max(0.5, elapsedMs / 1000);
  const liveWpm =
    finished && typeof finalWpm === "number"
      ? Math.round(finalWpm)
      : step.correctChars > 0
      ? Math.round(calcWpm(step.correctChars, elapsedSec))
      : 0;
  const liveAcc =
    finished && typeof finalAccuracy === "number"
      ? Math.round(finalAccuracy)
      : step.keystrokes > 0
      ? Math.round(calcAccuracy(Math.max(0, step.keystrokes - step.errors), step.keystrokes))
      : 100;

  const progressPct = Math.max(
    0,
    Math.min(100, (elapsedMs / Math.max(1, compiled.totalDurationMs)) * 100)
  );

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const bar = scrubRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      setElapsedMs(Math.round(ratio * compiled.totalDurationMs));
    },
    [compiled.totalDurationMs]
  );

  const handleTogglePlay = () => {
    if (finished) {
      setElapsedMs(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Live playback stats & speed row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--sub)]">
          <span>
            wpm <span className="text-[var(--main)] font-medium">{liveWpm}</span>
          </span>
          <span>
            acc <span className="text-[var(--text)]">{liveAcc}%</span>
          </span>
          <span>
            backspaces <span className="text-[var(--text)]">{step.backspaces}</span>
          </span>
          <span>
            {(elapsedMs / 1000).toFixed(1)}s / {(compiled.totalDurationMs / 1000).toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-md bg-[var(--bg)] p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2 py-0.5 rounded text-[0.7rem] cursor-pointer transition-colors ${
                  speed === s
                    ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
          {ghostHref && (
            <Link
              href={ghostHref}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] text-[0.72rem] text-[var(--main)] hover:text-[var(--text)] transition-colors shrink-0"
            >
              <Swords size={12} />
              <span>race ghost</span>
            </Link>
          )}
        </div>
      </div>

      {/* Syntax-highlighted code replay viewport */}
      <div
        ref={viewportRef}
        className={`rounded-lg bg-[var(--bg)] p-4 overflow-hidden relative font-mono-code ${
          compact ? "h-[180px] text-[0.82rem]" : "h-[230px] sm:h-[260px] text-[0.9rem]"
        } leading-[1.65]`}
      >
        <div
          ref={containerRef}
          className="relative transition-transform duration-150 ease-out"
          style={{ transform: `translate3d(0, -${scrollOffset}px, 0)` }}
        >
          {/* Gliding replay caret */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute w-[2px] rounded-full bg-[var(--caret)] transition-transform duration-75 ease-out"
            style={{
              height: `${caretPos.height}px`,
              transform: `translate3d(${caretPos.left}px, ${caretPos.top}px, 0)`,
            }}
          />

          {parsedLines.map((line) => {
            const lineLen = line.chars.length;
            const typedSlice =
              step.typed.length > line.start
                ? step.typed.slice(line.start, line.start + lineLen)
                : "";
            const newlineTyped =
              step.typed.length > line.newlineIdx ? step.typed[line.newlineIdx] : undefined;
            const isLastLine = line.lineIdx === parsedLines.length - 1;

            return (
              <div key={line.lineIdx} className="whitespace-pre-wrap min-h-[1.65em]">
                {line.chars.map((ch, localIdx) => {
                  const absIdx = line.start + localIdx;
                  const isTyped = localIdx < typedSlice.length;
                  const typedCh = isTyped ? typedSlice[localIdx] : undefined;
                  const isCorrect = isTyped && typedCh === ch;
                  const isError = isTyped && typedCh !== ch;
                  const tok = line.tokenSlice[localIdx] ?? "plain";

                  let color = "var(--sub)";
                  if (isError) color = "var(--error)";
                  else if (isCorrect) color = typedTokenColorVar(tok);

                  return (
                    <span
                      key={localIdx}
                      ref={(el) => registerCharRef(absIdx, el)}
                      style={{
                        color,
                        opacity: isTyped ? 1 : 0.45,
                        backgroundColor: isError && ch === " " ? "var(--error-extra)" : undefined,
                        borderRadius: isError && ch === " " ? "2px" : undefined,
                      }}
                    >
                      {isError && ch !== " " && typedCh && typedCh !== "\n" ? typedCh : ch}
                    </span>
                  );
                })}
                <span
                  ref={(el) => registerCharRef(line.newlineIdx, el)}
                  className="inline-block select-none"
                  style={{
                    width: newlineTyped !== undefined && newlineTyped !== "\n" ? "0.6em" : "2px",
                    backgroundColor:
                      newlineTyped !== undefined && newlineTyped !== "\n"
                        ? "var(--error-extra)"
                        : undefined,
                    color: "var(--error)",
                  }}
                >
                  {newlineTyped !== undefined && newlineTyped !== "\n" ? "↵" : !isLastLine ? "\u200b" : "\u200b"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transport & pointer-scrubbable timeline with mistake markers */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={finished ? "Replay" : playing ? "Pause" : "Play"}
          className="w-8 h-8 rounded-md bg-[var(--bg)] text-[var(--text)] hover:text-[var(--main)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          {finished ? (
            <RotateCcw size={14} />
          ) : playing ? (
            <Pause size={14} />
          ) : (
            <Play size={14} className="translate-x-[1px]" />
          )}
        </button>

        <div
          ref={scrubRef}
          role="slider"
          aria-label="Replay timeline"
          aria-valuemin={0}
          aria-valuemax={Math.round(compiled.totalDurationMs / 1000)}
          aria-valuenow={Math.round(elapsedMs / 1000)}
          tabIndex={0}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setPlaying(false);
            seekFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            seekFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setElapsedMs((v) => Math.min(compiled.totalDurationMs, v + 1000));
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              setElapsedMs((v) => Math.max(0, v - 1000));
            } else if (e.key === " ") {
              e.preventDefault();
              handleTogglePlay();
            }
          }}
          className="relative flex-1 h-2 rounded-full bg-[var(--bg)] cursor-pointer select-none overflow-hidden"
        >
          <div
            className="h-full bg-[var(--main)] rounded-full pointer-events-none"
            style={{ width: `${progressPct}%` }}
          />
          {compiled.mistakeTimestampsMs.map((ts, idx) => {
            const leftPct = Math.max(0, Math.min(100, (ts / compiled.totalDurationMs) * 100));
            return (
              <span
                key={`${ts}-${idx}`}
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[var(--error)]/80"
                style={{ left: `${leftPct}%` }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
