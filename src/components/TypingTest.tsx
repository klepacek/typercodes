"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import {
  AlignLeft,
  ChevronDown,
  Clock,
  Flame,
  GitBranch,
  Globe,
  MousePointer2,
  Quote,
  RotateCw,
  Triangle,
  Wrench,
} from "lucide-react";
import { useApp } from "./AppContext";
import { LANGUAGE_MAP } from "@/lib/languages";
import { LanguageIcon } from "./LanguageIcon";
import { tokenizeCode, type TokenKind } from "@/lib/generator/tokenizer";
import { generateProceduralSnippet } from "@/lib/generator";
import {
  TRACKED_SYMBOLS,
  calcAccuracy,
  calcConsistency,
  calcCpm,
  calcRawWpm,
  calcWpm,
  computeCharStats as computeScoredCharStats,
  evaluateAntiCheat,
  formatMetric,
  formatSpeed,
  getIncompleteTestReason,
  isStandardLeaderboardRun,
  isTrackedSequence,
} from "@/lib/scoring";
import { MobileSymbolBar } from "./MobileSymbolBar";
import { KeyboardKeymap, type LastPressedKey } from "./KeyboardKeymap";
import { CustomTooltip } from "./ui/CustomTooltip";
import { CustomCodeModal } from "./typing/CustomCodeModal";
import { CustomAmountModal } from "./typing/CustomAmountModal";
import { DailyStatusBar } from "./typing/DailyStatusBar";
import { playKeySound, playTimeWarningTick } from "@/lib/sound";
import { applyCustomThemeToDom, applyThemeToDom, getVisibleThemes } from "@/lib/themes";
import { CODE_FONT_MAP } from "@/lib/fonts";
import { computeAutoWriteStep, pickNearbyTypo } from "@/lib/autoWrite";
import {
  applyFunboxTransformsToCode,
  isPracticeOnlyConfig,
  resolveActiveFunboxes,
} from "@/lib/funboxes";
import { safeJson } from "@/lib/http";
import { trackAnalyticsEvent } from "@/lib/analyticsClient";
import { getBrowserTzOffsetMinutes, localDayString } from "@/lib/timezone";
import type {
  BigramDnaEntry,
  CodeSource,
  HighlightMode,
  IndicateTyposMode,
  LanguageId,
  SnippetResponse,
  SyntaxDnaEntry,
  TestMode,
  TypedEffectMode,
  XpGainPayload,
} from "@/lib/types";
import type { CompletedTestStats } from "./ResultsView";
import type { ReplayFrame } from "@/lib/replay";

const ResultsView = dynamic(
  () => import("./ResultsView").then((m) => m.ResultsView),
  { ssr: false }
);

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

interface CodeLineProps {
  line: ParsedLine;
  typedSlice: string;
  readAheadCursor: number;
  readAheadSpan: number;
  newlineTyped: string | undefined;
  isZen: boolean;
  isLastLine: boolean;
  lineNumbers: boolean;
  showWhitespaces: boolean;
  highlightMode: HighlightMode;
  blindMode: boolean;
  indicateTypos: IndicateTyposMode;
  hideExtraLetters?: boolean;
  matchedBracketIndices?: Set<number>;
  typedEffect: TypedEffectMode;
  flipTestColors: boolean;
  colorfulMode: boolean;
  highContrast: boolean;
  tapeMode: boolean;
  blockCaretIndex?: number;
  registerCharRef: (idx: number, el: HTMLSpanElement | null) => void;
}

const CodeLine = React.memo(function CodeLine({
  line,
  typedSlice,
  readAheadCursor,
  readAheadSpan,
  newlineTyped,
  isZen,
  isLastLine,
  lineNumbers,
  showWhitespaces,
  highlightMode,
  blindMode,
  indicateTypos,
  hideExtraLetters = false,
  matchedBracketIndices,
  typedEffect,
  flipTestColors,
  colorfulMode,
  highContrast,
  tapeMode,
  blockCaretIndex = -1,
  registerCharRef,
}: CodeLineProps) {
  return (
    <div
      data-tc-line={line.lineIdx}
      className={tapeMode ? "inline-flex items-baseline shrink-0" : "flex items-start min-h-[1.6em]"}
    >
      {lineNumbers && !tapeMode && (
        <span
          className="inline-block w-8 pr-4 text-right text-[var(--sub)]/45 select-none shrink-0 text-[0.72em]"
          style={{ lineHeight: 2.2 }}
        >
          {line.lineIdx + 1}
        </span>
      )}
      <div
        className={tapeMode ? "inline-flex items-baseline whitespace-pre" : "flex-1 min-w-0 whitespace-pre-wrap"}
        style={{ overflowWrap: "normal", wordBreak: "normal" }}
      >
        {line.segments.map((seg, segIdx) => {
          const renderChar = (localIdx: number) => {
            const ch = line.chars[localIdx]!;
            const absIdx = line.start + localIdx;
            const isTyped = localIdx < typedSlice.length;
            const typedChar = isTyped ? typedSlice[localIdx] : undefined;
            const isCorrect = isTyped && (isZen || typedChar === ch || blindMode);
            const isError = isTyped && !isZen && !blindMode && typedChar !== ch;
            const tok = line.tokenSlice[localIdx] ?? "plain";

            let color = flipTestColors
              ? "var(--text)"
              : highContrast
              ? "color-mix(in srgb, var(--text) 72%, var(--sub))"
              : "var(--sub)";
            if (isError) {
              color = colorfulMode ? "var(--error-colorful, var(--error))" : "var(--error)";
            } else if (isCorrect) {
              if (flipTestColors) {
                color = highContrast
                  ? "color-mix(in srgb, var(--text) 72%, var(--sub))"
                  : "var(--sub)";
              } else {
                color = highlightMode === "mono" && !colorfulMode ? "var(--text)" : typedTokenColorVar(tok);
              }
            } else if (highlightMode === "full" || colorfulMode) {
              color = tokenColorVar(tok);
            }

            const isBelowTypo = isError && indicateTypos === "below" && Boolean(typedChar);
            const safeTypedChar = typedChar === "\n" ? "↵" : typedChar;
            const isMatchingBracket = Boolean(matchedBracketIndices?.has(absIdx));
            const displayChar =
              isError && indicateTypos === "replace" && safeTypedChar && !hideExtraLetters
                ? safeTypedChar
                : isTyped && !isError && typedEffect === "dots"
                ? ch === " "
                  ? "·"
                  : "•"
                : ch === " " && showWhitespaces
                ? "·"
                : isError && ch === " " && !hideExtraLetters
                ? safeTypedChar
                : ch;

            const charOpacity =
              isTyped && !isError && typedEffect === "hide"
                ? 0
                : isTyped && !isError && typedEffect === "fade"
                ? 0.35
                : !isTyped &&
                  readAheadCursor >= 0 &&
                  absIdx >= readAheadCursor &&
                  absIdx < readAheadCursor + readAheadSpan
                ? readAheadSpan >= 14
                  ? 0.03
                  : 0.14
                : !isTyped && (highlightMode === "full" || colorfulMode) && !flipTestColors
                ? highContrast
                  ? 0.84
                  : colorfulMode
                  ? 0.58
                  : 0.48
                : 1;

            const isBlockActive = blockCaretIndex === absIdx;
            if (isBlockActive) {
              color = "var(--bg)";
            }

            return (
              <span
                key={localIdx}
                ref={(el) => registerCharRef(absIdx, el)}
                className={`tc-char ${isBlockActive ? "relative z-10 inline-block" : ""} ${
                  isBelowTypo || isMatchingBracket ? "relative inline-block" : ""
                }`.trim()}
                style={{
                  color,
                  opacity: isBlockActive ? 1 : charOpacity,
                  textDecoration:
                    (isError && highContrast) || isMatchingBracket ? "underline" : undefined,
                  backgroundColor:
                    isError && ch === " "
                      ? colorfulMode
                        ? "var(--error-extra-colorful, var(--error-extra))"
                        : "var(--error-extra)"
                      : undefined,
                  borderRadius: isError && ch === " " ? "2px" : undefined,
                }}
              >
                {displayChar}
                {isBelowTypo && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-[82%] text-[0.58em] leading-none text-[var(--error)] opacity-90"
                  >
                    {safeTypedChar === " " ? "·" : safeTypedChar}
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
        {/* Caret anchor at line end (shows red ↵ on genuine missed newline, muted dot/glyph in whitespace mode or tape mode) */}
        {(() => {
          const missedNewline =
            newlineTyped !== undefined && !isZen && !blindMode && newlineTyped !== "\n";
          const showGlyph = missedNewline || ((showWhitespaces || tapeMode) && !isLastLine);
          return (
            <span
              ref={(el) => registerCharRef(line.newlineIdx, el)}
              className={`inline-block select-none ${tapeMode && !isLastLine ? "mx-1.5" : ""}`}
              style={{
                width: showGlyph ? "0.65em" : "2px",
                color: missedNewline
                  ? colorfulMode
                    ? "var(--error-colorful, var(--error))"
                    : "var(--error)"
                  : "var(--sub)",
                backgroundColor: missedNewline
                  ? colorfulMode
                    ? "var(--error-extra-colorful, var(--error-extra))"
                    : "var(--error-extra)"
                  : undefined,
                borderRadius: missedNewline ? "2px" : undefined,
                opacity: missedNewline ? 0.9 : showGlyph ? 0.45 : 0,
              }}
            >
              {showGlyph ? "↵" : "\u200b"}
            </span>
          );
        })()}
      </div>
    </div>
  );
});

export function TypingTest() {
  const {
    prefs,
    updatePrefs,
    user,
    refreshAuth,
    refreshNotifications,
    notifyXpGain,
    setTypingActive,
    setResultScreenOpen,
    openPalette,
    paletteOpen,
    drawerOpen,
    supportOpen,
    changelogOpen,
    siteSettings,
    partnerThemeDefs,
    partnerLiveEditor,
    adminAutoWrite,
    stopAdminAutoWrite,
    activeTroll,
  } = useApp();
  const [runawayOffset, setRunawayOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [code, setCode] = useState<string>("");
  const [codeLanguage, setCodeLanguage] = useState<LanguageId | null>(null);
  const [snippetKey, setSnippetKey] = useState<number>(0);
  const [meta, setMeta] = useState<SnippetResponse["meta"]>({ source: "procedural" });
  const [loading, setLoading] = useState(true);
  const [showOutOfFocus, setShowOutOfFocus] = useState(false);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);

  // Typing session state
  const [typed, setTyped] = useState<string>("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedWholeSec, setElapsedWholeSec] = useState<number>(0);
  const [focused, setFocused] = useState(false);
  const [pageActive, setPageActive] = useState(true);
  const [finished, setFinished] = useState(false);
  const [exitingToResults, setExitingToResults] = useState(false);
  const [completedStats, setCompletedStats] = useState<CompletedTestStats | null>(null);
  const [activeWeakDrill, setActiveWeakDrill] = useState<string[]>([]);

  // Custom modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customModalFocus, setCustomModalFocus] = useState<"github" | "code">("code");
  const [moreModesOpen, setMoreModesOpen] = useState(false);
  const moreModesBtnRef = useRef<HTMLButtonElement>(null);
  const moreModesMenuRef = useRef<HTMLDivElement>(null);
  const [moreModesPos, setMoreModesPos] = useState<{ left: number; top: number } | null>(null);
  const [customCodeDraft, setCustomCodeDraft] = useState("");
  const [customUrlDraft, setCustomUrlDraft] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [customBusy, setCustomBusy] = useState(false);
  const [customAmountOpen, setCustomAmountOpen] = useState(false);
  const [customAmountDraft, setCustomAmountDraft] = useState("45");
  const [overrideTimeSec, setOverrideTimeSec] = useState<number | null>(null);
  const [overrideLines, setOverrideLines] = useState<number | null>(null);

  // Refs for DOM-measured GPU caret & high-frequency stats
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pauseStartedAtRef = useRef<number | null>(null);
  const pausedByEscRef = useRef<boolean>(false);
  const pageActiveRef = useRef(true);
  const autoInsertedIndicesRef = useRef<Set<number>>(new Set());
  const resultsExitTimerRef = useRef<number | null>(null);
  const restartBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    return () => {
      if (resultsExitTimerRef.current !== null) {
        window.clearTimeout(resultsExitTimerRef.current);
        resultsExitTimerRef.current = null;
      }
    };
  }, []);
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const caretElRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const tapeAnimRef = useRef<{
    currentStrip: number;
    targetStrip: number;
    currentCaretX: number;
    targetCaretX: number;
    caretY: number;
    initialized: boolean;
    rafId: number;
    lastTs: number;
    lastConfigKey: string;
  }>({
    currentStrip: 0,
    targetStrip: 0,
    currentCaretX: 0,
    targetCaretX: 0,
    caretY: 0,
    initialized: false,
    rafId: 0,
    lastTs: 0,
    lastConfigKey: "",
  });
  const [restartFocused, setRestartFocused] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [caretPos, setCaretPos] = useState<{ left: number; top: number; height: number; width: number }>({
    left: 0,
    top: 0,
    height: 28,
    width: 13,
  });
  const [scrollOffset, setScrollOffset] = useState(0);
  const [tapeResizeTick, setTapeResizeTick] = useState(0);
  const [errorPulse, setErrorPulse] = useState(0);
  const [isKeying, setIsKeying] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [pacePos, setPacePos] = useState<{ left: number; top: number; height: number } | null>(null);
  const [pbWpm, setPbWpm] = useState<number>(75);
  const [repeatPaceWpm, setRepeatPaceWpm] = useState<number | null>(null);
  const [lastPressedKey, setLastPressedKey] = useState<LastPressedKey | null>(null);
  const [recentAvg, setRecentAvg] = useState<{ wpm: number; acc: number; count: number } | null>(null);

  const lastRunWpmRef = useRef<number | null>(null);
  const burstTimesRef = useRef<number[]>([]);
  const keySeqRef = useRef<number>(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("typercodes:recent_avg_v1");
      if (!raw) return;
      const arr = JSON.parse(raw) as Array<{ wpm: number; acc: number }>;
      if (Array.isArray(arr) && arr.length > 0) {
        const w = arr.reduce((s, r) => s + (Number(r.wpm) || 0), 0) / arr.length;
        const a = arr.reduce((s, r) => s + (Number(r.acc) || 0), 0) / arr.length;
        setRecentAvg({ wpm: w, acc: a, count: arr.length });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const tabArmedRef = useRef<number>(0);
  const lastWarnedSecRef = useRef<number | null>(null);
  const usedAutoWriteRef = useRef(false);
  const autoWriteFakeRemainingRef = useRef<number | null>(null);
  const autoWriteInitialCountdownDoneRef = useRef(false);
  const autoWriteCompletedRunsRef = useRef(0);
  const autoWriteCodeRef = useRef(code);
  const autoWriteCfgRef = useRef(adminAutoWrite);
  const autoWriteHandlersRef = useRef<{
    processChar: (ch: string) => void;
    processEnter: (shiftKey?: boolean) => void;
    processBackspace: () => void;
    focusRestart: () => void;
    triggerFakeAbort: () => void;
  }>({
    processChar: () => undefined,
    processEnter: () => undefined,
    processBackspace: () => undefined,
    focusRestart: () => undefined,
    triggerFakeAbort: () => undefined,
  });
  autoWriteCodeRef.current = code;
  autoWriteCfgRef.current = adminAutoWrite;
  if (!adminAutoWrite.enabled) {
    autoWriteFakeRemainingRef.current = null;
    autoWriteInitialCountdownDoneRef.current = false;
    autoWriteCompletedRunsRef.current = 0;
  }
  const hasLoadedInitialSnippetRef = useRef<boolean>(false);
  const lastKeyMsRef = useRef<number>(0);
  const keyingTimerRef = useRef<number | null>(null);
  const typedRef = useRef<string>("");
  const totalKeystrokesRef = useRef<number>(0);
  const totalKeyErrorsRef = useRef<number>(0);
  const dnaMapRef = useRef<Map<string, SyntaxDnaEntry>>(new Map());
  const bigramMapRef = useRef<Map<string, BigramDnaEntry>>(new Map());
  const autoCloseStackRef = useRef<string[]>([]);
  const timelineRef = useRef<Array<{ sec: number; wpm: number; raw: number; errors: number }>>([]);
  const userPbsRef = useRef<Record<string, number>>({});
  const userPbsLoadedRef = useRef<boolean>(false);
  const replayLastPerfRef = useRef<number>(0);
  const replayFramesRef = useRef<ReplayFrame[]>([]);
  const keyDownTsMapRef = useRef<Map<string, number>>(new Map());
  const telemetryRef = useRef<{
    untrustedEvents: number;
    pasteAttempts: number;
    maxBurstChars: number;
    lastKeyTs: number;
    intervals: number[];
    dwells: number[];
    imeComposed: boolean;
    sawKeyboard: boolean;
    sawTouch: boolean;
  }>({
    untrustedEvents: 0,
    pasteAttempts: 0,
    maxBurstChars: 0,
    lastKeyTs: 0,
    intervals: [],
    dwells: [],
    imeComposed: false,
    sawKeyboard: false,
    sawTouch: false,
  });
  const errorsInCurrentSecRef = useRef<number>(0);
  const appendingMoreRef = useRef<boolean>(false);
  const startTrackedRef = useRef<boolean>(false);
  const runSeqRef = useRef<number>(0);
  const githubPrefetchRef = useRef<{ key: string; data: SnippetResponse } | null>(null);
  const githubPrefetchInFlightRef = useRef<string | null>(null);
  const recentArchetypesRef = useRef<string[]>([]);
  const archetypesByLangRef = useRef<Record<string, string[]>>({});
  const recentDomainsRef = useRef<string[]>([]);
  const recentFingerprintsRef = useRef<string[]>([]);
  const recentHydratedRef = useRef<boolean>(false);
  const lastLangRef = useRef<string>(prefs.language);

  if (!recentHydratedRef.current && typeof window !== "undefined") {
    recentHydratedRef.current = true;
    try {
      const raw = window.sessionStorage.getItem("tc:recent_gen");
      if (raw) {
        const parsed = JSON.parse(raw) as {
          archetypesByLang?: Record<string, string[]>;
          archetypes?: string[];
          domains?: string[];
          fingerprints?: string[];
        };
        if (parsed.archetypesByLang && typeof parsed.archetypesByLang === "object") {
          archetypesByLangRef.current = parsed.archetypesByLang;
          const langHist = parsed.archetypesByLang[prefs.language];
          if (Array.isArray(langHist)) {
            recentArchetypesRef.current = langHist.slice(-18);
          }
        } else if (Array.isArray(parsed.archetypes)) {
          recentArchetypesRef.current = parsed.archetypes.slice(-18);
          archetypesByLangRef.current[prefs.language] = recentArchetypesRef.current;
        }
        if (Array.isArray(parsed.domains)) {
          recentDomainsRef.current = parsed.domains.slice(-14);
        }
        if (Array.isArray(parsed.fingerprints)) {
          recentFingerprintsRef.current = parsed.fingerprints.slice(-16);
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  if (lastLangRef.current !== prefs.language) {
    archetypesByLangRef.current[lastLangRef.current] = recentArchetypesRef.current.slice(-18);
    lastLangRef.current = prefs.language;
    recentArchetypesRef.current = (archetypesByLangRef.current[prefs.language] ?? []).slice(-18);
  }

  const persistRecentGen = useCallback(() => {
    try {
      archetypesByLangRef.current[lastLangRef.current] = recentArchetypesRef.current.slice(-18);
      window.sessionStorage.setItem(
        "tc:recent_gen",
        JSON.stringify({
          archetypesByLang: archetypesByLangRef.current,
          domains: recentDomainsRef.current.slice(-14),
          fingerprints: recentFingerprintsRef.current.slice(-16),
        })
      );
    } catch {
      // ignore storage errors
    }
  }, []);

  const fingerprintCode = useCallback((raw: string) => {
    const compact = raw.replace(/\s+/g, "");
    return `${compact.length}:${compact.slice(0, 120)}`;
  }, []);

  typedRef.current = typed;

  const registerCharRef = useCallback((idx: number, el: HTMLSpanElement | null) => {
    if (el) charRefs.current.set(idx, el);
    else charRefs.current.delete(idx);
  }, []);

  const activeTimeLimit = overrideTimeSec ?? prefs.timeSubMode;

  const targetLinesForMode = useMemo(() => {
    if (prefs.mode === "lines") return overrideLines ?? prefs.linesSubMode;
    if (prefs.mode === "snippet") {
      return prefs.snippetSubMode === "short" ? 8 : prefs.snippetSubMode === "long" ? 26 : 15;
    }
    if (prefs.mode === "time") return activeTimeLimit >= 60 ? 28 : 18;
    if (prefs.mode === "github") return 14;
    if (prefs.mode === "daily") return 16;
    return 14;
  }, [prefs.mode, prefs.linesSubMode, prefs.snippetSubMode, activeTimeLimit, overrideLines]);

  const markKeying = useCallback(() => {
    setIsKeying(true);
    if (keyingTimerRef.current !== null) {
      window.clearTimeout(keyingTimerRef.current);
    }
    keyingTimerRef.current = window.setTimeout(() => {
      setIsKeying(false);
    }, 500);
  }, []);

  useEffect(() => {
    const pauseForFocusLoss = () => {
      if (!pageActiveRef.current) return;
      pageActiveRef.current = false;
      if (startedAt && !finished && pauseStartedAtRef.current === null) {
        pauseStartedAtRef.current = Date.now();
      }
      setPageActive(false);
      setFocused(false);
      setTypingActive(false);
    };

    const resumeAfterFocus = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      if (
        pausedByEscRef.current ||
        paletteOpen ||
        drawerOpen ||
        supportOpen ||
        changelogOpen ||
        customModalOpen ||
        customAmountOpen
      ) {
        return;
      }
      pageActiveRef.current = true;
      const pausedAt = pauseStartedAtRef.current;
      if (pausedAt !== null) {
        const pausedDuration = Math.max(0, Date.now() - pausedAt);
        pauseStartedAtRef.current = null;
        if (startedAt && !finished) {
          setStartedAt((current) => current === null ? null : current + pausedDuration);
          setFocused(true);
          requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
        }
      }
      setPageActive(true);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") pauseForFocusLoss();
      else resumeAfterFocus();
    };

    window.addEventListener("blur", pauseForFocusLoss);
    window.addEventListener("focus", resumeAfterFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", pauseForFocusLoss);
      window.removeEventListener("focus", resumeAfterFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [changelogOpen, customAmountOpen, customModalOpen, drawerOpen, finished, paletteOpen, setTypingActive, startedAt, supportOpen]);

  // Always restore chrome on unmount (e.g. navigating from / to /admin via command palette)
  useEffect(() => () => setTypingActive(false), [setTypingActive]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    return () => {
      if (keyingTimerRef.current !== null) {
        window.clearTimeout(keyingTimerRef.current);
      }
    };
  }, []);

  const resetSessionState = useCallback(() => {
    runSeqRef.current += 1;
    if (resultsExitTimerRef.current !== null) {
      window.clearTimeout(resultsExitTimerRef.current);
      resultsExitTimerRef.current = null;
    }
    setExitingToResults(false);
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/r/")) {
      window.history.replaceState(null, "", "/");
    }
    setTyped("");
    typedRef.current = "";
    tabArmedRef.current = 0;
    setStartedAt(null);
    pauseStartedAtRef.current = null;
    pausedByEscRef.current = false;
    autoInsertedIndicesRef.current = new Set();
    setElapsedWholeSec(0);
    setFinished(false);
    setCompletedStats(null);
    setScrollOffset(0);
    setPacePos(null);
    setIsKeying(false);
    burstTimesRef.current = [];
    if (scrollWrapRef.current) scrollWrapRef.current.scrollTop = 0;
    setTypingActive(false);
    totalKeystrokesRef.current = 0;
    totalKeyErrorsRef.current = 0;
    lastKeyMsRef.current = 0;
    dnaMapRef.current = new Map();
    bigramMapRef.current = new Map();
    autoCloseStackRef.current = [];
    timelineRef.current = [];
    keyDownTsMapRef.current.clear();
    telemetryRef.current = {
      untrustedEvents: 0,
      pasteAttempts: 0,
      maxBurstChars: 0,
      lastKeyTs: 0,
      intervals: [],
      dwells: [],
      imeComposed: false,
      sawKeyboard: false,
      sawTouch: false,
    };
    errorsInCurrentSecRef.current = 0;
    appendingMoreRef.current = false;
    startTrackedRef.current = false;
    lastWarnedSecRef.current = null;
    usedAutoWriteRef.current = false;
    replayLastPerfRef.current = 0;
    replayFramesRef.current = [];
  }, [setTypingActive]);

  const resumePausedSession = () => {
    const pausedAt = pauseStartedAtRef.current;
    if (pausedAt !== null) {
      const pausedDuration = Math.max(0, Date.now() - pausedAt);
      pauseStartedAtRef.current = null;
      setStartedAt((current) => current === null ? null : current + pausedDuration);
    }
    pausedByEscRef.current = false;
    pageActiveRef.current = true;
    setPageActive(true);
  };

  // Caps Lock indicator listener
  useEffect(() => {
    const syncCaps = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === "function") {
        setCapsLockOn(e.getModifierState("CapsLock"));
      }
    };
    window.addEventListener("keydown", syncCaps);
    window.addEventListener("keyup", syncCaps);
    return () => {
      window.removeEventListener("keydown", syncCaps);
      window.removeEventListener("keyup", syncCaps);
    };
  }, []);

  const applySnippetData = useCallback(
    (data: SnippetResponse) => {
      charRefs.current.clear();
      if (data.meta?.archetype) {
        recentArchetypesRef.current = [
          ...recentArchetypesRef.current.filter((a) => a !== data.meta.archetype),
          data.meta.archetype,
        ].slice(-18);
      }
      if (data.meta?.domain) {
        recentDomainsRef.current = [
          ...recentDomainsRef.current.filter((d) => d !== data.meta.domain),
          data.meta.domain,
        ].slice(-14);
      }
      if (data.code) {
        const fp = fingerprintCode(data.code);
        recentFingerprintsRef.current = [
          ...recentFingerprintsRef.current.filter((f) => f !== fp),
          fp,
        ].slice(-16);
      }
      persistRecentGen();
      let nextCode = data.code || "";
      const activeFbs = resolveActiveFunboxes(prefs);
      if (activeTroll?.forceFunbox && !activeFbs.includes(activeTroll.forceFunbox)) {
        activeFbs.push(activeTroll.forceFunbox);
      }
      nextCode = applyFunboxTransformsToCode(nextCode, activeFbs, data.meta?.seed || 1337);
      setRepeatPaceWpm(null);
      resetSessionState();
      setCode(nextCode);
      setCodeLanguage(
        data.meta?.source === "github" && data.language ? data.language : null
      );
      setSnippetKey((k) => k + 1);
      setMeta(data.meta || { source: "procedural" });
      if (hasLoadedInitialSnippetRef.current && prefs.randomTheme !== "off") {
        if (prefs.randomTheme === "custom") {
          const pool = prefs.savedCustomThemes ?? [];
          if (pool.length > 0) {
            const picked = pool[Math.floor(Math.random() * pool.length)]!;
            applyCustomThemeToDom(picked.colors);
          } else {
            applyCustomThemeToDom(prefs.customTheme);
          }
        } else {
          const visibleThemes = getVisibleThemes(siteSettings.seasonal, partnerThemeDefs);
          const prefersLight =
            typeof window !== "undefined" &&
            Boolean(window.matchMedia?.("(prefers-color-scheme: light)").matches);
          const pool =
            prefs.randomTheme === "dark"
              ? visibleThemes.filter((t) => !t.isLight)
              : prefs.randomTheme === "light"
              ? visibleThemes.filter((t) => Boolean(t.isLight))
              : prefs.randomTheme === "auto"
              ? visibleThemes.filter((t) => (prefersLight ? Boolean(t.isLight) : !t.isLight))
              : prefs.randomTheme === "favorite"
              ? visibleThemes.filter((t) => prefs.favoriteThemes.includes(t.id))
              : visibleThemes;
          if (pool.length > 0) {
            const picked = pool[Math.floor(Math.random() * pool.length)]!;
            applyThemeToDom(picked.id, partnerThemeDefs);
          }
        }
      }
      hasLoadedInitialSnippetRef.current = true;
      if (data.meta?.fallbackReason) {
        setLoadNotice(data.meta.fallbackReason);
      }
      setLoading(false);
      setFocused(true);
      setRestartFocused(false);
      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    },
    [
      activeTroll?.forceFunbox,
      partnerThemeDefs,
      prefs.customTheme,
      prefs.favoriteThemes,
      prefs.funbox,
      prefs.randomTheme,
      prefs.savedCustomThemes,
      resetSessionState,
      siteSettings.seasonal,
    ]
  );

  const prefetchGithub = useCallback((ghKey: string, url: string) => {
    if (githubPrefetchInFlightRef.current === ghKey) return;
    if (githubPrefetchRef.current?.key === ghKey) return;
    githubPrefetchInFlightRef.current = ghKey;
    void fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? safeJson<SnippetResponse | null>(r, null) : null))
      .then((data) => {
        if (data && data.code) {
          githubPrefetchRef.current = { key: ghKey, data };
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (githubPrefetchInFlightRef.current === ghKey) {
          githubPrefetchInFlightRef.current = null;
        }
      });
  }, []);

  const fetchSnippet = useCallback(
    async (opts?: { weak?: string[]; customUrl?: string; modeOverride?: TestMode }): Promise<{ ok: boolean; error?: string }> => {
      const mode = opts?.modeOverride ?? prefs.mode;
      if (mode === "zen") {
        setLoading(false);
        setCode("");
        setCodeLanguage(null);
        setMeta({ source: "procedural" });
        setLoadNotice(null);
        resetSessionState();
        return { ok: true };
      }
      if (mode === "custom" && !opts?.customUrl) {
        setLoading(false);
        if (!code) setCustomModalOpen(true);
        return { ok: true };
      }

      setLoadNotice(null);

      // Instant 0ms synchronous procedural generation (no network roundtrip!)
      if (!opts?.customUrl && mode !== "github") {
        const weakSymbols =
          opts?.weak && opts.weak.length > 0
            ? opts.weak
            : prefs.funbox === "weakspot"
            ? ["{}", "()", "[]", "=>", "!=", "==", "::"]
            : undefined;
        let data = generateProceduralSnippet({
          language: prefs.language,
          targetLines: targetLinesForMode,
          strictLineCount: mode === "lines",
          includeComments: prefs.includeComments,
          includeTypes: prefs.includeTypes,
          symbolBoost: prefs.symbolBoost || prefs.funbox === "weakspot",
          weakSymbols,
          excludeArchetypes: mode !== "daily" ? recentArchetypesRef.current : undefined,
          excludeDomains: mode !== "daily" ? recentDomainsRef.current : undefined,
          daily: mode === "daily",
          dailyDate: mode === "daily" ? localDayString() : undefined,
        });
        if (mode !== "daily" && data.code) {
          for (let attempt = 0; attempt < 4; attempt++) {
            const fp = fingerprintCode(data.code);
            if (!recentFingerprintsRef.current.includes(fp)) break;
            data = generateProceduralSnippet({
              language: prefs.language,
              targetLines: targetLinesForMode,
              strictLineCount: mode === "lines",
              includeComments: prefs.includeComments,
              includeTypes: prefs.includeTypes,
              symbolBoost: prefs.symbolBoost || prefs.funbox === "weakspot",
              weakSymbols,
              excludeArchetypes: recentArchetypesRef.current,
              excludeDomains: recentDomainsRef.current,
            });
          }
        }
        applySnippetData(data);
        return { ok: true };
      }

      const ghUrl = opts?.customUrl
        ? `/api/snippets/github?lang=${encodeURIComponent(prefs.language)}&lines=${targetLinesForMode}&comments=${prefs.includeComments ? "1" : "0"}&url=${encodeURIComponent(opts.customUrl)}`
        : `/api/snippets/github?lang=${encodeURIComponent(prefs.language)}&lines=${targetLinesForMode}&comments=${prefs.includeComments ? "1" : "0"}`;
      const ghKey = `${prefs.language}:${targetLinesForMode}:${prefs.includeComments ? 1 : 0}`;

      // Serve prefetched GitHub snippet instantly on restart
      if (!opts?.customUrl && githubPrefetchRef.current?.key === ghKey) {
        const cached = githubPrefetchRef.current.data;
        githubPrefetchRef.current = null;
        applySnippetData(cached);
        prefetchGithub(ghKey, ghUrl);
        return { ok: true };
      }

      setLoading(true);
      try {
        const res = await fetch(ghUrl, { cache: "no-store" });
        const payload = await safeJson<(SnippetResponse & { error?: string }) | { error?: string } | null>(res, null);
        if (!res.ok) {
          const errMsg =
            (payload && "error" in payload && typeof payload.error === "string" && payload.error) ||
            "could not load code snippet. try again or check the url.";
          if (!opts?.customUrl) {
            setLoadNotice(errMsg);
          }
          return { ok: false, error: errMsg };
        }
        if (!payload || !("code" in payload) || !payload.code) {
          const errMsg =
            (payload && "error" in payload && typeof payload.error === "string" && payload.error) ||
            "could not load code snippet from github.";
          if (!opts?.customUrl) {
            setLoadNotice(errMsg);
          }
          return { ok: false, error: errMsg };
        }
        applySnippetData(payload);
        if (!opts?.customUrl) {
          prefetchGithub(ghKey, ghUrl);
        }
        return { ok: true };
      } catch {
        const errMsg = "could not reach github. check your connection and try again.";
        if (!opts?.customUrl) {
          setLoadNotice(errMsg);
        }
        return { ok: false, error: errMsg };
      } finally {
        setLoading(false);
        if (!opts?.customUrl) {
          setFocused(true);
          setRestartFocused(false);
          requestAnimationFrame(() => {
            inputRef.current?.focus({ preventScroll: true });
          });
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      applySnippetData,
      prefetchGithub,
      prefs.language,
      prefs.mode,
      prefs.includeComments,
      prefs.includeTypes,
      prefs.symbolBoost,
      prefs.funbox,
      targetLinesForMode,
      resetSessionState,
    ]
  );

  // Fetch new snippet whenever relevant config changes
  useEffect(() => {
    setActiveWeakDrill([]);
    void fetchSnippet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    prefs.language,
    prefs.mode,
    prefs.timeSubMode,
    prefs.linesSubMode,
    prefs.snippetSubMode,
    prefs.includeComments,
    prefs.includeTypes,
    prefs.symbolBoost,
    prefs.funbox,
  ]);

  // Debounced out-of-focus blur/overlay (matches Monkeytype: no flash during Tab + Enter restart)
  useEffect(() => {
    if (focused || loading || finished) {
      setShowOutOfFocus(false);
      return;
    }
    const id = window.setTimeout(() => {
      setShowOutOfFocus(true);
    }, 550);
    return () => window.clearTimeout(id);
  }, [focused, loading, finished]);

  // Track test start once per session (captures started-but-unfinished runs too)
  useEffect(() => {
    if (!startedAt || startTrackedRef.current) return;
    startTrackedRef.current = true;
    trackAnalyticsEvent({
      eventType: "test_start",
      path: "/",
      language: prefs.language,
      mode: prefs.mode,
      source: prefs.mode === "custom" ? "custom" : meta.source || "procedural",
    });
  }, [meta.source, prefs.language, prefs.mode, startedAt]);

  // Restore chrome only when test ends, pauses, blurs (not when tabbing to restart), or command palette opens
  useEffect(() => {
    if (!startedAt || finished || !pageActive || (!focused && !restartFocused) || paletteOpen || drawerOpen) {
      setTypingActive(false);
    } else {
      setTypingActive(true);
    }
  }, [startedAt, finished, pageActive, focused, restartFocused, paletteOpen, drawerOpen, setTypingActive]);

  // Clicking top-left brand logo or keyboard icon while already on "/" resets results/session
  useEffect(() => {
    const onHomeReset = () => {
      if (finished || startedAt || activeWeakDrill.length > 0) {
        setActiveWeakDrill([]);
        void fetchSnippet();
      } else {
        inputRef.current?.focus({ preventScroll: true });
        setFocused(true);
      }
    };
    window.addEventListener("typercodes:home-reset", onHomeReset);
    return () => window.removeEventListener("typercodes:home-reset", onHomeReset);
  }, [activeWeakDrill.length, fetchSnippet, finished, startedAt]);

  // Global Tab -> highlight restart icon (both idle and while writing); type-anywhere-to-focus
  useEffect(() => {
    const onWindowKey = (e: KeyboardEvent) => {
      if (
        paletteOpen ||
        drawerOpen ||
        supportOpen ||
        changelogOpen ||
        customModalOpen ||
        customAmountOpen ||
        finished
      ) {
        return;
      }
      const activeEl = document.activeElement;
      const tag = (activeEl?.tagName || "").toLowerCase();
      const isFormField = tag === "input" || tag === "textarea" || tag === "select";
      const isTypingInput = activeEl === inputRef.current;

      if (e.key === "Tab" && (!isFormField || isTypingInput)) {
        if (prefs.quickRestart === "esc") {
          // AppContext handles Tab as command line when quickRestart === "esc"
          return;
        }
        if (prefs.quickRestart === "tab") {
          e.preventDefault();
          if (prefs.mode === "custom" || (prefs.repeatQuotes === "typing" && startedAt && !finished)) {
            if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
              setRepeatPaceWpm(lastRunWpmRef.current);
            }
            resetSessionState();
            inputRef.current?.focus({ preventScroll: true });
          } else {
            void fetchSnippet({ weak: activeWeakDrill });
          }
          return;
        }
        // Only jump to Restart on Tab when typing (input/body), so continuing Tab cycles naturally through footer and page controls
        if (!e.shiftKey && (isTypingInput || activeEl === document.body || activeEl === document.documentElement)) {
          e.preventDefault();
          tabArmedRef.current = Date.now();
          setRestartFocused(true);
          restartBtnRef.current?.focus({ preventScroll: true });
        }
        return;
      }

      if (e.key === "Escape" && (!isFormField || isTypingInput)) {
        if (prefs.quickRestart === "esc") {
          e.preventDefault();
          if (prefs.mode === "custom" || (prefs.repeatQuotes === "typing" && startedAt && !finished)) {
            if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
              setRepeatPaceWpm(lastRunWpmRef.current);
            }
            resetSessionState();
            inputRef.current?.focus({ preventScroll: true });
          } else {
            void fetchSnippet({ weak: activeWeakDrill });
          }
          return;
        }

        if (startedAt && !finished && pageActiveRef.current) {
          // Freeze timer and chrome immediately, then let AppContext open the command palette
          pauseStartedAtRef.current = Date.now();
          pausedByEscRef.current = true;
          pageActiveRef.current = false;
          setPageActive(false);
          setFocused(false);
          setTypingActive(false);
          inputRef.current?.blur();
          return;
        }
      }

      if (isFormField && !isTypingInput) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") return;

      if (activeEl === restartBtnRef.current && (e.key === "Enter" || e.key === " ")) {
        // Let the restart button's own onClick handle restarting
        return;
      }

      if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
        tabArmedRef.current = 0;
        resumePausedSession();
        setRestartFocused(false);
        inputRef.current?.focus({ preventScroll: true });
        setFocused(true);
      }
    };
    window.addEventListener("keydown", onWindowKey, true);
    return () => window.removeEventListener("keydown", onWindowKey, true);
  }, [paletteOpen, drawerOpen, supportOpen, changelogOpen, customModalOpen, customAmountOpen, finished, startedAt, prefs.quickRestart, prefs.mode, activeWeakDrill, fetchSnippet, resetSessionState, setTypingActive]);

  // Pre-compute tokenized lines only when snippet or language changes (not on every keypress!)
  const effectiveLanguage = codeLanguage || prefs.language;
  const sourceForLines = prefs.mode === "zen" ? typed : code;
  const parsedLines = useMemo<ParsedLine[]>(() => {
    const toks = tokenizeCode(sourceForLines, effectiveLanguage);
    const rawLines = sourceForLines.split("\n");
    let cursor = 0;
    return rawLines.map((text, lineIdx) => {
      const start = cursor;
      const len = text.length;
      cursor += len + 1;
      const chars = text.split("");
      const segments: LineSegment[] = [];
      for (let i = 0; i < chars.length; i++) {
        const isSpace = chars[i] === " ";
        const last = segments[segments.length - 1];
        if (last && last.isSpace === isSpace) {
          last.localIndices.push(i);
        } else {
          segments.push({ isSpace, localIndices: [i] });
        }
      }
      return {
        lineIdx,
        start,
        newlineIdx: start + len,
        chars,
        segments,
        tokenSlice: toks.slice(start, start + len),
      };
    });
  }, [sourceForLines, effectiveLanguage]);

  const computeCharStats = useCallback(
    (typedStr: string, targetStr: string) => {
      if (prefs.mode === "zen") {
        return {
          correct: typedStr.length,
          incorrect: 0,
          extra: 0,
          missed: 0,
        };
      }
      return computeScoredCharStats(typedStr, targetStr, autoInsertedIndicesRef.current);
    },
    [prefs.mode]
  );

  const finishTest = useCallback(
    async (finalTyped: string, explicitDurationSec?: number) => {
      if (finished || resultsExitTimerRef.current !== null) return;
      const thisRunSeq = runSeqRef.current;
      setTypingActive(false);
      setResultScreenOpen(true);

      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reducedMotion) {
        setFinished(true);
      } else {
        setExitingToResults(true);
        resultsExitTimerRef.current = window.setTimeout(() => {
          resultsExitTimerRef.current = null;
          if (runSeqRef.current === thisRunSeq) {
            setFinished(true);
            setExitingToResults(false);
          }
        }, 135);
      }

      const endMs = Date.now();
      const activePauseMs =
        pauseStartedAtRef.current !== null ? Math.max(0, endMs - pauseStartedAtRef.current) : 0;
      const durationSec = Math.max(
        0.5,
        explicitDurationSec ?? (startedAt ? (endMs - startedAt - activePauseMs) / 1000 : 1)
      );
      const charStats = computeCharStats(finalTyped, code);
      const wpm = calcWpm(charStats.correct, durationSec);
      const rawChars = Math.max(
        totalKeystrokesRef.current,
        Math.max(0, finalTyped.length - autoInsertedIndicesRef.current.size)
      );
      const rawWpm = calcRawWpm(rawChars, durationSec);
      const cpm = calcCpm(charStats.correct, durationSec);
      const accuracy = calcAccuracy(
        Math.max(0, totalKeystrokesRef.current - totalKeyErrorsRef.current),
        totalKeystrokesRef.current || finalTyped.length
      );
      const timeline = [...timelineRef.current];
      const finalSec = Math.max(1, Math.round(durationSec));
      if (timeline.length === 0 || timeline[timeline.length - 1]!.sec < finalSec) {
        timeline.push({
          sec: finalSec,
          wpm,
          raw: rawWpm,
          errors: errorsInCurrentSecRef.current,
        });
      }
      const consistency = calcConsistency(timeline.map((t) => t.raw));

      const isCustomSource =
        prefs.mode === "custom" || meta.source === "custom" || Boolean(meta.isCustom);

      const subMode =
        prefs.mode === "time"
          ? `${activeTimeLimit}`
          : prefs.mode === "lines"
          ? `${overrideLines ?? prefs.linesSubMode}`
          : prefs.mode === "snippet"
          ? prefs.snippetSubMode
          : prefs.mode === "github" && isCustomSource
          ? "custom"
          : prefs.mode;

      const practiceOnlyRun = isPracticeOnlyConfig(prefs) || activeWeakDrill.length > 0;
      const source: CodeSource = isCustomSource ? "custom" : meta.source || "procedural";
      const isRanked = !practiceOnlyRun && isStandardLeaderboardRun(prefs.mode, subMode, source);

      const syntaxDna = Array.from(dnaMapRef.current.values());
      const bigrams = Array.from(bigramMapRef.current.values());

      const discardReason =
        prefs.mode !== "zen"
          ? getIncompleteTestReason({
              durationSec,
              charsCorrect: charStats.correct,
              charsIncorrect: charStats.incorrect,
              charsExtra: charStats.extra,
            })
          : null;

      const tel = telemetryRef.current;
      const samples = tel.intervals;
      let intervalMeanMs: number | undefined;
      let intervalStdDevMs: number | undefined;
      let intervalMinMs: number | undefined;
      if (samples.length > 0) {
        const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
        const variance = samples.reduce((a, v) => a + (v - mean) ** 2, 0) / samples.length;
        intervalMeanMs = Math.round(mean);
        intervalStdDevMs = Math.round(Math.sqrt(variance) * 10) / 10;
        intervalMinMs = Math.round(Math.min(...samples));
      }
      const dwellSamples = tel.dwells;
      let dwellMeanMs: number | undefined;
      let dwellStdDevMs: number | undefined;
      if (dwellSamples.length > 0) {
        const mean = dwellSamples.reduce((a, b) => a + b, 0) / dwellSamples.length;
        const variance = dwellSamples.reduce((a, v) => a + (v - mean) ** 2, 0) / dwellSamples.length;
        dwellMeanMs = Math.round(mean * 10) / 10;
        dwellStdDevMs = Math.round(Math.sqrt(variance) * 10) / 10;
      }
      const telemetryPayload = {
        untrustedEvents: tel.untrustedEvents,
        pasteAttempts: tel.pasteAttempts,
        maxBurstChars: tel.maxBurstChars,
        intervalSampleCount: samples.length,
        ...(intervalMeanMs !== undefined ? { intervalMeanMs } : {}),
        ...(intervalStdDevMs !== undefined ? { intervalStdDevMs } : {}),
        ...(intervalMinMs !== undefined ? { intervalMinMs } : {}),
        ...(dwellMeanMs !== undefined ? { dwellMeanMs } : {}),
        ...(dwellStdDevMs !== undefined ? { dwellStdDevMs } : {}),
        imeComposed: tel.imeComposed,
        inputDevice:
          tel.sawTouch && tel.sawKeyboard
            ? ("mixed" as const)
            : tel.sawTouch
            ? ("touch" as const)
            : ("keyboard" as const),
      };

      const pbKey = `${prefs.language}:${prefs.mode}:${subMode}`;

      // Local guest PB tracking & optimistic user PB check (ranked modes only)
      let localNewPb = false;
      let optimisticUserPb = false;
      if (isRanked && !discardReason) {
        if (!user) {
          try {
            const key = "typercodes:pbs";
            const map = JSON.parse(localStorage.getItem(key) || "{}") as Record<string, number>;
            const prev = map[pbKey];
            if (prev === undefined || wpm > prev) {
              localNewPb = true;
              map[pbKey] = wpm;
              localStorage.setItem(key, JSON.stringify(map));
            }
          } catch {
            // ignore
          }
        } else {
          const localCheck = evaluateAntiCheat({
            wpm,
            rawWpm,
            cpm,
            accuracy,
            consistency,
            charsCorrect: charStats.correct,
            charsIncorrect: charStats.incorrect,
            charsExtra: charStats.extra,
            charsMissed: charStats.missed,
            durationSec,
            language: prefs.language,
            mode: prefs.mode,
            subMode,
            source,
            practiceOnly: practiceOnlyRun,
            targetCode: code,
            timeline,
            telemetry: telemetryPayload,
          });
          const prevUserBest = userPbsRef.current[pbKey];
          optimisticUserPb =
            !localCheck.isFlagged &&
            (userPbsLoadedRef.current
              ? prevUserBest === undefined || wpm > prevUserBest
              : prevUserBest !== undefined && wpm > prevUserBest);
        }
      }

      const prevPbWpm = user ? (userPbsRef.current[pbKey] ?? null) : null;
      const wasAdminAutoWrite = Boolean(user?.role === "admin" && usedAutoWriteRef.current);
      const skipAutoWriteSave = wasAdminAutoWrite && !autoWriteCfgRef.current.countForStats;
      if (wasAdminAutoWrite) {
        autoWriteCompletedRunsRef.current += 1;
        const limit = autoWriteCfgRef.current.stopAfterRuns ?? 0;
        if (limit > 0 && autoWriteCompletedRunsRef.current >= limit) {
          stopAdminAutoWrite();
        } else if (limit === 0) {
          // Continuous when 0, unless user stops with Cmd+B / Ctrl+B
        }
      }

      const payload: CompletedTestStats = {
        language: prefs.language,
        mode: prefs.mode,
        subMode,
        source,
        sourceRepo: meta.repo,
        wpm,
        rawWpm,
        cpm,
        accuracy,
        consistency,
        charsCorrect: charStats.correct,
        charsIncorrect: charStats.incorrect,
        charsExtra: charStats.extra,
        charsMissed: charStats.missed,
        durationSec,
        timeline,
        syntaxDna,
        bigrams,
        targetCode: code,
        typedCode: finalTyped,
        isNewPb: !discardReason && !skipAutoWriteSave ? (user ? optimisticUserPb : localNewPb) : false,
        prevPbWpm,
        discardReason,
        autoWritePreview: skipAutoWriteSave,
        snippetSeed: meta.seed,
        targetLines: targetLinesForMode,
        includeComments: prefs.includeComments,
        includeTypes: prefs.includeTypes,
        symbolBoost: prefs.symbolBoost,
      };

      setCompletedStats(payload);
      if (skipAutoWriteSave) {
        return;
      }
      if (prefs.mode !== "zen" && !discardReason && wpm > 0) {
        lastRunWpmRef.current = wpm;
        try {
          const raw = window.localStorage.getItem("typercodes:recent_avg_v1");
          const prev = raw ? (JSON.parse(raw) as Array<{ wpm: number; acc: number }>) : [];
          const next = [...(Array.isArray(prev) ? prev : []), { wpm, acc: accuracy }].slice(-10);
          window.localStorage.setItem("typercodes:recent_avg_v1", JSON.stringify(next));
          const avgW = next.reduce((s, r) => s + (Number(r.wpm) || 0), 0) / next.length;
          const avgA = next.reduce((s, r) => s + (Number(r.acc) || 0), 0) / next.length;
          setRecentAvg({ wpm: avgW, acc: avgA, count: next.length });
        } catch {
          // ignore storage errors
        }
      }

      // Fire privacy-friendly completion beacon (includes zen mode)
      trackAnalyticsEvent({
        eventType: "test_complete",
        path: "/",
        language: prefs.language,
        mode: prefs.mode,
        source,
      });

      if (prefs.mode !== "zen" && !discardReason) {
        try {
          const res = await fetch("/api/results", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...payload,
              practiceOnly: practiceOnlyRun,
              tzOffset: getBrowserTzOffsetMinutes(),
              dailyDate: prefs.mode === "daily" ? localDayString() : undefined,
              telemetry: telemetryPayload,
              replayFrames: replayFramesRef.current,
              ...(wasAdminAutoWrite && autoWriteCfgRef.current.countForStats
                ? { adminAutoWrite: true }
                : {}),
            }),
          });
          if (res.ok) {
            const savedData = await safeJson<{
              saved?: boolean;
              guest?: boolean;
              id?: string;
              isFlagged?: boolean;
              flagReason?: string | null;
              isNewPb?: boolean;
              hasReplay?: boolean;
              notificationsCreated?: number;
              unlockedAchievements?: CompletedTestStats["unlockedAchievements"];
              rankUp?: CompletedTestStats["rankUp"];
              streakMilestone?: number | null;
              streak?: { current: number; longest: number };
              xpGain?: XpGainPayload;
              todayTimeSec?: number;
              dailyRank?: number | null;
            } | null>(res, null);
            if (savedData) {
              if (
                user &&
                savedData.saved &&
                !savedData.guest &&
                !savedData.isFlagged &&
                isRanked
              ) {
                userPbsRef.current[pbKey] = Math.max(userPbsRef.current[pbKey] ?? 0, wpm);
                try {
                  localStorage.setItem(
                    `typercodes:pbs:${user.id}`,
                    JSON.stringify(userPbsRef.current)
                  );
                } catch {
                  // ignore storage errors
                }
              }
              if (
                runSeqRef.current === thisRunSeq &&
                savedData.id &&
                !savedData.isFlagged &&
                typeof window !== "undefined" &&
                window.location.pathname === "/"
              ) {
                window.history.replaceState(null, "", `/r/${encodeURIComponent(savedData.id)}`);
              }
              setCompletedStats((prev) =>
                prev
                  ? {
                      ...prev,
                      resultId: savedData.id,
                      saved: savedData.saved && !savedData.guest,
                      isFlagged: savedData.isFlagged,
                      flagReason: savedData.flagReason,
                      isNewPb:
                        savedData.saved && !savedData.guest
                          ? Boolean(savedData.isNewPb)
                          : prev.isNewPb,
                      hasReplay: Boolean(savedData.hasReplay),
                      unlockedAchievements: savedData.unlockedAchievements,
                      rankUp: savedData.rankUp ?? null,
                      streakMilestone: savedData.streakMilestone ?? null,
                      xpGain: savedData.xpGain ?? null,
                      todayTimeSec: savedData.todayTimeSec,
                      dailyRank: savedData.dailyRank ?? null,
                    }
                  : prev
              );
              if (user) {
                if (savedData.xpGain) {
                  notifyXpGain(savedData.xpGain);
                }
                if (savedData.streak) {
                  void refreshAuth();
                }
                if ((savedData.notificationsCreated ?? 0) > 0) {
                  void refreshNotifications();
                }
              }
            }
          }
        } catch {
          // ignore network errors silently
        }
      }
    },
    [activeTimeLimit, activeWeakDrill, code, computeCharStats, finished, meta.isCustom, meta.repo, meta.seed, meta.source, notifyXpGain, overrideLines, prefs, refreshAuth, refreshNotifications, setResultScreenOpen, setTypingActive, startedAt, stopAdminAutoWrite, targetLinesForMode, user]
  );

  // Clean 1-second timer tick (10x fewer re-renders than 100ms polling)
  useEffect(() => {
    if (!startedAt || finished || !pageActive) return;
    const id = window.setInterval(() => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const wholeSec = Math.floor(elapsedSec);
      setElapsedWholeSec(wholeSec);

      const cStats = computeCharStats(typedRef.current, code);
      const liveRawChars = Math.max(
        totalKeystrokesRef.current,
        Math.max(0, typedRef.current.length - autoInsertedIndicesRef.current.size)
      );
      timelineRef.current.push({
        sec: Math.max(1, wholeSec),
        wpm: calcWpm(cStats.correct, elapsedSec),
        raw: calcRawWpm(liveRawChars, elapsedSec),
        errors: errorsInCurrentSecRef.current,
      });
      errorsInCurrentSecRef.current = 0;

      // Min speed / min accuracy enforcement (checked after warm-up)
      if (prefs.mode !== "zen" && elapsedSec >= 5 && totalKeystrokesRef.current >= 10) {
        const curWpm = calcWpm(cStats.correct, elapsedSec);
        const curAcc = calcAccuracy(
          Math.max(0, totalKeystrokesRef.current - totalKeyErrorsRef.current),
          totalKeystrokesRef.current
        );
        if (prefs.minSpeedMode === "custom" && curWpm < prefs.minSpeedWpm) {
          window.clearInterval(id);
          setErrorPulse((n) => n + 1);
          setLoadNotice(`failed: below min speed (${prefs.minSpeedWpm} wpm)`);
          resetSessionState();
          return;
        }
        if (prefs.minAccMode === "custom" && curAcc < prefs.minAccPercent) {
          window.clearInterval(id);
          setErrorPulse((n) => n + 1);
          setLoadNotice(`failed: below min accuracy (${prefs.minAccPercent}%)`);
          resetSessionState();
          return;
        }
      }

      if (prefs.mode === "time") {
        const remaining = activeTimeLimit - wholeSec;
        if (
          prefs.playTimeWarning > 0 &&
          remaining >= 1 &&
          remaining <= prefs.playTimeWarning &&
          lastWarnedSecRef.current !== remaining
        ) {
          lastWarnedSecRef.current = remaining;
          playTimeWarningTick(prefs.soundVolume, remaining === 1);
        }
        if (wholeSec >= activeTimeLimit) {
          window.clearInterval(id);
          void finishTest(typedRef.current, activeTimeLimit);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimeLimit, code, computeCharStats, finishTest, finished, pageActive, prefs.minAccMode, prefs.minAccPercent, prefs.minSpeedMode, prefs.minSpeedWpm, prefs.mode, prefs.playTimeWarning, prefs.soundVolume, resetSessionState, startedAt]);

  // In time mode, seamlessly append another snippet when nearing the end
  useEffect(() => {
    if (
      prefs.mode === "time" &&
      !finished &&
      !appendingMoreRef.current &&
      code.length > 0 &&
      typed.length > code.length - 120
    ) {
      appendingMoreRef.current = true;
      let data = generateProceduralSnippet({
        language: prefs.language,
        targetLines: 14,
        includeComments: prefs.includeComments,
        includeTypes: prefs.includeTypes,
        symbolBoost: prefs.symbolBoost,
        excludeArchetypes: recentArchetypesRef.current,
        excludeDomains: recentDomainsRef.current,
      });
      if (data.code) {
        for (let attempt = 0; attempt < 4; attempt++) {
          const fp = fingerprintCode(data.code);
          if (!recentFingerprintsRef.current.includes(fp)) break;
          data = generateProceduralSnippet({
            language: prefs.language,
            targetLines: 14,
            includeComments: prefs.includeComments,
            includeTypes: prefs.includeTypes,
            symbolBoost: prefs.symbolBoost,
            excludeArchetypes: recentArchetypesRef.current,
            excludeDomains: recentDomainsRef.current,
          });
        }
      }
      if (data.meta?.archetype) {
        recentArchetypesRef.current = [
          ...recentArchetypesRef.current.filter((a) => a !== data.meta.archetype),
          data.meta.archetype,
        ].slice(-18);
      }
      if (data.meta?.domain) {
        recentDomainsRef.current = [
          ...recentDomainsRef.current.filter((d) => d !== data.meta.domain),
          data.meta.domain,
        ].slice(-14);
      }
      if (data.code) {
        const fp = fingerprintCode(data.code);
        recentFingerprintsRef.current = [
          ...recentFingerprintsRef.current.filter((f) => f !== fp),
          fp,
        ].slice(-16);
        persistRecentGen();
        setCode((prev) => `${prev}\n\n${data.code}`);
      }
      appendingMoreRef.current = false;
    }
  }, [code.length, finished, prefs.includeComments, prefs.includeTypes, prefs.language, prefs.mode, prefs.symbolBoost, typed.length]);

  // Preload lazy ResultsView chunk so finishing a test renders instantaneously
  useEffect(() => {
    if (startedAt) {
      void import("./ResultsView");
      return;
    }
    const id = window.setTimeout(() => {
      void import("./ResultsView");
    }, 400);
    return () => window.clearTimeout(id);
  }, [startedAt]);

  // Preload & cache logged-in user's PB map for instant new-PB detection & confetti
  useEffect(() => {
    if (!user?.id) {
      userPbsRef.current = {};
      userPbsLoadedRef.current = false;
      return;
    }
    const storageKey = `typercodes:pbs:${user.id}`;
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          userPbsRef.current = parsed as Record<string, number>;
          userPbsLoadedRef.current = true;
        }
      }
    } catch {
      // ignore storage errors
    }
    let cancelled = false;
    fetch("/api/results?pbs=1", { cache: "no-store" })
      .then((r) => (r.ok ? safeJson<{ pbs?: Record<string, number> } | null>(r, null) : null))
      .then((data) => {
        if (cancelled || !data?.pbs || typeof data.pbs !== "object") return;
        userPbsRef.current = data.pbs;
        userPbsLoadedRef.current = true;
        try {
          localStorage.setItem(storageKey, JSON.stringify(data.pbs));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Fetch user's PB WPM for the current language when paceCaret === "pb"
  useEffect(() => {
    if (prefs.paceCaret !== "pb") return;
    if (!user) {
      setPbWpm(75);
      return;
    }
    fetch(`/api/profile/${encodeURIComponent(user.username)}`, { cache: "no-store" })
      .then((r) =>
        r.ok
          ? safeJson<{ personalBests?: Array<{ language: string; wpm: number }> } | null>(r, null)
          : null
      )
      .then((data) => {
        const match = data?.personalBests?.find((pb) => pb.language === prefs.language);
        setPbWpm(match && match.wpm > 0 ? match.wpm : 75);
      })
      .catch(() => setPbWpm(75));
  }, [prefs.paceCaret, prefs.language, user]);

  // Pace caret (ghost cursor) gliding smoothly via requestAnimationFrame
  useEffect(() => {
    const activePaceWpm =
      prefs.paceCaret !== "off"
        ? prefs.paceCaret === "pb"
          ? pbWpm
          : Math.max(20, prefs.paceCaretWpm)
        : repeatPaceWpm;
    if (!activePaceWpm || !startedAt || finished || !code || prefs.mode === "zen") {
      setPacePos(null);
      return;
    }
    const targetWpm = Math.max(20, activePaceWpm);
    const charsPerSec = (targetWpm * 5) / 60;
    let rafId = 0;

    const tick = () => {
      const container = codeContainerRef.current;
      if (container) {
        const elapsed = (Date.now() - startedAt) / 1000;
        const idx = Math.min(code.length - 1, Math.max(0, Math.floor(elapsed * charsPerSec)));
        const span = charRefs.current.get(idx);
        if (span) {
          if (span.offsetParent === container) {
            setPacePos({
              left: span.offsetLeft,
              top: span.offsetTop,
              height: Math.max(20, span.offsetHeight),
            });
          } else {
            const cRect = container.getBoundingClientRect();
            const sRect = span.getBoundingClientRect();
            setPacePos({
              left: sRect.left - cRect.left,
              top: sRect.top - cRect.top,
              height: Math.max(20, sRect.height),
            });
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [code, finished, pbWpm, prefs.mode, prefs.paceCaret, prefs.paceCaretWpm, repeatPaceWpm, startedAt]);

  const recordSymbolEvent = useCallback((expectedChar: string, isError: boolean, prevExpectedChar?: string) => {
    const now = performance.now();
    const latency = lastKeyMsRef.current > 0 ? Math.min(1500, Math.round(now - lastKeyMsRef.current)) : 120;
    if (TRACKED_SYMBOLS.has(expectedChar)) {
      const existing = dnaMapRef.current.get(expectedChar) ?? {
        symbol: expectedChar,
        attempts: 0,
        errors: 0,
        totalLatencyMs: 0,
      };
      existing.attempts += 1;
      if (isError) existing.errors += 1;
      existing.totalLatencyMs += latency;
      dnaMapRef.current.set(expectedChar, existing);
    }
    if (prevExpectedChar && isTrackedSequence(prevExpectedChar, expectedChar)) {
      const bg = prevExpectedChar + expectedChar;
      const existingBg = bigramMapRef.current.get(bg) ?? {
        bigram: bg,
        attempts: 0,
        errors: 0,
        totalLatencyMs: 0,
      };
      existingBg.attempts += 1;
      if (isError) existingBg.errors += 1;
      existingBg.totalLatencyMs += latency;
      bigramMapRef.current.set(bg, existingBg);
    }
  }, []);

  const recordReplayTransition = useCallback((prevTyped: string, nextTyped: string) => {
    if (prefs.mode === "zen") return;
    if (prevTyped === nextTyped) return;
    const frames = replayFramesRef.current;
    if (frames.length >= 2500) return;
    const now = performance.now();
    const dt =
      replayLastPerfRef.current > 0
        ? Math.max(0, Math.min(60_000, Math.round(now - replayLastPerfRef.current)))
        : 0;
    replayLastPerfRef.current = now;
    if (nextTyped.length > prevTyped.length && nextTyped.startsWith(prevTyped)) {
      const added = nextTyped.slice(prevTyped.length);
      if (added.length <= 32) {
        frames.push([dt, added]);
      }
    } else if (nextTyped.length < prevTyped.length && prevTyped.startsWith(nextTyped)) {
      const removed = prevTyped.length - nextTyped.length;
      if (removed <= 32) {
        frames.push([dt, -removed]);
      }
    }
  }, [prefs.mode]);

  const INPUT_SENTINEL = " ";
  const normalizeMobileChar = (ch: string): string => {
    if (ch === "\u201C" || ch === "\u201D") return '"';
    if (ch === "\u2018" || ch === "\u2019") return "'";
    if (ch === "\u2014" || ch === "\u2013") return "-";
    if (ch === "\u00A0") return " ";
    return ch;
  };

  const currentTokenHasError = (currentTyped: string) => {
    let start = currentTyped.length - 1;
    while (start >= 0 && code[start] !== " " && code[start] !== "\n") {
      if (currentTyped[start] !== code[start]) return true;
      start--;
    }
    return false;
  };

  const effectiveStopOnError =
    prefs.stopOnErrorMode !== "off"
      ? prefs.stopOnErrorMode
      : prefs.stopOnError
      ? "letter"
      : "off";

  const OPEN_TO_CLOSE: Record<string, string> = {
    "(": ")",
    "{": "}",
    "[": "]",
    '"': '"',
    "'": "'",
    "`": "`",
  };

  const countSkippableClosers = (pos: number, targetChar: string): number => {
    const stack = autoCloseStackRef.current;
    if (!prefs.autoClosePairs || stack.length === 0) return 0;
    const maxLookahead = Math.min(3, stack.length, code.length - pos - 1);
    for (let k = 1; k <= maxLookahead; k++) {
      const chAtPos = code[pos + k - 1];
      const expectedCloser = stack[stack.length - k];
      if (chAtPos !== expectedCloser) break;
      if (code[pos + k] === targetChar) return k;
    }
    return 0;
  };

  const processBackspace = () => {
    if (!pageActiveRef.current || finished || loading) return;
    const currentTyped = typedRef.current;

    if (prefs.mode === "zen") {
      markKeying();
      const next = currentTyped.slice(0, -1);
      typedRef.current = next;
      setTyped(next);
      return;
    }

    if (!code || currentTyped.length === 0) return;
    if (prefs.confidenceMode === "max" && !prefs.freedomMode) return;
    if (prefs.confidenceMode === "on" && !prefs.freedomMode) {
      const prevChar = currentTyped[currentTyped.length - 1];
      if (prevChar === " " || prevChar === "\n") return;
    }
    markKeying();
    const lastNewline = currentTyped.lastIndexOf("\n");
    const next =
      prefs.autoIndent &&
      prefs.codeUnindentOnBackspace &&
      lastNewline !== -1 &&
      currentTyped.slice(lastNewline + 1).trim() === "" &&
      currentTyped.length > lastNewline + 1
        ? currentTyped.slice(0, lastNewline)
        : currentTyped.slice(0, -1);
    if (prefs.autoClosePairs && next.length === currentTyped.length - 1) {
      const deleted = currentTyped[currentTyped.length - 1]!;
      const expectedCloser = OPEN_TO_CLOSE[deleted];
      const stack = autoCloseStackRef.current;
      if (expectedCloser && stack.length > 0 && stack[stack.length - 1] === expectedCloser) {
        stack.pop();
      }
    }
    for (const idx of autoInsertedIndicesRef.current) {
      if (idx >= next.length) autoInsertedIndicesRef.current.delete(idx);
    }
    recordReplayTransition(currentTyped, next);
    typedRef.current = next;
    setTyped(next);
    lastKeyMsRef.current = performance.now();
    playKeySound(prefs.soundPack, "backspace", prefs.soundVolume * 0.85, prefs.soundOnError);
    if (prefs.keymapMode === "react") {
      setLastPressedKey({ key: "Backspace", error: false, seq: ++keySeqRef.current });
    }
  };

  const processEnter = (shiftKey = false) => {
    if (!pageActiveRef.current || finished || loading) return;
    const currentTyped = typedRef.current;

    if (prefs.mode === "zen") {
      if (shiftKey) {
        if (currentTyped.trim().length > 0) {
          void finishTest(currentTyped);
        }
        return;
      }
      if (!startedAt) {
        setStartedAt(Date.now());
        setTypingActive(true);
      }
      markKeying();
      const next = `${currentTyped}\n`;
      typedRef.current = next;
      setTyped(next);
      lastKeyMsRef.current = performance.now();
      playKeySound(prefs.soundPack, "enter", prefs.soundVolume);
      return;
    }

    if (!code) return;
    let workingTyped = currentTyped;
    let expected = code[workingTyped.length];
    if (expected !== "\n" && prefs.autoClosePairs) {
      const skipCount = countSkippableClosers(workingTyped.length, "\n");
      if (skipCount > 0) {
        autoCloseStackRef.current.splice(autoCloseStackRef.current.length - skipCount, skipCount);
        const startIdx = workingTyped.length;
        workingTyped += code.slice(startIdx, startIdx + skipCount);
        for (let i = startIdx; i < workingTyped.length; i++) {
          autoInsertedIndicesRef.current.add(i);
        }
        expected = code[workingTyped.length];
      }
    }
    if (expected === " ") {
      let scan = workingTyped.length;
      while (scan < code.length && code[scan] === " ") scan++;
      if (scan < code.length && code[scan] === "\n") {
        const startIdx = workingTyped.length;
        workingTyped += code.slice(startIdx, scan);
        for (let i = startIdx; i < scan; i++) {
          autoInsertedIndicesRef.current.add(i);
        }
        expected = "\n";
      }
    }
    if (!startedAt) {
      setStartedAt(Date.now());
      setTypingActive(true);
    }
    markKeying();
    const nowTs = performance.now();
    const tel = telemetryRef.current;
    if (tel.lastKeyTs > 0 && tel.intervals.length < 400) {
      const dt = nowTs - tel.lastKeyTs;
      if (dt >= 1 && dt <= 2000) {
        tel.intervals.push(dt);
      }
    }
    tel.lastKeyTs = nowTs;
    const isOk = expected === "\n";
    totalKeystrokesRef.current += 1;

    if (prefs.difficulty === "expert" && currentTokenHasError(workingTyped)) {
      setErrorPulse((n) => n + 1);
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      setLoadNotice("failed: expert mode (incorrect word submitted)");
      resetSessionState();
      return;
    }

    if (effectiveStopOnError === "word" && currentTokenHasError(workingTyped)) {
      setErrorPulse((n) => n + 1);
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      return;
    }

    if (!isOk) {
      totalKeyErrorsRef.current += 1;
      errorsInCurrentSecRef.current += 1;
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      if (prefs.difficulty === "master" || prefs.strictMode) {
        setErrorPulse((n) => n + 1);
        setLoadNotice("failed: master mode (incorrect key)");
        resetSessionState();
        return;
      }
      if (effectiveStopOnError === "letter") {
        setErrorPulse((n) => n + 1);
        return;
      }
    } else {
      playKeySound(prefs.soundPack, "enter", prefs.soundVolume, prefs.soundOnError);
    }

    let nextTyped = workingTyped + "\n";
    if (isOk && prefs.autoIndent) {
      let cursor = nextTyped.length;
      while (cursor < code.length && code[cursor] === " ") {
        autoInsertedIndicesRef.current.add(cursor);
        nextTyped += " ";
        cursor++;
      }
    }
    if (isOk && prefs.autoSkipComments) {
      let cursor = nextTyped.length;
      while (cursor < code.length) {
        const nlIdx = code.indexOf("\n", cursor);
        if (nlIdx === -1) break;
        const lineText = code.slice(cursor, nlIdx).trimStart();
        if (
          lineText.startsWith("//") ||
          lineText.startsWith("# ") ||
          lineText === "#" ||
          lineText.startsWith("-- ") ||
          lineText.startsWith("/*") ||
          lineText.startsWith("* ")
        ) {
          for (let i = cursor; i <= nlIdx; i++) {
            autoInsertedIndicesRef.current.add(i);
          }
          nextTyped += code.slice(cursor, nlIdx + 1);
          cursor = nlIdx + 1;
          if (prefs.autoIndent) {
            while (cursor < code.length && code[cursor] === " ") {
              autoInsertedIndicesRef.current.add(cursor);
              nextTyped += " ";
              cursor++;
            }
          }
        } else {
          break;
        }
      }
    }

    recordReplayTransition(currentTyped, nextTyped);
    typedRef.current = nextTyped;
    setTyped(nextTyped);
    lastKeyMsRef.current = performance.now();
    if (nextTyped.length >= code.length) {
      void finishTest(nextTyped);
    }
  };

  const processChar = (rawChar: string) => {
    if (!pageActiveRef.current || finished || loading) return;
    let ch = normalizeMobileChar(rawChar);
    if (!ch || ch.length !== 1) return;
    if ((activeTroll?.swapKeys || prefs.chaosSettings?.swapKeys) && Math.random() < 0.6) {
      const swapMap: Record<string, string> = {
        a: "e", e: "a", A: "E", E: "A",
        i: "o", o: "i", I: "O", O: "I",
        u: "y", y: "u", U: "Y", Y: "U",
      };
      ch = swapMap[ch] ?? ch;
    }
    const currentTyped = typedRef.current;

    if (prefs.mode === "zen") {
      if (!startedAt) {
        setStartedAt(Date.now());
        setTypingActive(true);
      }
      markKeying();
      totalKeystrokesRef.current += 1;
      const next = currentTyped + ch;
      typedRef.current = next;
      setTyped(next);
      lastKeyMsRef.current = performance.now();
      playKeySound(prefs.soundPack, "ok", prefs.soundVolume);
      return;
    }

    if (!code || currentTyped.length >= code.length) return;
    if (!startedAt) {
      setStartedAt(Date.now());
      setTypingActive(true);
    }
    markKeying();
    const nowTs = performance.now();
    const tel = telemetryRef.current;
    if (tel.lastKeyTs > 0 && tel.intervals.length < 400) {
      const dt = nowTs - tel.lastKeyTs;
      if (dt >= 1 && dt <= 2000) {
        tel.intervals.push(dt);
      }
    }
    tel.lastKeyTs = nowTs;

    let workingTyped = currentTyped;
    let expected = code[workingTyped.length]!;
    if (ch !== expected && prefs.autoClosePairs) {
      const skipCount = countSkippableClosers(workingTyped.length, ch);
      if (skipCount > 0) {
        autoCloseStackRef.current.splice(autoCloseStackRef.current.length - skipCount, skipCount);
        const startIdx = workingTyped.length;
        workingTyped += code.slice(startIdx, startIdx + skipCount);
        for (let i = startIdx; i < workingTyped.length; i++) {
          autoInsertedIndicesRef.current.add(i);
        }
        expected = code[workingTyped.length]!;
      }
    }
    if (expected === "\n" && ch === " " && !prefs.strictSpace) {
      processEnter(false);
      return;
    }
    const prevExpected = workingTyped.length > 0 ? code[workingTyped.length - 1] : undefined;
    const isOk =
      ch === expected ||
      (prefs.lazyMode &&
        /[a-zA-Z]/.test(ch) &&
        ch.toLowerCase() === expected.toLowerCase());
    totalKeystrokesRef.current += 1;
    recordSymbolEvent(expected, !isOk, prevExpected);

    if (ch === " " && prefs.difficulty === "expert" && currentTokenHasError(workingTyped)) {
      setErrorPulse((n) => n + 1);
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      setLoadNotice("failed: expert mode (incorrect word submitted)");
      resetSessionState();
      return;
    }

    if (ch === " " && effectiveStopOnError === "word" && currentTokenHasError(workingTyped)) {
      setErrorPulse((n) => n + 1);
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      return;
    }

    if (ch === " " && prefs.strictSpace && expected !== " ") {
      totalKeyErrorsRef.current += 1;
      errorsInCurrentSecRef.current += 1;
      setErrorPulse((n) => n + 1);
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      return;
    }

    if (!isOk) {
      totalKeyErrorsRef.current += 1;
      errorsInCurrentSecRef.current += 1;
      playKeySound(prefs.soundPack, "err", prefs.soundVolume, prefs.soundOnError);
      if (prefs.keymapMode === "react") {
        setLastPressedKey({ key: ch, error: true, seq: ++keySeqRef.current });
      }
      if (prefs.strictMode || prefs.difficulty === "master") {
        setErrorPulse((n) => n + 1);
        setLoadNotice(
          prefs.difficulty === "master"
            ? "failed: master mode (incorrect key)"
            : "restarted: strict mode"
        );
        resetSessionState();
        return;
      }
      if (prefs.deleteOnError !== "off") {
        let next = workingTyped;
        if (prefs.deleteOnError === "letter" && next.length > 0) {
          next = next.slice(0, -1);
        } else if (prefs.deleteOnError === "word" && next.length > 0) {
          const cutSpace = next.lastIndexOf(" ");
          const cutNl = next.lastIndexOf("\n");
          const cut = Math.max(cutSpace, cutNl);
          next = cut >= 0 ? next.slice(0, cut + 1) : "";
        }
        for (const idx of autoInsertedIndicesRef.current) {
          if (idx >= next.length) autoInsertedIndicesRef.current.delete(idx);
        }
        recordReplayTransition(currentTyped, next);
        typedRef.current = next;
        setTyped(next);
        lastKeyMsRef.current = performance.now();
        setErrorPulse((n) => n + 1);
        return;
      }
      if (effectiveStopOnError === "letter") {
        setErrorPulse((n) => n + 1);
        return;
      }
    } else {
      playKeySound(
        prefs.soundPack,
        ch === " " ? "space" : "ok",
        prefs.soundVolume,
        prefs.soundOnError
      );
      burstTimesRef.current.push(nowTs);
      while (burstTimesRef.current.length > 0 && nowTs - burstTimesRef.current[0]! > 2500) {
        burstTimesRef.current.shift();
      }
      if (prefs.keymapMode === "react") {
        setLastPressedKey({ key: ch, error: false, seq: ++keySeqRef.current });
      }
    }

    let nextTyped = workingTyped + ch;
    // IDE auto-close pairs for (), {}, [], "", '', `` with smart skip-over & overtype
    if (isOk && prefs.autoClosePairs) {
      const stack = autoCloseStackRef.current;
      const poppedCloser = stack.length > 0 && stack[stack.length - 1] === ch;
      if (poppedCloser) {
        stack.pop();
      } else {
        const closing = OPEN_TO_CLOSE[ch];
        if (closing) {
          if (code[nextTyped.length] === closing) {
            autoInsertedIndicesRef.current.add(nextTyped.length);
            nextTyped += closing;
          } else {
            stack.push(closing);
          }
        }
      }
    }
    recordReplayTransition(currentTyped, nextTyped);
    typedRef.current = nextTyped;
    setTyped(nextTyped);
    lastKeyMsRef.current = performance.now();

    if (nextTyped.length >= code.length) {
      void finishTest(nextTyped);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!pageActiveRef.current || finished || loading) return;
    telemetryRef.current.sawKeyboard = true;
    if (e.nativeEvent && e.nativeEvent.isTrusted === false) {
      telemetryRef.current.untrustedEvents += 1;
    }
    if (!e.repeat && e.key) {
      keyDownTsMapRef.current.set(e.key, performance.now());
    }

    // Tab highlights the restart icon cleanly (or restarts immediately based on quickRestart)
    if (e.key === "Tab") {
      if (prefs.quickRestart === "esc") return;
      e.preventDefault();
      e.stopPropagation();
      if (prefs.quickRestart === "tab") {
        if (prefs.mode === "custom" || (prefs.repeatQuotes === "typing" && startedAt && !finished)) {
          if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
            setRepeatPaceWpm(lastRunWpmRef.current);
          }
          resetSessionState();
          inputRef.current?.focus({ preventScroll: true });
        } else {
          void fetchSnippet({ weak: activeWeakDrill });
        }
        return;
      }
      tabArmedRef.current = Date.now();
      setRestartFocused(true);
      restartBtnRef.current?.focus({ preventScroll: true });
      return;
    }

    if (e.key === "Enter" && Date.now() - tabArmedRef.current < 1500) {
      e.preventDefault();
      tabArmedRef.current = 0;
      if (prefs.mode === "custom" || (prefs.repeatQuotes === "typing" && startedAt && !finished)) {
        if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
          setRepeatPaceWpm(lastRunWpmRef.current);
        }
        resetSessionState();
        inputRef.current?.focus({ preventScroll: true });
      } else {
        void fetchSnippet({ weak: activeWeakDrill });
      }
      return;
    }

    // Alt/Ctrl + Backspace deletes the previous token cleanly
    if ((e.altKey || e.ctrlKey) && e.key === "Backspace") {
      e.preventDefault();
      const currentTyped = typedRef.current;
      if (currentTyped.length === 0 || prefs.confidenceMode !== "off") return;
      markKeying();
      let end = currentTyped.length;
      while (end > 0 && currentTyped[end - 1] === " ") end--;
      while (end > 0 && /[A-Za-z0-9_]/.test(currentTyped[end - 1]!)) end--;
      if (end === currentTyped.length && end > 0) end--;
      const next = currentTyped.slice(0, end);
      typedRef.current = next;
      setTyped(next);
      lastKeyMsRef.current = performance.now();
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // Let Android Gboard / iOS / WebView IME deliver input through onChange instead of dropping it
    if (
      e.key === "Unidentified" ||
      e.key === "Process" ||
      e.nativeEvent.isComposing ||
      e.keyCode === 229
    ) {
      telemetryRef.current.imeComposed = true;
      return;
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      if (activeTroll?.fakeLag) {
        window.setTimeout(() => processBackspace(), 260);
      } else {
        processBackspace();
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey && prefs.mode === "zen") {
        e.stopPropagation();
      }
      const shift = e.shiftKey;
      if (activeTroll?.fakeLag) {
        window.setTimeout(() => processEnter(shift), 260);
      } else {
        processEnter(shift);
      }
      return;
    }

    if (e.key.length === 1) {
      e.preventDefault();
      const key = e.key;
      if (activeTroll?.fakeLag) {
        window.setTimeout(() => processChar(key), 260);
      } else {
        processChar(key);
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const downTs = keyDownTsMapRef.current.get(e.key);
    if (downTs === undefined) return;
    keyDownTsMapRef.current.delete(e.key);
    const dwell = performance.now() - downTs;
    if (dwell >= 1 && dwell <= 1000 && telemetryRef.current.dwells.length < 400) {
      telemetryRef.current.dwells.push(dwell);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.currentTarget.value;
    e.currentTarget.value = INPUT_SENTINEL;
    if (!pageActiveRef.current || finished || loading) return;
    if (e.nativeEvent && e.nativeEvent.isTrusted === false) {
      telemetryRef.current.untrustedEvents += 1;
    }

    if (val.length === 0) {
      if (activeTroll?.fakeLag) {
        window.setTimeout(() => processBackspace(), 260);
      } else {
        processBackspace();
      }
      return;
    }

    const rawInserted = val.startsWith(INPUT_SENTINEL)
      ? val.slice(INPUT_SENTINEL.length)
      : val;
    const inserted = rawInserted.replace(/\r\n/g, "\n");
    if (inserted.length > telemetryRef.current.maxBurstChars) {
      telemetryRef.current.maxBurstChars = inserted.length;
    }
    for (const ch of inserted) {
      if (ch === "\n" || ch === "\r") {
        if (activeTroll?.fakeLag) {
          window.setTimeout(() => processEnter(false), 260);
        } else {
          processEnter(false);
        }
      } else {
        if (activeTroll?.fakeLag) {
          window.setTimeout(() => processChar(ch), 260);
        } else {
          processChar(ch);
        }
      }
    }
  };

  const fontScale =
    prefs.fontFamily !== "custom" ? CODE_FONT_MAP[prefs.fontFamily]?.scale ?? 1 : 1;
  const baseFontSize = Math.round(
    (isCompactViewport ? Math.min(prefs.fontSize, 15) : prefs.fontSize) * fontScale
  );
  const effectiveFontSize = activeTroll?.tinyText
    ? 9
    : activeTroll?.giantText
    ? 64
    : baseFontSize;

  useEffect(() => {
    const anim = tapeAnimRef.current;
    return () => {
      if (anim.rafId) {
        window.cancelAnimationFrame(anim.rafId);
        anim.rafId = 0;
      }
    };
  }, []);

  useEffect(() => {
    if (!prefs.tapeMode || prefs.tapeMode === "off") return;
    const onResize = () => setTapeResizeTick((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [prefs.tapeMode]);

  const caretTransitionMs =
    !prefs.smoothCaret || prefs.smoothCaretSpeed === "off"
      ? 0
      : prefs.smoothCaretSpeed === "fast"
      ? 65
      : prefs.smoothCaretSpeed === "slow"
      ? 155
      : 105;

  // Synchronous pre-paint GPU caret tracking — zero lag, zero native scroll drift
  useLayoutEffect(() => {
    if (scrollWrapRef.current && scrollWrapRef.current.scrollTop !== 0) {
      scrollWrapRef.current.scrollTop = 0;
    }
    const container = codeContainerRef.current;
    const anim = tapeAnimRef.current;
    if (!container || finished) {
      if (anim.rafId) {
        window.cancelAnimationFrame(anim.rafId);
        anim.rafId = 0;
      }
      return;
    }
    const targetSpan = charRefs.current.get(typed.length);
    if (!targetSpan) return;

    let left: number;
    let top: number;
    let rawHeight: number;
    let rawWidth: number;
    if (targetSpan.offsetParent === container) {
      left = targetSpan.offsetLeft;
      top = targetSpan.offsetTop;
      rawHeight = targetSpan.offsetHeight;
      rawWidth = targetSpan.offsetWidth;
    } else {
      const cRect = container.getBoundingClientRect();
      const sRect = targetSpan.getBoundingClientRect();
      left = sRect.left - cRect.left;
      top = sRect.top - cRect.top;
      rawHeight = sRect.height;
      rawWidth = sRect.width;
    }
    const lineEl = targetSpan.closest("[data-tc-line]") as HTMLElement | null;
    const stableLineHeight = Math.round(effectiveFontSize * 1.56);
    const lineTop = lineEl
      ? lineEl.offsetParent === container
        ? lineEl.offsetTop
        : lineEl.getBoundingClientRect().top - container.getBoundingClientRect().top
      : top;
    const isTape = Boolean(prefs.tapeMode && prefs.tapeMode !== "off");
    const visualRowOffset = Math.max(0, Math.round((top - lineTop) / stableLineHeight));
    const visualRowTop = lineTop + visualRowOffset * stableLineHeight;
    const height = isTape
      ? Math.max(18, rawHeight)
      : Math.max(18, Math.round(effectiveFontSize * 1.32));
    const caretTop = isTape
      ? top
      : visualRowTop + Math.max(0, Math.round((stableLineHeight - height) / 2));
    const width = rawWidth >= 4 ? rawWidth : Math.max(8, Math.round(effectiveFontSize * 0.62));

    setCaretPos((prev) =>
      prev.left === left &&
      prev.top === caretTop &&
      prev.height === height &&
      prev.width === width
        ? prev
        : { left, top: caretTop, height, width }
    );

    if (prefs.tapeMode && prefs.tapeMode !== "off") {
      setScrollOffset(0);
      const wrapWidth = scrollWrapRef.current?.clientWidth || 0;
      const marginPct = Math.max(10, Math.min(90, prefs.tapeMargin ?? 50));
      const anchorPx = (wrapWidth * marginPct) / 100;
      let targetOffset = left;
      if (prefs.tapeMode === "word") {
        let wordStart = Math.max(0, typed.length);
        while (wordStart > 0 && code[wordStart - 1] !== " " && code[wordStart - 1] !== "\n") {
          wordStart -= 1;
        }
        const wordSpan = charRefs.current.get(wordStart);
        if (wordSpan) {
          targetOffset =
            wordSpan.offsetParent === container
              ? wordSpan.offsetLeft
              : wordSpan.getBoundingClientRect().left - container.getBoundingClientRect().left;
        }
      }

      const nextTapeX = anchorPx - targetOffset;
      const caretX = prefs.caretStyle === "line" ? left - 1 : left;
      const caretY =
        prefs.caretStyle === "underline"
          ? top + height - 3
          : prefs.caretStyle === "line"
          ? top + 2
          : top;
      const nextConfigKey = `${snippetKey}:${prefs.tapeMode}:${prefs.tapeMargin}:${tapeResizeTick}:${effectiveFontSize}`;
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      anim.targetStrip = nextTapeX;
      anim.targetCaretX = caretX;
      anim.caretY = caretY;

      const applyTransforms = () => {
        if (codeContainerRef.current) {
          codeContainerRef.current.style.transform = `translate3d(${anim.currentStrip.toFixed(2)}px, 0, 0)`;
        }
        if (caretElRef.current) {
          caretElRef.current.style.transform = `translate3d(${anim.currentCaretX.toFixed(2)}px, ${anim.caretY.toFixed(2)}px, 0)`;
        }
      };

      if (
        !anim.initialized ||
        typed.length === 0 ||
        reducedMotion ||
        anim.lastConfigKey !== nextConfigKey
      ) {
        if (anim.rafId) {
          window.cancelAnimationFrame(anim.rafId);
          anim.rafId = 0;
        }
        anim.currentStrip = nextTapeX;
        anim.currentCaretX = caretX;
        anim.initialized = true;
        anim.lastConfigKey = nextConfigKey;
        applyTransforms();
        return;
      }

      // Apply current frame immediately so any re-render never flickers to stale state
      applyTransforms();

      if (!anim.rafId) {
        anim.lastTs = performance.now();
        const stripTau = prefs.tapeMode === "word" ? 92 : 62;
        const wordCaretTau = caretTransitionMs > 0 ? Math.max(28, caretTransitionMs * 0.55) : 1;
        const tick = (now: number) => {
          const dt = Math.min(48, Math.max(1, now - anim.lastTs));
          anim.lastTs = now;
          const alphaStrip = 1 - Math.exp(-dt / stripTau);
          // Match caret easing identically in letter mode so strip + caret remain anchor-locked
          const alphaCaret =
            prefs.tapeMode === "letter"
              ? alphaStrip
              : caretTransitionMs > 0
              ? 1 - Math.exp(-dt / wordCaretTau)
              : 1;

          anim.currentStrip += (anim.targetStrip - anim.currentStrip) * alphaStrip;
          anim.currentCaretX += (anim.targetCaretX - anim.currentCaretX) * alphaCaret;

          const doneStrip = Math.abs(anim.targetStrip - anim.currentStrip) < 0.08;
          const doneCaret = Math.abs(anim.targetCaretX - anim.currentCaretX) < 0.08;
          if (doneStrip && doneCaret) {
            anim.currentStrip = anim.targetStrip;
            anim.currentCaretX = anim.targetCaretX;
            applyTransforms();
            anim.rafId = 0;
            return;
          }
          applyTransforms();
          anim.rafId = window.requestAnimationFrame(tick);
        };
        anim.rafId = window.requestAnimationFrame(tick);
      }
      return;
    }

    if (anim.rafId) {
      window.cancelAnimationFrame(anim.rafId);
      anim.rafId = 0;
    }
    anim.initialized = false;

    if (prefs.showAllLines) {
      setScrollOffset(0);
      return;
    }
    const wrapHeight = scrollWrapRef.current?.clientHeight || 260;
    const desiredTop = Math.max(0, Math.round(visualRowTop - stableLineHeight * 1.15));
    const maxScroll = Math.max(0, container.scrollHeight - wrapHeight + stableLineHeight);
    setScrollOffset(Math.min(maxScroll, desiredTop));
  }, [typed.length, code, finished, effectiveFontSize, prefs.lineNumbers, prefs.showAllLines, prefs.tapeMode, prefs.tapeMargin, prefs.caretStyle, caretTransitionMs, focused, snippetKey, tapeResizeTick]);

  const timeLeft = Math.max(0, activeTimeLimit - elapsedWholeSec);
  const currentLineNum = typed.split("\n").length;
  const totalLinesNum = Math.max(1, parsedLines.length);

  useEffect(() => {
    if (!moreModesOpen) {
      setMoreModesPos(null);
      return;
    }
    const updatePos = () => {
      const el = moreModesBtnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setMoreModesPos({
        left: Math.min(window.innerWidth - 156, Math.max(8, rect.right - 144)),
        top: rect.bottom + 8,
      });
    };
    updatePos();
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreModesBtnRef.current?.contains(target)) return;
      if (moreModesMenuRef.current?.contains(target)) return;
      setMoreModesOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreModesOpen(false);
    };
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreModesOpen]);

  const openCustomModal = useCallback((focus: "github" | "code" = "code") => {
    setCustomModalFocus(focus);
    setCustomError(null);
    setCustomModalOpen(true);
  }, []);

  const handleLoadCustom = async () => {
    setCustomError(null);
    if (customUrlDraft.trim()) {
      setCustomBusy(true);
      const res = await fetchSnippet({ customUrl: customUrlDraft.trim(), modeOverride: "custom" });
      setCustomBusy(false);
      if (!res.ok) {
        setCustomError(res.error || "Could not load snippet from GitHub.");
        return;
      }
      setCustomModalOpen(false);
      setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
        setFocused(true);
      }, 20);
      return;
    }
    const cleaned = customCodeDraft.replace(/\r\n/g, "\n").replace(/\t/g, "  ").trim();
    if (cleaned.length < 10) {
      setCustomError("Paste at least a few characters of code or provide a GitHub file URL.");
      return;
    }
    charRefs.current.clear();
    updatePrefs({ mode: "custom" });
    setCode(cleaned);
    setCodeLanguage(null);
    setSnippetKey((k) => k + 1);
    setMeta({ source: "custom", isCustom: true });
    setCustomModalOpen(false);
    resetSessionState();
    setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
      setFocused(true);
    }, 20);
  };

  // Keep latest handlers wired for admin auto-write loop
  autoWriteHandlersRef.current = {
    processChar,
    processEnter,
    processBackspace,
    focusRestart: () => {
      setRestartFocused(true);
      restartBtnRef.current?.focus({ preventScroll: true });
    },
    triggerFakeAbort: () => {
      setRestartFocused(false);
      if (prefs.mode === "custom") {
        resetSessionState();
      } else {
        void fetchSnippet({ weak: activeWeakDrill });
      }
    },
  };

  useEffect(() => {
    if (
      user?.role !== "admin" ||
      !adminAutoWrite.enabled ||
      finished ||
      loading ||
      !code ||
      paletteOpen ||
      drawerOpen
    ) {
      return;
    }

    const cfgInit = autoWriteCfgRef.current;
    if (autoWriteFakeRemainingRef.current === null) {
      autoWriteFakeRemainingRef.current = Math.max(0, Math.min(5, Math.round(cfgInit.fakeAttempts || 0)));
    }
    const abortTargetLen =
      (autoWriteFakeRemainingRef.current ?? 0) > 0
        ? Math.min(
            Math.max(8, Math.floor(code.length * 0.28)),
            8 + Math.floor(Math.random() * 18)
          )
        : null;

    usedAutoWriteRef.current = true;
    pageActiveRef.current = true;
    setPageActive(true);
    setFocused(true);

    let cancelled = false;
    let timerId: number | null = null;
    let wavePhase = Math.random() * Math.PI * 2;
    let abortPhase: "typing" | "fumbled" | "tabbed" = "typing";
    const queue: Array<
      | { kind: "backspace"; delayMs: number }
      | { kind: "char"; ch: string; delayMs: number }
    > = [];

    const tick = () => {
      if (cancelled) return;
      const cfg = autoWriteCfgRef.current;
      const target = autoWriteCodeRef.current;
      if (!cfg.enabled || !target) return;

      if (
        abortTargetLen !== null &&
        autoWriteFakeRemainingRef.current !== null &&
        autoWriteFakeRemainingRef.current > 0 &&
        typedRef.current.length >= abortTargetLen
      ) {
        if (abortPhase === "typing") {
          // Simulate a realistic fumble (1-2 wrong keys) before bailing out
          const idxNow = typedRef.current.length;
          const expected = target[idxNow] || "a";
          autoWriteHandlersRef.current.processChar(pickNearbyTypo(expected));
          if (Math.random() < 0.65 && idxNow + 1 < target.length) {
            window.setTimeout(() => {
              if (!cancelled) {
                autoWriteHandlersRef.current.processChar(
                  pickNearbyTypo(target[idxNow + 1] || "s")
                );
              }
            }, 65);
          }
          abortPhase = "fumbled";
          timerId = window.setTimeout(tick, 320 + Math.round(Math.random() * 200));
          return;
        }
        if (abortPhase === "fumbled") {
          // Real Tab focus onto restart button
          autoWriteHandlersRef.current.focusRestart();
          abortPhase = "tabbed";
          timerId = window.setTimeout(tick, 140 + Math.round(Math.random() * 100));
          return;
        }
        // Real Enter to restart
        autoWriteFakeRemainingRef.current -= 1;
        autoWriteHandlersRef.current.triggerFakeAbort();
        return;
      }

      if (queue.length > 0) {
        const nextAct = queue.shift()!;
        if (nextAct.kind === "backspace") {
          autoWriteHandlersRef.current.processBackspace();
        } else if (nextAct.ch === "\n") {
          autoWriteHandlersRef.current.processEnter(false);
        } else {
          autoWriteHandlersRef.current.processChar(nextAct.ch);
        }
        timerId = window.setTimeout(tick, nextAct.delayMs);
        return;
      }

      const idx = typedRef.current.length;
      if (idx >= target.length) return;
      const targetChar = target[idx]!;
      const prevChar = idx > 0 ? target[idx - 1] : "";
      wavePhase += 0.22;

      const step = computeAutoWriteStep({
        targetChar,
        prevChar,
        charIndex: idx,
        config: cfg,
        wavePhase,
      });

      if (step.typoChar) {
        autoWriteHandlersRef.current.processChar(step.typoChar);
        if (cfg.autoCorrectMistakes) {
          queue.push({ kind: "backspace", delayMs: step.correctionPauseMs });
          queue.push({ kind: "char", ch: targetChar, delayMs: step.recoveryPauseMs });
        }
      } else if (targetChar === "\n") {
        autoWriteHandlersRef.current.processEnter(false);
      } else {
        autoWriteHandlersRef.current.processChar(targetChar);
      }

      timerId = window.setTimeout(tick, step.delayMs);
    };

    // Only wait the full hidden countdown on the very first attempt, not after simulated aborts
    const initialDelayMs = !autoWriteInitialCountdownDoneRef.current
      ? Math.max(90, Math.round(Math.max(0, Math.min(15, cfgInit.hiddenCountdownSec || 0)) * 1000))
      : 360 + Math.round(Math.random() * 240);
    autoWriteInitialCountdownDoneRef.current = true;
    timerId = window.setTimeout(tick, initialDelayMs);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [adminAutoWrite.enabled, code, drawerOpen, finished, loading, paletteOpen, user?.role]);

  const liveCorrectChars = useMemo(() => {
    if (prefs.liveSpeedStyle === "off" && prefs.showLiveWpm === false) return 0;
    return computeCharStats(typed, code).correct;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, code, prefs.liveSpeedStyle, prefs.showLiveWpm]);

  if (finished && completedStats) {
    return (
      <ResultsView
        stats={completedStats}
        isGuest={!user}
        onNext={() => {
          setActiveWeakDrill([]);
          void fetchSnippet();
        }}
        onRepeat={() => {
          if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
            setRepeatPaceWpm(lastRunWpmRef.current);
          }
          resetSessionState();
          setTimeout(() => {
            inputRef.current?.focus({ preventScroll: true });
            setFocused(true);
          }, 20);
        }}
        onDrillWeak={(symbols) => {
          setActiveWeakDrill(symbols);
          updatePrefs({ mode: "snippet" });
          void fetchSnippet({ weak: symbols, modeOverride: "snippet" });
        }}
      />
    );
  }

  const activeLang = LANGUAGE_MAP[effectiveLanguage];
  const primaryTimerText =
    prefs.mode === "time"
      ? String(timeLeft)
      : prefs.mode === "zen"
      ? `${elapsedWholeSec}`
      : `${currentLineNum}/${totalLinesNum}`;

  const progressColorVar =
    prefs.liveProgressColor === "black"
      ? "#0b0c0d"
      : prefs.liveProgressColor === "sub"
      ? "var(--sub)"
      : prefs.liveProgressColor === "text"
      ? "var(--text)"
      : "var(--main)";

  const progressPct =
    prefs.mode === "time"
      ? Math.min(100, Math.max(0, (elapsedWholeSec / Math.max(1, activeTimeLimit)) * 100))
      : prefs.mode === "zen"
      ? 0
      : Math.min(100, Math.max(0, (typed.length / Math.max(1, code.length)) * 100));

  const liveElapsedSec = startedAt ? Math.max(0.5, (Date.now() - startedAt) / 1000) : 1;
  const liveWpmVal = startedAt ? calcWpm(liveCorrectChars, liveElapsedSec) : 0;
  const liveBurstWpmVal = (() => {
    if (!startedAt || prefs.liveBurstStyle === "off") return 0;
    const now = performance.now();
    const recent = burstTimesRef.current.filter((t) => now - t <= 2500);
    if (recent.length < 2) return 0;
    const windowSec = Math.max(0.4, (now - recent[0]!) / 1000);
    return calcWpm(recent.length, windowSec);
  })();
  const liveAccVal = startedAt
    ? calcAccuracy(
        Math.max(0, totalKeystrokesRef.current - totalKeyErrorsRef.current),
        totalKeystrokesRef.current || 1
      )
    : 100;

  const activeFunboxes = resolveActiveFunboxes(prefs);
  if (activeTroll?.forceFunbox && !activeFunboxes.includes(activeTroll.forceFunbox)) {
    activeFunboxes.push(activeTroll.forceFunbox);
  }
  const effectiveFunbox = activeTroll?.forceFunbox || activeFunboxes[0] || "none";
  const isTrollFunbox = Boolean(activeTroll?.forceFunbox);
  const funboxCanvasClass = [
    activeFunboxes.includes("crt") ? "tc-funbox-crt" : "",
    activeFunboxes.includes("earthquake")
      ? isTrollFunbox
        ? "tc-troll-earthquake"
        : "tc-funbox-earthquake"
      : "",
    activeFunboxes.includes("nausea")
      ? isTrollFunbox
        ? "tc-troll-nausea"
        : "tc-funbox-nausea"
      : "",
    activeFunboxes.includes("mirror") ? "tc-funbox-mirror" : "",
    activeFunboxes.includes("upside_down") ? "tc-funbox-upside-down" : "",
    activeTroll?.blurPulse || prefs.chaosSettings?.blurPulse ? "tc-troll-blur-pulse" : "",
    activeTroll?.rainbowChaos || prefs.chaosSettings?.rainbowChaos ? "tc-troll-rainbow" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const canvasMaxWidthClass =
    prefs.maxLineWidth === "compact"
      ? "max-w-[960px]"
      : prefs.maxLineWidth === "default"
      ? "max-w-[1260px]"
      : "max-w-full";

  const showFocusOverlay = showOutOfFocus && prefs.showOutOfFocusWarning && !partnerLiveEditor?.active;

  return (
    <div
      className={`w-full flex-1 flex flex-col items-center justify-between py-2 ${
        exitingToResults ? "tc-stage-out" : ""
      }`}
    >
      {/* Three separate floating Monkeytype-style pills matching the screenshot */}
      <div
        data-focus-hidden={startedAt ? "true" : "false"}
        className={`mt-2 sm:mt-4 w-full max-w-full flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[0.82rem] sm:text-[0.88rem] select-none tc-chrome-fade ${
          startedAt ? "opacity-0 -translate-y-1.5 pointer-events-none" : "opacity-100 translate-y-0"
        }`}
      >
        {/* Pill 1: Code modifiers */}
        <div
          data-tc-token-self="bgAlt"
          className="max-w-full overflow-x-auto tc-no-scrollbar flex items-center flex-nowrap gap-3.5 sm:gap-5 rounded-lg bg-[var(--bg-alt)] px-3.5 py-2.5 sm:px-5 sm:py-3 whitespace-nowrap [&>*]:shrink-0"
        >
          <CustomTooltip
            heading="Comments"
            detail="Include or hide code comments in generated and GitHub snippets."
          >
            <button
              type="button"
              onClick={() => updatePrefs({ includeComments: !prefs.includeComments })}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                prefs.includeComments ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <span className="text-[0.82rem] font-semibold opacity-85">@</span>
              <span>comments</span>
            </button>
          </CustomTooltip>
          <CustomTooltip
            heading="Types"
            detail="Toggle type annotations, interfaces, and generics on or off."
          >
            <button
              type="button"
              onClick={() => updatePrefs({ includeTypes: !prefs.includeTypes })}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                prefs.includeTypes ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <span className="text-[0.82rem] font-semibold opacity-85">#</span>
              <span>types</span>
            </button>
          </CustomTooltip>
          <CustomTooltip
            heading="Extra symbols"
            detail="Boost dense operators, ternaries, brackets, and bitwise syntax. Off = cleaner everyday code."
          >
            <button
              type="button"
              onClick={() => updatePrefs({ symbolBoost: !prefs.symbolBoost })}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                prefs.symbolBoost ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <span className="text-[0.78rem] font-semibold opacity-85">{"{}"}</span>
              <span>symbols</span>
            </button>
          </CustomTooltip>
          <CustomTooltip
            heading="IDE auto-close"
            detail="Auto-complete and skip editor-closed brackets and quotes."
          >
            <button
              type="button"
              onClick={() => updatePrefs({ autoClosePairs: !prefs.autoClosePairs })}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                prefs.autoClosePairs ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <span className="text-[0.78rem] font-semibold opacity-85">{"()"}</span>
              <span>auto-close</span>
            </button>
          </CustomTooltip>
        </div>

        {/* Pill 2: Modes (5 core inline + compact more menu for zen & custom) */}
        <div
          data-tc-token-self="bgAlt"
          className="max-w-full overflow-x-auto tc-no-scrollbar flex items-center flex-nowrap sm:flex-wrap justify-start sm:justify-center gap-3.5 sm:gap-5 rounded-lg bg-[var(--bg-alt)] px-3.5 py-2.5 sm:px-5 sm:py-3 whitespace-nowrap [&>*]:shrink-0"
        >
          {(
            [
              {
                id: "time",
                label: "time",
                icon: <Clock size={14} strokeWidth={2.2} />,
                heading: "time mode",
                detail: "Type continuously until the countdown timer reaches zero.",
              },
              {
                id: "lines",
                label: "lines",
                icon: <AlignLeft size={14} strokeWidth={2.2} />,
                heading: "lines mode",
                detail: "Complete a fixed number of code lines as fast and cleanly as you can.",
              },
              {
                id: "snippet",
                label: "snippet",
                icon: <Quote size={14} strokeWidth={2.2} />,
                heading: "snippet mode",
                detail: "Type a complete short, medium, or long code snippet end to end.",
              },
              {
                id: "github",
                label: "github",
                icon: <GitBranch size={14} strokeWidth={2.2} />,
                heading: "github mode",
                detail: "Practice real source code sampled from open-source GitHub repositories.",
              },
              {
                id: "daily",
                label: "daily",
                icon: <Flame size={14} strokeWidth={2.2} />,
                heading: "daily challenge",
                detail: "Everyone gets the same code snippet today. Resets at midnight in your local time.",
              },
            ] as Array<{ id: TestMode; label: string; icon: React.ReactNode; heading: string; detail: string }>
          ).map((mode) => (
            <CustomTooltip key={mode.id} heading={mode.heading} detail={mode.detail}>
              <button
                type="button"
                onClick={() => {
                  if (mode.id === "github" && !siteSettings.githubFetcherEnabled) {
                    setLoadNotice("live github fetcher is currently disabled by admin");
                    return;
                  }
                  setMoreModesOpen(false);
                  updatePrefs({ mode: mode.id });
                }}
                className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                  prefs.mode === mode.id ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {mode.icon}
                <span>{mode.label}</span>
              </button>
            </CustomTooltip>
          ))}
          <CustomTooltip disabled={moreModesOpen} heading="more modes" detail="Switch to unranked zen or custom code modes.">
            <button
              ref={moreModesBtnRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreModesOpen}
              onClick={() => setMoreModesOpen((v) => !v)}
              className={`flex items-center gap-1 cursor-pointer transition-colors duration-150 ${
                prefs.mode === "zen" || prefs.mode === "custom"
                  ? "text-[var(--main)]"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {prefs.mode === "zen" ? (
                <>
                  <Triangle size={12} strokeWidth={2.2} />
                  <span>zen</span>
                </>
              ) : prefs.mode === "custom" ? (
                <>
                  <Wrench size={13} strokeWidth={2.2} />
                  <span>custom</span>
                </>
              ) : (
                <span>more</span>
              )}
              <ChevronDown
                size={12}
                strokeWidth={2.2}
                className={`transition-transform duration-150 ${moreModesOpen ? "rotate-180" : ""}`}
              />
            </button>
          </CustomTooltip>
        </div>

        {moreModesOpen &&
          moreModesPos &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={moreModesMenuRef}
              role="menu"
              style={{ left: moreModesPos.left, top: moreModesPos.top }}
              className="fixed z-40 w-36 rounded-lg bg-[var(--bg-alt)] p-1.5 flex flex-col gap-0.5 tc-modal-panel"
            >
              <CustomTooltip
                className="flex w-full"
                heading="zen mode"
                detail="Free-type anything with no timer or target. Unranked."
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreModesOpen(false);
                    updatePrefs({ mode: "zen" });
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                    prefs.mode === "zen"
                      ? "bg-[var(--bg)] text-[var(--main)]"
                      : "text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)]"
                  }`}
                >
                  <Triangle size={12} strokeWidth={2.2} />
                  <span>zen</span>
                </button>
              </CustomTooltip>
              <CustomTooltip
                className="flex w-full"
                heading="custom mode"
                detail="Paste your own code or import any GitHub file URL. Unranked."
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreModesOpen(false);
                    updatePrefs({ mode: "custom" });
                    openCustomModal("code");
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                    prefs.mode === "custom"
                      ? "bg-[var(--bg)] text-[var(--main)]"
                      : "text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)]"
                  }`}
                >
                  <Wrench size={13} strokeWidth={2.2} />
                  <span>custom</span>
                </button>
              </CustomTooltip>
            </div>,
            document.body
          )}

        {/* Pill 3: Sub-mode options + Daily local countdown */}
        {prefs.mode === "daily" && <DailyStatusBar />}
        {(prefs.mode === "time" || prefs.mode === "lines" || prefs.mode === "snippet" || prefs.mode === "custom") && (
          <div
            data-tc-token-self="bgAlt"
            className="max-w-full overflow-x-auto tc-no-scrollbar flex items-center flex-nowrap gap-3.5 sm:gap-5 rounded-lg bg-[var(--bg-alt)] px-3.5 py-2.5 sm:px-5 sm:py-3 whitespace-nowrap [&>*]:shrink-0"
          >
            {prefs.mode === "time" &&
              ([15, 30, 60, 120] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setOverrideTimeSec(null);
                    updatePrefs({ timeSubMode: sec });
                  }}
                  className={`cursor-pointer transition-colors duration-150 ${
                    !overrideTimeSec && prefs.timeSubMode === sec
                      ? "text-[var(--main)]"
                      : "text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  {sec}
                </button>
              ))}
            {prefs.mode === "lines" &&
              ([6, 12, 24, 40] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setOverrideLines(null);
                    updatePrefs({ linesSubMode: n });
                  }}
                  className={`cursor-pointer transition-colors duration-150 ${
                    !overrideLines && prefs.linesSubMode === n
                      ? "text-[var(--main)]"
                      : "text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  {n}
                </button>
              ))}
            {prefs.mode === "snippet" &&
              (["short", "medium", "long"] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => updatePrefs({ snippetSubMode: len })}
                  className={`cursor-pointer transition-colors duration-150 ${
                    prefs.snippetSubMode === len ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  {len}
                </button>
              ))}
            {prefs.mode === "custom" ? (
              <button
                type="button"
                onClick={() => openCustomModal("code")}
                className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer transition-colors duration-150"
              >
                edit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (prefs.mode === "time" || prefs.mode === "lines") {
                    setCustomAmountDraft(
                      String(prefs.mode === "time" ? activeTimeLimit : (overrideLines ?? prefs.linesSubMode))
                    );
                    setCustomAmountOpen(true);
                  } else {
                    updatePrefs({ mode: "custom" });
                    openCustomModal("code");
                  }
                }}
                title={prefs.mode === "time" ? "custom duration" : prefs.mode === "lines" ? "custom line count" : "custom code"}
                aria-label="custom option"
                className={`cursor-pointer transition-colors duration-150 ${
                  (prefs.mode === "time" && overrideTimeSec) || (prefs.mode === "lines" && overrideLines)
                    ? "text-[var(--main)]"
                    : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                <Wrench size={13} strokeWidth={2.2} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Typing arena — centered with generous Monkeytype breathing room */}
      <div className={`my-auto w-full ${canvasMaxWidthClass} flex flex-col gap-3`}>
        {/* Optional thin top progress bar when liveProgressStyle === "bar" */}
        {prefs.liveProgressStyle === "bar" && startedAt && prefs.mode !== "zen" && (
          <div className="fixed top-0 left-0 right-0 h-[3px] z-40 pointer-events-none bg-transparent">
            <div
              className="h-full w-full origin-left transition-transform duration-300 ease-out"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
                backgroundColor: progressColorVar,
                opacity: prefs.liveProgressOpacity,
              }}
            />
          </div>
        )}

        <div className="relative h-[44px] flex items-end justify-between">
          {/* Bare timer (and optional live metrics only if user enabled them in Settings) */}
          <div
            style={{
              color: progressColorVar,
              opacity: startedAt ? prefs.liveProgressOpacity : 0,
            }}
            className="flex items-baseline gap-5 leading-none tabular-nums transition-opacity duration-250 ease-out"
          >
            {(prefs.liveProgressStyle === "mini" || prefs.liveProgressStyle === "text") && (
              <span
                className={
                  prefs.liveProgressStyle === "text" ? "text-[1.85rem]" : "text-[1.6rem]"
                }
              >
                {primaryTimerText}
              </span>
            )}
            {prefs.liveSpeedStyle !== "off" && (
              <span
                className={
                  prefs.liveSpeedStyle === "text" ? "text-[1.4rem]" : "text-[1.1rem] opacity-80"
                }
              >
                {formatSpeed(liveWpmVal, prefs.typingSpeedUnit, prefs.alwaysShowDecimal)}
                {prefs.liveSpeedStyle === "text" && (
                  <span className="text-[0.75rem] ml-1 opacity-70">{prefs.typingSpeedUnit}</span>
                )}
              </span>
            )}
            {prefs.liveAccStyle !== "off" && (
              <span
                className={
                  prefs.liveAccStyle === "text" ? "text-[1.4rem]" : "text-[1.1rem] opacity-80"
                }
              >
                {formatMetric(liveAccVal, prefs.alwaysShowDecimal)}%
              </span>
            )}
            {prefs.liveBurstStyle !== "off" && (
              <span
                className={
                  prefs.liveBurstStyle === "text" ? "text-[1.4rem]" : "text-[1.1rem] opacity-80"
                }
              >
                {formatSpeed(liveBurstWpmVal, prefs.typingSpeedUnit, prefs.alwaysShowDecimal)}
                {prefs.liveBurstStyle === "text" && (
                  <span className="text-[0.75rem] ml-1 opacity-70">burst</span>
                )}
              </span>
            )}
          </div>

          {/* Centered globe + language selector when idle */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 bottom-0.5 flex items-center gap-3 text-[0.95rem] transition-opacity duration-250 ease-out ${
              startedAt ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
          >
            {prefs.showAverage !== "off" && recentAvg && (
              <span className="hidden md:inline-block text-[0.75rem] text-[var(--sub)] tabular-nums pr-2 border-r border-[var(--sub-alt)]">
                avg ({recentAvg.count}):{" "}
                {(prefs.showAverage === "speed" || prefs.showAverage === "both") &&
                  `${formatSpeed(recentAvg.wpm, prefs.typingSpeedUnit, prefs.alwaysShowDecimal)} ${prefs.typingSpeedUnit}`}
                {prefs.showAverage === "both" ? " · " : ""}
                {(prefs.showAverage === "acc" || prefs.showAverage === "both") &&
                  `${formatMetric(recentAvg.acc, prefs.alwaysShowDecimal)}%`}
              </span>
            )}
            <button
              type="button"
              onClick={() => openPalette("language")}
              className="flex items-center gap-2 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <LanguageIcon language={prefs.language} size={14} />
              <span>{activeLang?.name || prefs.language}</span>
            </button>
            {activeWeakDrill.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[0.76rem] text-[var(--main)] bg-[var(--bg-alt)] px-2 py-0.5 rounded">
                <span className="font-mono-code">
                  drill pairs: {activeWeakDrill.slice(0, 3).map((s) => s.replace(/ /g, "·")).join("  ")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWeakDrill([]);
                    void fetchSnippet();
                  }}
                  aria-label="Clear drill"
                  className="text-[var(--sub)] hover:text-[var(--text)] cursor-pointer leading-none pl-0.5"
                >
                  ×
                </button>
              </span>
            )}
            {meta.repo && (
              <a
                href={meta.url || `https://github.com/${meta.repo}`}
                target="_blank"
                rel="noreferrer"
                className="text-[0.76rem] text-[var(--sub)]/75 hover:text-[var(--main)] transition-colors duration-150"
              >
                {meta.repo}
              </a>
            )}
            {(meta.isCustom || meta.source === "custom") && (
              <span className="text-[0.72rem] text-[var(--sub)]/75 px-1.5 py-0.5 rounded bg-[var(--bg-alt)]">
                unranked
              </span>
            )}
            {(prefs.mode === "github" || meta.repo) && (
              <CustomTooltip
                heading="import from github"
                detail="Paste any owner/repo or GitHub file URL to practice its code."
              >
                <button
                  type="button"
                  onClick={() => openCustomModal("github")}
                  className="inline-flex items-center gap-1 text-[0.74rem] text-[var(--sub)]/80 hover:text-[var(--main)] transition-colors duration-150 cursor-pointer"
                >
                  <GitBranch size={12} strokeWidth={2.2} />
                  <span>import repo</span>
                </button>
              </CustomTooltip>
            )}
          </div>

          <div className="w-[40px]" />
        </div>

        {loadNotice && (
          <div
            className={`text-center text-xs text-[var(--main)]/85 transition-opacity duration-150 ${
              startedAt ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
          >
            {loadNotice}
          </div>
        )}

        {capsLockOn && prefs.capsLockWarning && (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--main)]/15 text-[var(--main)] border border-[var(--main)]/40 px-2.5 py-1 text-[0.72rem] font-medium">
              Caps Lock is on
            </span>
          </div>
        )}

        {/* Code Typing Canvas — fixed height so restart icon & footer never move */}
        <div
          onClick={() => {
            setRestartFocused(false);
            if (scrollWrapRef.current) scrollWrapRef.current.scrollTop = 0;
            resumePausedSession();
            inputRef.current?.focus({ preventScroll: true });
            setFocused(true);
          }}
          className={`relative w-full ${
            prefs.tapeMode !== "off"
              ? "h-[140px] sm:h-[170px]"
              : prefs.showAllLines
              ? "min-h-[260px] sm:min-h-[380px]"
              : "h-[260px] sm:h-[380px]"
          } cursor-text select-none ${errorPulse > 0 ? "tc-error-shake" : ""}`}
          onAnimationEnd={() => setErrorPulse(0)}
        >
          <textarea
            ref={inputRef}
            data-tc-typing-input="true"
            rows={1}
            defaultValue={INPUT_SENTINEL}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="enter"
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onFocus={(e) => {
              e.currentTarget.value = INPUT_SENTINEL;
              resumePausedSession();
              setFocused(true);
              setRestartFocused(false);
            }}
            onBlur={() => setFocused(false)}
            onPaste={(e) => {
              telemetryRef.current.pasteAttempts += 1;
              e.preventDefault();
            }}
            aria-label="Code typing input"
            style={{ fontSize: "16px" }}
            className="absolute top-0 left-0 opacity-0 w-px h-px pointer-events-none resize-none overflow-hidden"
          />

          <div
            ref={scrollWrapRef}
            data-loading={loading ? "true" : "false"}
            data-blurred={showFocusOverlay && !loading ? "true" : "false"}
            style={
              prefs.tapeMode !== "off"
                ? {
                    maskImage:
                      "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)",
                  }
                : prefs.showAllLines
                ? undefined
                : {
                    maskImage: "linear-gradient(to bottom, black 0%, black 85%, transparent 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, black 0%, black 85%, transparent 100%)",
                  }
            }
            className={`relative overflow-hidden tc-focus-canvas ${
              prefs.tapeMode !== "off"
                ? "h-[140px] sm:h-[170px] flex items-center"
                : prefs.showAllLines
                ? "min-h-[260px] sm:min-h-[380px]"
                : "h-[260px] sm:h-[380px]"
            } ${funboxCanvasClass}`}
          >
            {loading && !code ? (
              <div className="h-[260px] sm:h-[380px] flex items-center justify-center text-sm text-[var(--sub)] w-full">
                generating {activeLang?.name || prefs.language}...
              </div>
            ) : (
              <div
                ref={codeContainerRef}
                style={{
                  fontSize: `${effectiveFontSize}px`,
                  lineHeight: 1.56,
                  letterSpacing: "0.01em",
                  ...(prefs.tapeMode === "off"
                    ? {
                        transform: `translate3d(0, -${scrollOffset}px, 0)`,
                        transition: prefs.smoothLineScroll
                          ? "transform 200ms cubic-bezier(0.25, 0.8, 0.25, 1)"
                          : "none",
                      }
                    : {
                        transition: "none",
                      }),
                }}
                className={`relative will-change-transform font-mono-code whitespace-pre ${
                  prefs.tapeMode !== "off" ? "inline-flex items-baseline shrink-0" : "pb-16"
                }`}
              >
                {/* Pace caret (ghost cursor) */}
                {pacePos && !loading && prefs.paceCaretStyle !== "off" && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 z-[5] will-change-transform"
                    style={{
                      boxSizing: "border-box",
                      transform: `translate3d(${pacePos.left - 1}px, ${
                        prefs.paceCaretStyle === "underline"
                          ? pacePos.top + pacePos.height - 3
                          : prefs.paceCaretStyle === "line"
                          ? pacePos.top + 2
                          : pacePos.top
                      }px, 0)`,
                      transition: "transform 80ms linear",
                      width:
                        prefs.paceCaretStyle === "line" ? "2px" : `${caretPos.width}px`,
                      height:
                        prefs.paceCaretStyle === "underline"
                          ? "3px"
                          : prefs.paceCaretStyle === "line"
                          ? `${Math.max(18, pacePos.height - 4)}px`
                          : `${pacePos.height}px`,
                      backgroundColor:
                        prefs.paceCaretStyle === "outline" ? "transparent" : "var(--sub)",
                      border:
                        prefs.paceCaretStyle === "outline" ? "2px solid var(--sub)" : "none",
                      borderRadius:
                        prefs.paceCaretStyle === "line" || prefs.paceCaretStyle === "underline"
                          ? "9999px"
                          : "4px",
                      opacity: prefs.paceCaretStyle === "block" ? 0.32 : 0.5,
                    }}
                  />
                )}

                {/* Liquid GPU-composited caret */}
                {focused && !loading && prefs.caretStyle !== "off" && (
                  <span
                    ref={caretElRef}
                    data-tc-token="caret"
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 will-change-transform ${
                      prefs.caretStyle === "block" ? "z-0" : "z-10"
                    } ${
                      !isKeying && prefs.caretStyle !== "outline" ? "tc-caret-blink" : ""
                    }`}
                    style={{
                      boxSizing: "border-box",
                      ...(prefs.tapeMode === "off"
                        ? {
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
                              caretTransitionMs > 0 && typed.length > 0
                                ? `transform ${caretTransitionMs}ms cubic-bezier(0.25, 0.46, 0.45, 0.94), width ${caretTransitionMs}ms cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 125ms ease`
                                : "opacity 125ms ease",
                          }
                        : {
                            transition: "opacity 125ms ease",
                          }),
                      width:
                        prefs.caretStyle === "line" ? "0.1em" : `${caretPos.width}px`,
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

                {prefs.mode === "zen" && typed.length === 0 && (
                  <span
                    ref={(el) => registerCharRef(0, el)}
                    className="inline-block text-[var(--sub)]"
                  >
                    start typing anything (shift+enter to finish)
                  </span>
                )}

                {partnerLiveEditor?.active && partnerLiveEditor.showSampleCode && !startedAt && !finished ? (
                  <div className="flex flex-col gap-1 select-none" data-tc-token-self="bg">
                    <div className="flex items-start min-h-[1.6em]">
                      <span data-tc-token="synCmt" style={{ color: "var(--syn-cmt)" }}>
                        {"// click any word, caret, error, or button to recolor"}
                      </span>
                    </div>
                    <div className="flex items-start min-h-[1.6em]">
                      <span data-tc-token="synKw" style={{ color: "var(--syn-kw)" }}>export async function</span>
                      <span>{" "}</span>
                      <span data-tc-token="synFn" style={{ color: "var(--syn-fn)" }}>measurePace</span>
                      <span data-tc-token="synOp" style={{ color: "var(--syn-op)" }}>(</span>
                      <span data-tc-token="text" style={{ color: "var(--text)" }}>lang</span>
                      <span data-tc-token="synOp" style={{ color: "var(--syn-op)" }}>: </span>
                      <span data-tc-token="synType" style={{ color: "var(--syn-type)" }}>Language</span>
                      <span data-tc-token="synOp" style={{ color: "var(--syn-op)" }}>) {"{"}</span>
                    </div>
                    <div className="flex items-start min-h-[1.6em]">
                      <span data-tc-token="text" style={{ color: "var(--text)" }}>{"  const wpm = "}</span>
                      <span data-tc-token="synNum" style={{ color: "var(--syn-num)" }}>124</span>
                      <span data-tc-token="synOp" style={{ color: "var(--syn-op)" }}>;</span>
                      <span data-tc-token="text" style={{ color: "var(--text)" }}>{" const tag = "}</span>
                      <span data-tc-token="synStr" style={{ color: "var(--syn-str)" }}>{`"clean"`}</span>
                      <span
                        data-tc-token="caret"
                        aria-hidden="true"
                        className="inline-block w-[0.11em] h-[1.15em] align-middle mx-[2px] rounded-full tc-caret-blink"
                        style={{ backgroundColor: "var(--caret)" }}
                      />
                      <span
                        data-tc-token="error"
                        style={{ color: "var(--error)", textDecoration: "underline" }}
                      >
                        x
                      </span>
                      <span
                        data-tc-token="errorExtra"
                        style={{
                          color: "var(--text)",
                          backgroundColor: "var(--error-extra)",
                          borderRadius: "3px",
                          padding: "0 3px",
                        }}
                      >
                        q
                      </span>
                    </div>
                    <div className="flex items-start min-h-[1.6em]">
                      <span data-tc-token="sub" style={{ color: "var(--sub)" }}>
                        {"  return { lang, wpm, tag }; // untyped preview"}
                      </span>
                    </div>
                    <div className="flex items-start min-h-[1.6em]">
                      <span data-tc-token="synOp" style={{ color: "var(--syn-op)" }}>{"}"}</span>
                    </div>
                  </div>
                ) : (
                  <div key={snippetKey} className={prefs.tapeMode !== "off" ? "inline-flex items-baseline tc-words-enter" : "tc-words-enter"}>
                  {(() => {
                    let matchedBracketIndices: Set<number> | undefined;
                    if (prefs.highlightBracketPairs && focused && code.length > 0) {
                      const PAIRS: Record<string, { close: string; dir: 1 | -1 }> = {
                        "(": { close: ")", dir: 1 },
                        "[": { close: "]", dir: 1 },
                        "{": { close: "}", dir: 1 },
                        ")": { close: "(", dir: -1 },
                        "]": { close: "[", dir: -1 },
                        "}": { close: "{", dir: -1 },
                      };
                      const probeIdx = PAIRS[code[typed.length] ?? ""]
                        ? typed.length
                        : typed.length > 0 && PAIRS[code[typed.length - 1] ?? ""]
                        ? typed.length - 1
                        : -1;
                      if (probeIdx >= 0) {
                        const openCh = code[probeIdx]!;
                        const pair = PAIRS[openCh]!;
                        let depth = 0;
                        for (let i = probeIdx; i >= 0 && i < code.length; i += pair.dir) {
                          if (code[i] === openCh) depth += 1;
                          else if (code[i] === pair.close) depth -= 1;
                          if (depth === 0) {
                            matchedBracketIndices = new Set([probeIdx, i]);
                            break;
                          }
                        }
                      }
                    }
                    return parsedLines.map((line) => {
                      const sliceLen = Math.max(0, Math.min(line.chars.length, typed.length - line.start));
                      const typedSlice = sliceLen > 0 ? typed.slice(line.start, line.start + sliceLen) : "";
                      const newlineTyped =
                        typed.length > line.newlineIdx ? typed[line.newlineIdx] : undefined;
                      const readAheadSpan = activeFunboxes.includes("read_ahead_hard") ? 14 : 7;
                      const readAheadCursor =
                        (activeFunboxes.includes("read_ahead") || activeFunboxes.includes("read_ahead_hard")) &&
                        typed.length >= line.start - readAheadSpan &&
                        typed.length <= line.newlineIdx
                          ? typed.length
                          : -1;
                      const memoryFaded = activeFunboxes.includes("memory") && Boolean(startedAt);
                      return (
                        <CodeLine
                          key={line.lineIdx}
                          line={line}
                          typedSlice={typedSlice}
                          readAheadCursor={readAheadCursor}
                          readAheadSpan={readAheadSpan}
                          newlineTyped={newlineTyped}
                          isZen={prefs.mode === "zen"}
                          isLastLine={line.lineIdx === parsedLines.length - 1}
                          lineNumbers={prefs.lineNumbers}
                          showWhitespaces={prefs.showWhitespaces}
                          highlightMode={prefs.highlightMode}
                          blindMode={prefs.blindMode}
                          indicateTypos={prefs.indicateTypos}
                          hideExtraLetters={prefs.hideExtraLetters}
                          typedEffect={memoryFaded ? "fade" : prefs.typedEffect}
                          flipTestColors={prefs.flipTestColors}
                          colorfulMode={prefs.colorfulMode}
                          highContrast={prefs.highContrast}
                          tapeMode={prefs.tapeMode !== "off"}
                          blockCaretIndex={focused && prefs.caretStyle === "block" ? typed.length : -1}
                          matchedBracketIndices={matchedBracketIndices}
                          registerCharRef={registerCharRef}
                        />
                      );
                    });
                  })()}
                </div>
                )}
              </div>
            )}
          </div>

          <div
            aria-hidden={!showFocusOverlay || loading}
            data-visible={showFocusOverlay && !loading ? "true" : "false"}
            className="pointer-events-none absolute inset-0 flex items-center justify-center tc-focus-prompt"
          >
            <div className="flex items-center gap-2.5 text-sm sm:text-base text-[var(--text)] tracking-tight px-4 text-center">
              <MousePointer2 size={18} className="fill-current opacity-85 shrink-0" />
              <span>
                {startedAt && !finished && !pageActive
                  ? isCompactViewport
                    ? "paused, tap to resume"
                    : "paused, click or type to resume"
                  : isCompactViewport
                  ? "Tap here to start typing"
                  : "Click here or press any key to focus"}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile-only language-aware code symbol helper bar — keeps phone keyboard open */}
        <MobileSymbolBar
          language={prefs.language}
          nextExpected={code.slice(typed.length, typed.length + 2)}
          disabled={loading || finished}
          onInsert={(sym) => {
            telemetryRef.current.sawTouch = true;
            inputRef.current?.focus({ preventScroll: true });
            for (const ch of sym) {
              processChar(ch);
            }
          }}
          extraAction={
            prefs.mode === "zen" && typed.length > 0
              ? { label: "finish", onClick: () => void finishTest(typedRef.current) }
              : undefined
          }
        />

        {/* Subtle zen finish hint */}
        {prefs.mode === "zen" && typed.length > 0 && (
          <div className="hidden sm:block text-center text-[0.72rem] text-[var(--sub)] select-none pt-1">
            <span className="tc-kbd">shift + enter</span> to finish
          </div>
        )}

        {prefs.keymapMode !== "off" && !loading && (
          <div className="pt-3">
            <KeyboardKeymap
              mode={prefs.keymapMode}
              keymapKeys={prefs.keymapKeys}
              keymapStyle={prefs.keymapStyle}
              legendStyle={prefs.keymapLegendStyle}
              keymapSize={prefs.keymapSize}
              nextChar={code[typed.length] || ""}
              lastPressed={lastPressedKey}
            />
          </div>
        )}

        {/* Restart icon below canvas — Tab highlights it with outline box + tooltip (fixed size, no bounce) */}
        <div
          data-focus-hidden={startedAt && !restartFocused && !isCompactViewport ? "true" : "false"}
          className={`flex items-center justify-center pt-1 sm:pt-2 min-h-[44px] sm:min-h-[52px] tc-chrome-fade ${
            !startedAt || restartFocused || isCompactViewport
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 translate-y-1.5 pointer-events-none"
          }`}
        >
          <div className="relative inline-flex flex-col items-center">
            <button
              ref={restartBtnRef}
              type="button"
              onMouseEnter={() => {
                if (!activeTroll?.runawayRestart && !prefs.chaosSettings?.runawayRestart) return;
                const rx = (Math.random() > 0.5 ? 1 : -1) * (140 + Math.round(Math.random() * 110));
                const ry = (Math.random() > 0.5 ? 1 : -1) * (45 + Math.round(Math.random() * 50));
                setRunawayOffset({ x: rx, y: ry });
              }}
              onFocus={() => setRestartFocused(true)}
              onBlur={() => {
                tabArmedRef.current = 0;
                setRestartFocused(false);
              }}
              onClick={() => {
                tabArmedRef.current = 0;
                setRunawayOffset({ x: 0, y: 0 });
                setRestartFocused(false);
                inputRef.current?.focus({ preventScroll: true });
                setFocused(true);
                if (prefs.mode === "custom" || (prefs.repeatQuotes === "typing" && startedAt && !finished)) {
                  if (prefs.repeatedPace && lastRunWpmRef.current && prefs.paceCaret === "off") {
                    setRepeatPaceWpm(lastRunWpmRef.current);
                  }
                  resetSessionState();
                } else {
                  void fetchSnippet({ weak: activeWeakDrill });
                }
              }}
              aria-label="Restart test"
              style={
                (activeTroll?.runawayRestart || prefs.chaosSettings?.runawayRestart) &&
                (runawayOffset.x !== 0 || runawayOffset.y !== 0)
                  ? {
                      transform: `translate3d(${runawayOffset.x}px, ${runawayOffset.y}px, 0)`,
                      transition: "transform 120ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }
                  : undefined
              }
              className={`no-focus-ring flex items-center justify-center rounded-lg cursor-pointer px-7 py-2.5 border-2 transition-colors duration-125 ${
                restartFocused
                  ? "border-[var(--text)] bg-[var(--bg-alt)]/80 text-[var(--text)]"
                  : "border-transparent bg-transparent text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <RotateCw size={18} strokeWidth={2.2} />
            </button>

            {restartFocused && (
              <div
                role="tooltip"
                className="tc-tooltip-in pointer-events-none absolute top-[calc(100%+8px)] left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded bg-[var(--bg-alt)] text-[var(--text)] text-[0.74rem] font-medium z-20"
              >
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-[var(--bg-alt)]" />
                Restart Test
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Balanced bottom spacer so the code block sits centered like the screenshot */}
      <div className="h-[24px] shrink-0" />

      {/* Custom Duration / Lines Modal */}
      <CustomAmountModal
        open={customAmountOpen}
        mode={prefs.mode === "time" ? "time" : "lines"}
        value={customAmountDraft}
        onChange={setCustomAmountDraft}
        onClose={() => setCustomAmountOpen(false)}
        onApply={(clamped) => {
          if (prefs.mode === "time") {
            setOverrideTimeSec(clamped);
          } else {
            setOverrideLines(clamped);
            void fetchSnippet();
          }
        }}
      />

      {/* Custom Code / GitHub URL Modal */}
      <CustomCodeModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        urlDraft={customUrlDraft}
        onUrlDraftChange={setCustomUrlDraft}
        codeDraft={customCodeDraft}
        onCodeDraftChange={setCustomCodeDraft}
        error={customError}
        busy={customBusy}
        onSubmit={() => void handleLoadCustom()}
        focusTarget={customModalFocus}
      />
    </div>
  );
}
