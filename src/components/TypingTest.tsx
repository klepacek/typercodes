"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./AppContext";
import { LANGUAGE_MAP } from "@/lib/languages";
import { tokenizeCode, type TokenKind } from "@/lib/generator/tokenizer";
import {
  TRACKED_SYMBOLS,
  calcAccuracy,
  calcConsistency,
  calcCpm,
  calcRawWpm,
  calcWpm,
} from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";
import type { CodeSource, SnippetResponse, SyntaxDnaEntry, TestMode } from "@/lib/types";
import { ResultsView, type CompletedTestStats } from "./ResultsView";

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

export function TypingTest() {
  const {
    prefs,
    updatePrefs,
    user,
    setTypingActive,
    openPalette,
    paletteOpen,
    drawerOpen,
    siteSettings,
  } = useApp();

  const [code, setCode] = useState<string>("");
  const [meta, setMeta] = useState<SnippetResponse["meta"]>({ source: "procedural" });
  const [loading, setLoading] = useState(true);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);

  // Typing session state
  const [typed, setTyped] = useState<string>("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);
  const [focused, setFocused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [completedStats, setCompletedStats] = useState<CompletedTestStats | null>(null);
  const [activeWeakDrill, setActiveWeakDrill] = useState<string[]>([]);

  // Custom modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customCodeDraft, setCustomCodeDraft] = useState("");
  const [customUrlDraft, setCustomUrlDraft] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);

  // Refs for DOM-measured caret & high-frequency stats
  const inputRef = useRef<HTMLInputElement>(null);
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const [caretPos, setCaretPos] = useState<{ left: number; top: number; height: number; width: number }>({
    left: 0,
    top: 0,
    height: 26,
    width: 12,
  });
  const [scrollOffset, setScrollOffset] = useState(0);
  const [errorPulse, setErrorPulse] = useState(0);

  const tabArmedRef = useRef<number>(0);
  const lastKeyMsRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const totalKeyErrorsRef = useRef<number>(0);
  const dnaMapRef = useRef<Map<string, SyntaxDnaEntry>>(new Map());
  const timelineRef = useRef<Array<{ sec: number; wpm: number; raw: number; errors: number }>>([]);
  const lastSecRecordedRef = useRef<number>(0);
  const errorsInCurrentSecRef = useRef<number>(0);
  const appendingMoreRef = useRef<boolean>(false);

  const targetLinesForMode = useMemo(() => {
    if (prefs.mode === "lines") return prefs.linesSubMode;
    if (prefs.mode === "snippet") {
      return prefs.snippetSubMode === "short" ? 8 : prefs.snippetSubMode === "long" ? 26 : 15;
    }
    if (prefs.mode === "time") return prefs.timeSubMode >= 60 ? 28 : 18;
    if (prefs.mode === "github") return 14;
    if (prefs.mode === "daily") return 16;
    return 14;
  }, [prefs.mode, prefs.linesSubMode, prefs.snippetSubMode, prefs.timeSubMode]);

  const resetSessionState = useCallback(() => {
    setTyped("");
    setStartedAt(null);
    setNowMs(0);
    setFinished(false);
    setCompletedStats(null);
    setScrollOffset(0);
    setTypingActive(false);
    totalKeystrokesRef.current = 0;
    totalKeyErrorsRef.current = 0;
    lastKeyMsRef.current = 0;
    dnaMapRef.current = new Map();
    timelineRef.current = [];
    lastSecRecordedRef.current = 0;
    errorsInCurrentSecRef.current = 0;
    appendingMoreRef.current = false;
  }, [setTypingActive]);

  const fetchSnippet = useCallback(
    async (opts?: { weak?: string[]; customUrl?: string; modeOverride?: TestMode }) => {
      const mode = opts?.modeOverride ?? prefs.mode;
      if (mode === "zen") {
        setLoading(false);
        setCode("");
        setMeta({ source: "procedural" });
        setLoadNotice(null);
        resetSessionState();
        return;
      }
      if (mode === "custom" && !opts?.customUrl) {
        setLoading(false);
        if (!code) setCustomModalOpen(true);
        return;
      }

      setLoading(true);
      setLoadNotice(null);
      resetSessionState();

      try {
        let url: string;
        if (opts?.customUrl) {
          url = `/api/snippets/github?lang=${encodeURIComponent(prefs.language)}&lines=${targetLinesForMode}&url=${encodeURIComponent(opts.customUrl)}`;
        } else if (mode === "github") {
          url = `/api/snippets/github?lang=${encodeURIComponent(prefs.language)}&lines=${targetLinesForMode}`;
        } else {
          const params = new URLSearchParams({
            lang: prefs.language,
            lines: String(targetLinesForMode),
            comments: prefs.includeComments ? "1" : "0",
            types: prefs.includeTypes ? "1" : "0",
            symbols: prefs.symbolBoost ? "1" : "0",
          });
          if (mode === "daily") params.set("daily", "1");
          if (opts?.weak && opts.weak.length > 0) params.set("weak", opts.weak.join(","));
          url = `/api/snippets/generate?${params.toString()}`;
        }

        const res = await fetch(url, { cache: "no-store" });
        const data = (await res.json()) as SnippetResponse;
        setCode(data.code || "");
        setMeta(data.meta || { source: "procedural" });
        if (data.meta?.fallbackReason) {
          setLoadNotice(data.meta.fallbackReason);
        }
      } catch {
        setLoadNotice("could not load code snippet — try refreshing.");
      } finally {
        setLoading(false);
        setTimeout(() => {
          inputRef.current?.focus();
          setFocused(true);
        }, 30);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      prefs.language,
      prefs.mode,
      prefs.includeComments,
      prefs.includeTypes,
      prefs.symbolBoost,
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
  ]);

  // Restore focus chrome on mouse movement when idle or after finishing
  useEffect(() => {
    const onMouseMove = () => {
      if (!startedAt || finished) {
        setTypingActive(false);
      }
    };
    window.addEventListener("mousemove", onMouseMove);
    return () => window.removeEventListener("mousemove", onMouseMove);
  }, [startedAt, finished, setTypingActive]);

  // Type-anywhere-to-focus convenience
  useEffect(() => {
    const onWindowKey = (e: KeyboardEvent) => {
      if (paletteOpen || drawerOpen || customModalOpen || finished) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Tab" || e.key === "Escape") return;
      if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
        inputRef.current?.focus();
        setFocused(true);
      }
    };
    window.addEventListener("keydown", onWindowKey);
    return () => window.removeEventListener("keydown", onWindowKey);
  }, [paletteOpen, drawerOpen, customModalOpen, finished]);

  // Tokenize code for subtle syntax highlighting
  const tokens = useMemo(() => tokenizeCode(code, prefs.language), [code, prefs.language]);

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
      let correct = 0;
      let incorrect = 0;
      const len = Math.min(typedStr.length, targetStr.length);
      for (let i = 0; i < len; i++) {
        if (typedStr[i] === targetStr[i]) correct++;
        else incorrect++;
      }
      const extra = Math.max(0, typedStr.length - targetStr.length);
      const missed = Math.max(0, targetStr.length - typedStr.length);
      return { correct, incorrect, extra, missed };
    },
    [prefs.mode]
  );

  const finishTest = useCallback(
    async (finalTyped: string, explicitDurationSec?: number) => {
      if (finished) return;
      setFinished(true);
      setTypingActive(false);

      const endMs = Date.now();
      const durationSec = Math.max(
        0.5,
        explicitDurationSec ?? (startedAt ? (endMs - startedAt) / 1000 : 1)
      );
      const charStats = computeCharStats(finalTyped, code);
      const wpm = calcWpm(charStats.correct, durationSec);
      const rawWpm = calcRawWpm(totalKeystrokesRef.current || finalTyped.length, durationSec);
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

      const subMode =
        prefs.mode === "time"
          ? `${prefs.timeSubMode}`
          : prefs.mode === "lines"
          ? `${prefs.linesSubMode}`
          : prefs.mode === "snippet"
          ? prefs.snippetSubMode
          : prefs.mode;

      const source: CodeSource =
        prefs.mode === "custom" ? "custom" : meta.source || "procedural";

      const syntaxDna = Array.from(dnaMapRef.current.values());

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
      };

      setCompletedStats(payload);

      if (prefs.mode !== "zen") {
        try {
          const res = await fetch("/api/results", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const savedData = (await res.json()) as {
              saved?: boolean;
              isFlagged?: boolean;
              flagReason?: string | null;
            };
            setCompletedStats((prev) =>
              prev
                ? {
                    ...prev,
                    saved: savedData.saved,
                    isFlagged: savedData.isFlagged,
                    flagReason: savedData.flagReason,
                  }
                : prev
            );
          }
        } catch {
          // ignore network errors silently
        }
      }
    },
    [code, computeCharStats, finished, meta.repo, meta.source, prefs, setTypingActive, startedAt]
  );

  // Live timer & per-second chart sampling
  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const elapsedSec = (now - startedAt) / 1000;
      const wholeSec = Math.floor(elapsedSec);

      if (wholeSec > lastSecRecordedRef.current && wholeSec >= 1) {
        lastSecRecordedRef.current = wholeSec;
        const cStats = computeCharStats(typed, code);
        timelineRef.current.push({
          sec: wholeSec,
          wpm: calcWpm(cStats.correct, elapsedSec),
          raw: calcRawWpm(totalKeystrokesRef.current, elapsedSec),
          errors: errorsInCurrentSecRef.current,
        });
        errorsInCurrentSecRef.current = 0;
      }

      if (prefs.mode === "time" && elapsedSec >= prefs.timeSubMode) {
        window.clearInterval(id);
        void finishTest(typed, prefs.timeSubMode);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [code, computeCharStats, finishTest, finished, prefs.mode, prefs.timeSubMode, startedAt, typed]);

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
      const params = new URLSearchParams({
        lang: prefs.language,
        lines: "14",
        comments: prefs.includeComments ? "1" : "0",
        types: prefs.includeTypes ? "1" : "0",
        symbols: prefs.symbolBoost ? "1" : "0",
      });
      void fetch(`/api/snippets/generate?${params.toString()}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((data: SnippetResponse) => {
          if (data.code) {
            setCode((prev) => `${prev}\n\n${data.code}`);
          }
        })
        .finally(() => {
          appendingMoreRef.current = false;
        });
    }
  }, [code.length, finished, prefs.includeComments, prefs.includeTypes, prefs.language, prefs.mode, prefs.symbolBoost, typed.length]);

  // Record Syntax DNA for a keystroke
  const recordSymbolEvent = useCallback((expectedChar: string, isError: boolean) => {
    if (!TRACKED_SYMBOLS.has(expectedChar)) return;
    const now = performance.now();
    const latency = lastKeyMsRef.current > 0 ? Math.min(2000, Math.round(now - lastKeyMsRef.current)) : 120;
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
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (finished || loading) return;

    // Quick Tab -> Enter restart (Monkeytype signature)
    if (e.key === "Tab") {
      e.preventDefault();
      tabArmedRef.current = Date.now();
      // If user isn't trying to restart, also allow Tab to insert spaces when expected
      if (prefs.mode !== "zen" && code.slice(typed.length, typed.length + prefs.tabSize).trim() === "" && code[typed.length] === " ") {
        const spaces = " ".repeat(prefs.tabSize);
        let nextTyped = typed;
        let idx = typed.length;
        for (const ch of spaces) {
          if (code[idx] === ch) {
            nextTyped += ch;
            idx++;
            totalKeystrokesRef.current += 1;
          }
        }
        if (nextTyped !== typed) {
          if (!startedAt) {
            setStartedAt(Date.now());
            setNowMs(Date.now());
            if (prefs.focusFade) setTypingActive(true);
          }
          setTyped(nextTyped);
          playKeySound(prefs.soundPack, "ok", prefs.soundVolume);
        }
      }
      return;
    }

    if (e.key === "Enter" && Date.now() - tabArmedRef.current < 1500) {
      e.preventDefault();
      tabArmedRef.current = 0;
      if (prefs.mode === "custom") {
        resetSessionState();
        inputRef.current?.focus();
      } else {
        void fetchSnippet({ weak: activeWeakDrill });
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // Zen mode typing
    if (prefs.mode === "zen") {
      if (e.key === "Backspace") {
        e.preventDefault();
        setTyped((prev) => prev.slice(0, -1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          void finishTest(typed);
          return;
        }
        if (!startedAt) {
          setStartedAt(Date.now());
          setNowMs(Date.now());
          if (prefs.focusFade) setTypingActive(true);
        }
        setTyped((prev) => `${prev}\n`);
        playKeySound(prefs.soundPack, "enter", prefs.soundVolume);
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        if (!startedAt) {
          setStartedAt(Date.now());
          setNowMs(Date.now());
          if (prefs.focusFade) setTypingActive(true);
        }
        totalKeystrokesRef.current += 1;
        setTyped((prev) => prev + e.key);
        playKeySound(prefs.soundPack, "ok", prefs.soundVolume);
      }
      return;
    }

    if (!code) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      if (typed.length === 0) return;
      // Smart backspace across auto-indented spaces back to newline
      const lastNewline = typed.lastIndexOf("\n");
      if (prefs.autoIndent && lastNewline !== -1 && typed.slice(lastNewline + 1).trim() === "" && typed.length > lastNewline + 1) {
        setTyped(typed.slice(0, lastNewline));
      } else {
        setTyped(typed.slice(0, -1));
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const expected = code[typed.length];
      if (!startedAt) {
        setStartedAt(Date.now());
        setNowMs(Date.now());
        if (prefs.focusFade) setTypingActive(true);
      }
      const isOk = expected === "\n";
      totalKeystrokesRef.current += 1;
      if (!isOk) {
        totalKeyErrorsRef.current += 1;
        errorsInCurrentSecRef.current += 1;
        playKeySound(prefs.soundPack, "err", prefs.soundVolume);
        if (prefs.stopOnError) {
          setErrorPulse((n) => n + 1);
          return;
        }
      } else {
        playKeySound(prefs.soundPack, "enter", prefs.soundVolume);
      }

      let nextTyped = typed + "\n";
      // Auto-indent leading spaces on next line when enabled and Enter was right
      if (isOk && prefs.autoIndent) {
        let cursor = nextTyped.length;
        while (cursor < code.length && code[cursor] === " ") {
          nextTyped += " ";
          cursor++;
        }
      }

      setTyped(nextTyped);
      lastKeyMsRef.current = performance.now();
      if (nextTyped.length >= code.length) {
        void finishTest(nextTyped);
      }
      return;
    }

    if (e.key.length === 1) {
      e.preventDefault();
      if (typed.length >= code.length) return;
      if (!startedAt) {
        setStartedAt(Date.now());
        setNowMs(Date.now());
        if (prefs.focusFade) setTypingActive(true);
      }

      const expected = code[typed.length]!;
      const isOk = e.key === expected;
      totalKeystrokesRef.current += 1;
      recordSymbolEvent(expected, !isOk);

      if (!isOk) {
        totalKeyErrorsRef.current += 1;
        errorsInCurrentSecRef.current += 1;
        playKeySound(prefs.soundPack, "err", prefs.soundVolume);
        if (prefs.strictMode) {
          setErrorPulse((n) => n + 1);
          resetSessionState();
          return;
        }
        if (prefs.stopOnError) {
          setErrorPulse((n) => n + 1);
          return;
        }
      } else {
        playKeySound(prefs.soundPack, "ok", prefs.soundVolume);
      }

      const nextTyped = typed + e.key;
      setTyped(nextTyped);
      lastKeyMsRef.current = performance.now();

      if (nextTyped.length >= code.length) {
        void finishTest(nextTyped);
      }
    }
  };

  // Update smooth caret coordinates & viewport scroll
  useEffect(() => {
    const container = codeContainerRef.current;
    if (!container || finished) return;
    const targetSpan = charRefs.current.get(typed.length);
    if (!targetSpan) return;

    const cRect = container.getBoundingClientRect();
    const sRect = targetSpan.getBoundingClientRect();
    const left = sRect.left - cRect.left;
    const top = sRect.top - cRect.top;
    const height = Math.max(18, sRect.height);
    const width = Math.max(10, sRect.width || 11);

    setCaretPos({ left, top, height, width });

    // Scroll so active line stays around the 2nd-3rd visible row
    const lineHeight = height * 1.45;
    const wrapHeight = scrollWrapRef.current?.clientHeight || 280;
    const desiredTop = Math.max(0, top - lineHeight * 2.2);
    const maxScroll = Math.max(0, container.scrollHeight - wrapHeight + lineHeight);
    setScrollOffset(Math.min(maxScroll, desiredTop));
  }, [typed.length, code, finished, prefs.fontSize, prefs.lineNumbers]);

  // Pre-split lines with absolute char indices for fast rendering
  const renderedLines = useMemo(() => {
    const sourceText = prefs.mode === "zen" ? typed : code;
    const rawLines = sourceText.split("\n");
    let cursor = 0;
    return rawLines.map((text, lineIdx) => {
      const start = cursor;
      cursor += text.length + 1;
      return { text, start, lineIdx, newlineIdx: start + text.length };
    });
  }, [code, typed, prefs.mode]);

  const elapsedSec = startedAt ? Math.max(0.1, (nowMs - startedAt) / 1000) : 0;
  const charStats = useMemo(() => computeCharStats(typed, code), [code, computeCharStats, typed]);
  const liveWpm = startedAt ? Math.round(calcWpm(charStats.correct, elapsedSec)) : 0;
  const liveAcc =
    totalKeystrokesRef.current > 0
      ? Math.round(
          calcAccuracy(
            Math.max(0, totalKeystrokesRef.current - totalKeyErrorsRef.current),
            totalKeystrokesRef.current
          )
        )
      : 100;
  const timeLeft = Math.max(0, Math.ceil(prefs.timeSubMode - elapsedSec));
  const currentLineNum = typed.split("\n").length;
  const totalLinesNum = Math.max(1, code.split("\n").length);

  const handleLoadCustom = async () => {
    setCustomError(null);
    if (customUrlDraft.trim()) {
      setCustomModalOpen(false);
      await fetchSnippet({ customUrl: customUrlDraft.trim(), modeOverride: "custom" });
      return;
    }
    const cleaned = customCodeDraft.replace(/\r\n/g, "\n").replace(/\t/g, "  ").trim();
    if (cleaned.length < 10) {
      setCustomError("Paste at least a few characters of code or provide a GitHub file URL.");
      return;
    }
    setCode(cleaned);
    setMeta({ source: "custom" });
    setCustomModalOpen(false);
    resetSessionState();
    setTimeout(() => {
      inputRef.current?.focus();
      setFocused(true);
    }, 30);
  };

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
          resetSessionState();
          setTimeout(() => {
            inputRef.current?.focus();
            setFocused(true);
          }, 30);
        }}
        onDrillWeak={(symbols) => {
          setActiveWeakDrill(symbols);
          updatePrefs({ mode: "snippet" });
          void fetchSnippet({ weak: symbols, modeOverride: "snippet" });
        }}
      />
    );
  }

  const activeLang = LANGUAGE_MAP[prefs.language];

  const progressPct = useMemo(() => {
    if (!startedAt) return 0;
    if (prefs.mode === "time") {
      return Math.min(100, Math.max(0, (elapsedSec / Math.max(1, prefs.timeSubMode)) * 100));
    }
    if (prefs.mode === "zen") return 0;
    return code.length > 0 ? Math.min(100, (typed.length / code.length) * 100) : 0;
  }, [code.length, elapsedSec, prefs.mode, prefs.timeSubMode, startedAt, typed.length]);

  return (
    <div className="w-full flex flex-col items-center justify-center gap-8 sm:gap-10 py-2">
      {/* Mode Configuration Bar — clean text labels */}
      <div
        className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-2 rounded-lg bg-[var(--bg-alt)] px-3.5 py-2 text-[0.76rem] sm:text-[0.78rem] select-none transition-opacity duration-200 ${
          startedAt ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        {/* Code modifiers */}
        <div className="flex items-center gap-3.5 px-2">
          <button
            type="button"
            onClick={() => updatePrefs({ includeComments: !prefs.includeComments })}
            className={`cursor-pointer transition-colors duration-150 ${
              prefs.includeComments ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
            title="Include comments in generated snippets"
          >
            comments
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ includeTypes: !prefs.includeTypes })}
            className={`cursor-pointer transition-colors duration-150 ${
              prefs.includeTypes ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
            title="Include type annotations and structs"
          >
            types
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ symbolBoost: !prefs.symbolBoost })}
            className={`cursor-pointer transition-colors duration-150 ${
              prefs.symbolBoost ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
            title="Boost operator and bracket density"
          >
            symbols
          </button>
        </div>

        <span className="hidden lg:inline-block w-1 h-4 rounded-full bg-[var(--bg)] mx-1.5" />

        {/* Modes */}
        <div className="flex flex-wrap items-center justify-center gap-3.5 px-2">
          {(["time", "lines", "snippet", "github", "daily", "zen", "custom"] as TestMode[]).map((modeId) => (
            <button
              key={modeId}
              type="button"
              onClick={() => {
                if (modeId === "github" && !siteSettings.githubFetcherEnabled) {
                  setLoadNotice("live github fetcher is currently disabled by admin");
                  return;
                }
                if (modeId === "custom") {
                  updatePrefs({ mode: "custom" });
                  setCustomModalOpen(true);
                  return;
                }
                updatePrefs({ mode: modeId });
              }}
              className={`cursor-pointer transition-colors duration-150 ${
                prefs.mode === modeId ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {modeId}
            </button>
          ))}
        </div>

        {/* Sub-mode options */}
        {(prefs.mode === "time" || prefs.mode === "lines" || prefs.mode === "snippet" || prefs.mode === "custom") && (
          <>
            <span className="hidden lg:inline-block w-1 h-4 rounded-full bg-[var(--bg)] mx-1.5" />
            <div className="flex items-center gap-3 px-2">
              {prefs.mode === "time" &&
                ([15, 30, 60, 120] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => updatePrefs({ timeSubMode: sec })}
                    className={`cursor-pointer transition-colors duration-150 ${
                      prefs.timeSubMode === sec ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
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
                    onClick={() => updatePrefs({ linesSubMode: n })}
                    className={`cursor-pointer transition-colors duration-150 ${
                      prefs.linesSubMode === n ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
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
              {prefs.mode === "custom" && (
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(true)}
                  className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer transition-colors duration-150"
                >
                  edit
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Language selector + live telemetry */}
      <div className="w-full max-w-[920px] flex flex-col gap-3">
        <div className="flex items-center justify-between min-h-[28px] px-1">
          {/* Live counters once typing starts */}
          <div className={`flex items-center gap-5 text-[1.2rem] text-[var(--main)] transition-opacity duration-200 ${startedAt ? "opacity-100" : "opacity-0"}`}>
            <span className="tabular-nums">
              {prefs.mode === "time"
                ? `${timeLeft}s`
                : prefs.mode === "zen"
                ? `${Math.floor(elapsedSec)}s`
                : `${currentLineNum}/${totalLinesNum}`}
            </span>
            {prefs.showLiveWpm && <span className="tabular-nums text-[var(--main)]/85">{liveWpm} wpm</span>}
            {prefs.showLiveAcc && <span className="tabular-nums text-[var(--sub)] text-sm">{liveAcc}%</span>}
          </div>

          {/* Language & Source Pill */}
          <div className={`flex items-center gap-3 text-[0.82rem] transition-opacity duration-200 ${startedAt ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
            <button
              type="button"
              onClick={() => openPalette("language")}
              className="px-2.5 py-1 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              language: <span className="text-[var(--text)]">{activeLang?.name || prefs.language}</span>
            </button>

            {activeWeakDrill.length > 0 && (
              <span className="text-[0.72rem] text-[var(--main)] bg-[var(--bg-alt)] px-2 py-1 rounded-md">
                drilling: {activeWeakDrill.join(" ")}
              </span>
            )}

            {meta.repo && (
              <a
                href={meta.url || `https://github.com/${meta.repo}`}
                target="_blank"
                rel="noreferrer"
                className="text-[0.74rem] text-[var(--sub)] hover:text-[var(--main)] transition-colors duration-150"
              >
                source: {meta.repo}
              </a>
            )}
            {!meta.repo && prefs.mode === "daily" && meta.dailyDate && (
              <span className="text-[0.74rem] text-[var(--sub)]">{meta.dailyDate}</span>
            )}
          </div>

          <div className="hidden sm:block w-[110px]" />
        </div>

        {/* Sleek minimal 2px live progress bar */}
        <div className="w-full h-[2px] rounded-full bg-[var(--bg-alt)] overflow-hidden">
          <div
            className="h-full bg-[var(--main)] transition-all duration-150 ease-out"
            style={{
              width: `${progressPct}%`,
              opacity: startedAt && prefs.mode !== "zen" ? 1 : 0,
            }}
          />
        </div>

        {loadNotice && !startedAt && (
          <div className="text-center text-xs text-[var(--main)]/85">{loadNotice}</div>
        )}

        {/* Code Typing Canvas */}
        <div
          key={errorPulse > 0 ? undefined : "canvas"}
          onClick={() => {
            inputRef.current?.focus();
            setFocused(true);
          }}
          className={`relative w-full min-h-[220px] max-h-[340px] cursor-text select-none rounded-xl ${
            errorPulse > 0 ? "tc-error-shake" : ""
          }`}
          onAnimationEnd={() => setErrorPulse(0)}
        >
          <input
            ref={inputRef}
            data-tc-typing-input="true"
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value=""
            onChange={() => undefined}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onPaste={(e) => e.preventDefault()}
            aria-label="Code typing input"
            className="absolute opacity-0 w-px h-px pointer-events-none"
          />

          <div
            ref={scrollWrapRef}
            style={{
              maskImage: "linear-gradient(to bottom, black 0%, black 84%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 84%, transparent 100%)",
            }}
            className={`relative overflow-hidden transition-[filter,opacity] duration-200 max-h-[340px] ${
              loading && code
                ? "opacity-35 blur-[1px]"
                : !focused && !loading
                ? "blur-[4px] opacity-40"
                : "blur-0 opacity-100"
            }`}
          >
            {loading && !code ? (
              <div className="h-[220px] flex items-center justify-center text-sm text-[var(--sub)]">
                generating {activeLang?.name || prefs.language}...
              </div>
            ) : (
              <div
                ref={codeContainerRef}
                style={{
                  fontSize: `${prefs.fontSize}px`,
                  lineHeight: 1.55,
                  transform: `translate3d(0, -${scrollOffset}px, 0)`,
                }}
                className="relative transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform font-mono-code whitespace-pre pb-12"
              >
                {/* GPU-composited animated caret */}
                {focused && !loading && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 z-10 will-change-transform ${
                      !startedAt ? "tc-caret-blink" : ""
                    }`}
                    style={{
                      transform: `translate3d(${
                        prefs.caretStyle === "line" ? caretPos.left - 1 : caretPos.left
                      }px, ${
                        prefs.caretStyle === "underline"
                          ? caretPos.top + caretPos.height - 3
                          : caretPos.top + 2
                      }px, 0)`,
                      transition: prefs.smoothCaret
                        ? "transform 65ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease"
                        : "opacity 120ms ease",
                      width:
                        prefs.caretStyle === "line"
                          ? "2.5px"
                          : `${caretPos.width}px`,
                      height:
                        prefs.caretStyle === "underline"
                          ? "3px"
                          : `${caretPos.height - 4}px`,
                      backgroundColor:
                        prefs.caretStyle === "outline" ? "transparent" : "var(--caret)",
                      border:
                        prefs.caretStyle === "outline" ? "2px solid var(--caret)" : "none",
                      borderRadius: "2px",
                      opacity: prefs.caretStyle === "block" ? 0.45 : 1,
                    }}
                  />
                )}

                {prefs.mode === "zen" && typed.length === 0 && (
                  <span
                    ref={(el) => {
                      if (el) charRefs.current.set(0, el);
                    }}
                    className="inline-block text-[var(--sub)]"
                  >
                    start typing anything (press shift+enter to finish)
                  </span>
                )}

                {renderedLines.map((line) => (
                  <div key={line.lineIdx} className="flex items-start min-h-[1.55em]">
                    {prefs.lineNumbers && (
                      <span
                        className="inline-block w-8 pr-3 text-right text-[var(--sub)]/50 select-none shrink-0 text-[0.78em]"
                        style={{ lineHeight: 2 }}
                      >
                        {line.lineIdx + 1}
                      </span>
                    )}
                    <div className="flex-1 min-w-0 whitespace-pre-wrap break-all">
                      {line.text.split("").map((ch, localIdx) => {
                        const absIdx = line.start + localIdx;
                        const isTyped = absIdx < typed.length;
                        const typedChar = typed[absIdx];
                        const isCorrect = isTyped && (prefs.mode === "zen" || typedChar === ch);
                        const isError = isTyped && prefs.mode !== "zen" && typedChar !== ch;
                        const tok = tokens[absIdx] ?? "plain";

                        let color = "var(--sub)";
                        if (isError) {
                          color = "var(--error)";
                        } else if (isCorrect) {
                          color = prefs.highlightMode === "mono" ? "var(--text)" : tokenColorVar(tok);
                        } else if (prefs.highlightMode === "full") {
                          color = tokenColorVar(tok);
                        }

                        const displayChar =
                          ch === " " && prefs.showWhitespaces
                            ? "·"
                            : isError && ch === " "
                            ? typedChar
                            : ch;

                        return (
                          <span
                            key={absIdx}
                            ref={(el) => {
                              if (el) charRefs.current.set(absIdx, el);
                              else charRefs.current.delete(absIdx);
                            }}
                            className="transition-colors duration-75"
                            style={{
                              color,
                              opacity:
                                !isTyped && prefs.highlightMode === "full" ? 0.5 : 1,
                              textDecoration: isError && ch === " " ? "underline" : "none",
                              backgroundColor:
                                isError && ch === " " ? "var(--error-extra)" : "transparent",
                              borderRadius: isError && ch === " " ? "2px" : "0",
                            }}
                          >
                            {displayChar}
                          </span>
                        );
                      })}
                      {/* Newline anchor for caret — clean text hint only when caret is at line end or whitespace mode is on */}
                      <span
                        ref={(el) => {
                          if (el) charRefs.current.set(line.newlineIdx, el);
                          else charRefs.current.delete(line.newlineIdx);
                        }}
                        className="inline-block ml-1.5 text-[0.58em] align-middle select-none transition-opacity duration-100"
                        style={{
                          color:
                            line.newlineIdx < typed.length &&
                            prefs.mode !== "zen" &&
                            typed[line.newlineIdx] !== "\n"
                              ? "var(--error)"
                              : "var(--sub)",
                          opacity:
                            line.lineIdx < renderedLines.length - 1
                              ? typed.length === line.newlineIdx
                                ? 0.75
                                : prefs.showWhitespaces
                                ? 0.45
                                : 0
                              : 0,
                        }}
                      >
                        enter
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unfocused blur prompt — clean text */}
          {!focused && !loading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="text-sm sm:text-base text-[var(--text)] tracking-tight">
                Click here or press any key to focus
              </div>
            </div>
          )}
        </div>

        {/* Restart action below canvas — clear text */}
        <div className="flex items-center justify-center pt-2">
          <button
            type="button"
            onClick={() => {
              if (prefs.mode === "custom") {
                resetSessionState();
                inputRef.current?.focus();
              } else {
                void fetchSnippet({ weak: activeWeakDrill });
              }
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)] transition-colors duration-150 cursor-pointer"
          >
            restart test
          </button>
        </div>
      </div>

      {/* Custom Code / GitHub URL Modal */}
      {customModalOpen && (
        <div
          className="tc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 backdrop-blur-[2px]"
          onMouseDown={() => setCustomModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Custom code snippet"
            className="tc-modal-panel w-full max-w-xl rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-6 flex flex-col gap-4"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--text)]">custom code</h2>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
              >
                close
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">
                import from a public GitHub file URL (optional)
              </label>
              <input
                type="url"
                value={customUrlDraft}
                onChange={(e) => setCustomUrlDraft(e.target.value)}
                placeholder="https://github.com/owner/repo/blob/main/src/index.ts"
                className="tc-input text-xs"
              />
            </div>

            <div className="text-center text-[0.7rem] text-[var(--sub)]">or paste code directly</div>

            <textarea
              value={customCodeDraft}
              onChange={(e) => setCustomCodeDraft(e.target.value)}
              rows={8}
              placeholder="Paste any code snippet you want to practice..."
              className="tc-input text-xs font-mono-code resize-y"
            />

            {customError && <div className="text-xs text-[var(--error)]">{customError}</div>}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="tc-btn-subtle text-xs"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={handleLoadCustom}
                className="tc-btn-primary text-xs"
              >
                use snippet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
