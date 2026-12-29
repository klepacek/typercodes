"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogOut, Play, RotateCcw, Swords } from "lucide-react";
import { useApp } from "./AppContext";
import {
  DuelTypingCanvas,
  OPPONENT_COLORS,
  type DuelGhostCursor,
  type DuelRacer,
} from "./DuelTypingCanvas";
import { LanguageIcon } from "./LanguageIcon";
import { ReplayModal } from "./ReplayModal";
import { LANGUAGE_MAP } from "@/lib/languages";
import { safeJson } from "@/lib/http";
import {
  compileReplayTimeline,
  getReplayStepAt,
  type ReplayDataDTO,
} from "@/lib/replay";
import { calcAccuracy, calcWpm, computeCharStats } from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";

type GhostPhase = "ready" | "countdown" | "racing" | "finished";
const INPUT_SENTINEL = " ";

export function GhostRaceView({ resultId }: { resultId: string }) {
  const { user, prefs, setTypingActive } = useApp();
  const [replay, setReplay] = useState<ReplayDataDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<GhostPhase>("ready");
  const [countdownLeft, setCountdownLeft] = useState(3);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [typed, setTyped] = useState("");
  const [hideGhost, setHideGhost] = useState(false);
  const [showReplayModal, setShowReplayModal] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    wpm: number;
    accuracy: number;
    durationSec: number;
  } | null>(null);

  const typedRef = useRef("");
  const keystrokesRef = useRef(0);
  const errorsRef = useRef(0);
  const autoInsertedIndicesRef = useRef<Set<number>>(new Set());
  const finishedRef = useRef(false);
  const raceStartPerfRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  typedRef.current = typed;

  useEffect(() => {
    try {
      setHideGhost(window.localStorage.getItem("typercodes:duel_hide_ghost") === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleHideGhost = useCallback(() => {
    setHideGhost((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("typercodes:duel_hide_ghost", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/replays/${encodeURIComponent(resultId)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await safeJson<{ error?: string }>(res, {});
          if (!cancelled) setError(data.error || "Ghost replay unavailable.");
          return;
        }
        const data = await safeJson<{ replay?: ReplayDataDTO }>(res, {});
        if (!cancelled) {
          if (data.replay) {
            setReplay(data.replay);
            setPhase("countdown");
            setCountdownLeft(3);
          } else {
            setError("Ghost replay unavailable.");
          }
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load ghost replay.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resultId]);

  const compiled = useMemo(
    () => (replay ? compileReplayTimeline(replay.targetCode, replay.frames) : null),
    [replay]
  );

  const isTimeMode = replay?.mode === "time";
  const timeLimitSec = useMemo(() => {
    if (!isTimeMode || !replay) return null;
    const parsedSub = Number(replay.subMode);
    if (Number.isFinite(parsedSub) && parsedSub > 0) return Math.max(1, parsedSub);
    if (Number.isFinite(replay.durationSec) && replay.durationSec > 0) {
      return Math.max(1, Math.round(replay.durationSec));
    }
    return Math.max(1, Math.round((compiled?.totalDurationMs ?? 30000) / 1000));
  }, [isTimeMode, replay, compiled]);

  const startRematch = useCallback(() => {
    setTyped("");
    typedRef.current = "";
    keystrokesRef.current = 0;
    errorsRef.current = 0;
    autoInsertedIndicesRef.current = new Set();
    finishedRef.current = false;
    setFinalStats(null);
    setElapsedMs(0);
    raceStartPerfRef.current = null;
    if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
    setCountdownLeft(3);
    setPhase("countdown");
  }, []);

  // Countdown timer
  useEffect(() => {
    if (phase !== "countdown") return;
    const targetMs = Date.now() + 3000;
    setCountdownLeft(3);
    const id = window.setInterval(() => {
      const left = Math.ceil((targetMs - Date.now()) / 1000);
      if (left <= 0) {
        window.clearInterval(id);
        setCountdownLeft(0);
        raceStartPerfRef.current = performance.now();
        setPhase("racing");
        requestAnimationFrame(() => inputRef.current?.focus());
      } else {
        setCountdownLeft(left);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  // Fade chrome cleanly while actively racing
  useEffect(() => {
    setTypingActive(phase === "racing");
    return () => setTypingActive(false);
  }, [phase, setTypingActive]);

  const finishGhostRace = useCallback(
    (finalTyped: string, explicitDurationSec?: number) => {
      if (!replay || finishedRef.current) return;
      finishedRef.current = true;
      const elapsedSec = Math.max(
        0.5,
        explicitDurationSec ??
          (raceStartPerfRef.current !== null ? performance.now() - raceStartPerfRef.current : 500) /
            1000
      );
      const stats = computeCharStats(finalTyped, replay.targetCode, autoInsertedIndicesRef.current);
      setFinalStats({
        wpm: Math.round(calcWpm(stats.correct, elapsedSec)),
        accuracy: Math.round(
          calcAccuracy(
            Math.max(0, keystrokesRef.current - errorsRef.current),
            Math.max(1, keystrokesRef.current)
          )
        ),
        durationSec: elapsedSec,
      });
      setPhase("finished");
    },
    [replay]
  );

  // 60fps ghost timeline loop
  useEffect(() => {
    if (phase !== "racing" && phase !== "finished") return;
    if (phase === "finished" && compiled && elapsedMs >= compiled.totalDurationMs) return;
    let raf = 0;
    const tick = () => {
      if (raceStartPerfRef.current !== null) {
        const nowElapsedMs = performance.now() - raceStartPerfRef.current;
        if (phase === "racing" && isTimeMode && timeLimitSec !== null && nowElapsedMs >= timeLimitSec * 1000) {
          setElapsedMs(timeLimitSec * 1000);
          finishGhostRace(typedRef.current, timeLimitSec);
          return;
        }
        setElapsedMs(nowElapsedMs);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, compiled, elapsedMs, isTimeMode, timeLimitSec, finishGhostRace]);

  const processBackspace = useCallback(() => {
    if (!replay || phase !== "racing") return;
    const cur = typedRef.current;
    if (!cur) return;
    const lastNewline = cur.lastIndexOf("\n");
    const next =
      prefs.autoIndent &&
      lastNewline !== -1 &&
      cur.slice(lastNewline + 1).trim() === "" &&
      cur.length > lastNewline + 1
        ? cur.slice(0, lastNewline)
        : cur.slice(0, -1);
    for (const idx of autoInsertedIndicesRef.current) {
      if (idx >= next.length) autoInsertedIndicesRef.current.delete(idx);
    }
    typedRef.current = next;
    setTyped(next);
  }, [phase, prefs.autoIndent, replay]);

  const processEnter = useCallback(() => {
    if (!replay || phase !== "racing") return;
    const target = replay.targetCode;
    let workingTyped = typedRef.current;
    if (workingTyped.length >= target.length) return;
    if (target[workingTyped.length] === " ") {
      let scan = workingTyped.length;
      while (scan < target.length && target[scan] === " ") scan++;
      if (scan < target.length && target[scan] === "\n") {
        const startIdx = workingTyped.length;
        workingTyped += target.slice(startIdx, scan);
        for (let i = startIdx; i < scan; i++) {
          autoInsertedIndicesRef.current.add(i);
        }
      }
    }
    const isOk = target[workingTyped.length] === "\n";
    keystrokesRef.current += 1;
    if (!isOk) errorsRef.current += 1;
    playKeySound(prefs.soundPack, isOk ? "enter" : "err", prefs.soundVolume, prefs.soundOnError);
    let next = workingTyped + "\n";
    if (isOk && prefs.autoIndent) {
      let i = next.length;
      while (i < target.length && target[i] === " ") {
        autoInsertedIndicesRef.current.add(i);
        next += " ";
        i++;
      }
    }
    typedRef.current = next;
    setTyped(next);
    if (next.length >= target.length) {
      finishGhostRace(next);
    }
  }, [finishGhostRace, phase, prefs.autoIndent, prefs.soundOnError, prefs.soundPack, prefs.soundVolume, replay]);

  const processChar = useCallback(
    (ch: string) => {
      if (!replay || phase !== "racing") return;
      const target = replay.targetCode;
      const cur = typedRef.current;
      if (cur.length >= target.length) return;
      const isOk = ch === target[cur.length];
      keystrokesRef.current += 1;
      if (!isOk) errorsRef.current += 1;
      playKeySound(prefs.soundPack, isOk ? "ok" : "err", prefs.soundVolume, prefs.soundOnError);
      const next = cur + ch;
      typedRef.current = next;
      setTyped(next);
      if (next.length >= target.length) {
        finishGhostRace(next);
      }
    },
    [finishGhostRace, phase, prefs.soundOnError, prefs.soundPack, prefs.soundVolume, replay]
  );

  // Quick restart shortcut (Shift+Enter when finished)
  useEffect(() => {
    if (phase !== "finished") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        startRematch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, startRematch]);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[var(--sub)]">
        loading ghost replay...
      </div>
    );
  }

  if (error || !replay || !compiled) {
    return (
      <div className="py-16 text-center flex flex-col items-center gap-4">
        <p className="text-sm text-[var(--error)]">{error || "Ghost replay unavailable."}</p>
        <Link href="/leaderboard" className="tc-btn-subtle text-xs px-4 py-2">
          back to leaderboard
        </Link>
      </div>
    );
  }

  const targetLen = Math.max(1, replay.targetCode.length);
  const ghostFinalIdx = Math.max(
    1,
    compiled.steps[compiled.steps.length - 1]?.charIndex ?? targetLen
  );
  const progressDenom = isTimeMode && timeLimitSec !== null ? ghostFinalIdx : targetLen;
  const ghostStep = getReplayStepAt(compiled.steps, elapsedMs);
  const ghostFinished =
    isTimeMode && timeLimitSec !== null
      ? elapsedMs >= timeLimitSec * 1000 || elapsedMs >= compiled.totalDurationMs
      : elapsedMs >= compiled.totalDurationMs;
  const ghostProgressPct = ghostFinished
    ? 100
    : Math.min(100, (ghostStep.charIndex / progressDenom) * 100);
  const ghostSec = Math.max(0.5, Math.min(elapsedMs, compiled.totalDurationMs) / 1000);
  const ghostWpm = ghostFinished
    ? Math.round(replay.wpm)
    : ghostStep.correctChars > 0
    ? Math.round(calcWpm(ghostStep.correctChars, ghostSec))
    : 0;
  const ghostAcc = ghostFinished
    ? Math.round(replay.accuracy)
    : ghostStep.keystrokes > 0
    ? Math.round(
        calcAccuracy(Math.max(0, ghostStep.keystrokes - ghostStep.errors), ghostStep.keystrokes)
      )
    : 100;

  const localCharStats = computeCharStats(typed, replay.targetCode, autoInsertedIndicesRef.current);
  const localCorrect = localCharStats.correct;
  const localElapsedSec = Math.max(0.5, elapsedMs / 1000);
  const myProgressPct =
    phase === "finished" && !(isTimeMode && timeLimitSec !== null)
      ? 100
      : Math.min(100, (typed.length / progressDenom) * 100);
  const myWpm = finalStats
    ? finalStats.wpm
    : phase === "racing" && localCorrect > 0
    ? Math.round(calcWpm(localCorrect, localElapsedSec))
    : 0;
  const myAcc = finalStats
    ? finalStats.accuracy
    : keystrokesRef.current > 0
    ? Math.round(
        calcAccuracy(
          Math.max(0, keystrokesRef.current - errorsRef.current),
          keystrokesRef.current
        )
      )
    : 100;

  const ghostDurationSec =
    isTimeMode && timeLimitSec !== null ? timeLimitSec : compiled.totalDurationMs / 1000;
  const youWon = finalStats
    ? isTimeMode && timeLimitSec !== null
      ? finalStats.wpm > Math.round(replay.wpm) ||
        (finalStats.wpm === Math.round(replay.wpm) &&
          finalStats.accuracy >= Math.round(replay.accuracy))
      : finalStats.durationSec <= ghostDurationSec
    : false;
  const wpmDelta = finalStats ? finalStats.wpm - Math.round(replay.wpm) : 0;
  const timeDelta = finalStats ? finalStats.durationSec - ghostDurationSec : 0;

  const racers: DuelRacer[] = [
    {
      id: "self",
      label: user?.username ? `${user.username} (you)` : "you",
      isSelf: true,
      progressPct: myProgressPct,
      wpm: myWpm,
      accuracy: myAcc,
      finished: phase === "finished",
      place: phase === "finished" ? (youWon ? 1 : 2) : null,
      color: "var(--main)",
    },
    {
      id: "ghost",
      label: `${replay.username} (ghost)`,
      isSelf: false,
      progressPct: ghostProgressPct,
      wpm: ghostWpm,
      accuracy: ghostAcc,
      finished: ghostFinished,
      place: phase === "finished" ? (youWon ? 2 : 1) : null,
      color: OPPONENT_COLORS[0]!,
    },
  ];

  const ghosts: DuelGhostCursor[] =
    phase === "racing" && !hideGhost
      ? [
          {
            id: "ghost",
            name: replay.username,
            charIndex: ghostStep.charIndex,
            color: OPPONENT_COLORS[0]!,
            finished: ghostFinished,
          },
        ]
      : [];

  const langName = LANGUAGE_MAP[replay.language]?.name || replay.language;

  return (
    <div className="w-full max-w-[1440px] mx-auto py-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-[var(--sub)]">
          <Swords size={15} className="text-[var(--main)]" />
          <span className="text-[var(--text)] font-medium">ghost duel</span>
          <LanguageIcon language={replay.language} size={13} />
          <span>
            {langName} ({replay.mode} {replay.subMode})
          </span>
          {isTimeMode && timeLimitSec !== null && phase === "racing" && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[var(--bg-alt)] text-[var(--main)] font-medium tabular-nums">
              {Math.max(0, Math.ceil(timeLimitSec - elapsedMs / 1000))}s
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleHideGhost}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            {hideGhost ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{hideGhost ? "show ghost" : "hide ghost"}</span>
          </button>
          <button
            type="button"
            onClick={startRematch}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>restart</span>
          </button>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--error)] transition-colors"
          >
            <LogOut size={13} />
            <span>exit</span>
          </Link>
        </div>
      </div>

      <DuelTypingCanvas
        code={replay.targetCode}
        language={replay.language}
        typed={typed}
        active={phase === "racing"}
        disabled={phase !== "racing"}
        racers={racers}
        ghosts={ghosts}
        ghostTransitionMs={55}
        inputRef={inputRef}
        onChar={processChar}
        onBackspace={processBackspace}
        onEnter={processEnter}
        dimmed={phase === "countdown"}
        waitingOverlay={
          phase === "countdown" ? (
            <div className="flex flex-col items-center gap-2 text-center pointer-events-none">
              <div className="text-5xl font-medium text-[var(--main)] tabular-nums">
                {countdownLeft}
              </div>
              <div className="text-xs text-[var(--sub)]">
                racing {replay.username}&apos;s {Math.round(replay.wpm)} wpm ghost
              </div>
            </div>
          ) : undefined
        }
      />

      {phase === "finished" && finalStats && (
        <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4 tc-stagger-1">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2
                className={`text-base font-medium ${
                  youWon ? "text-[var(--main)]" : "text-[var(--text)]"
                }`}
              >
                {youWon
                  ? `you beat ${replay.username}'s ghost`
                  : `${replay.username}'s ghost finished ahead`}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--sub)] tabular-nums">
                <span>
                  you <span className="text-[var(--text)]">{finalStats.wpm} wpm</span> (
                  {finalStats.accuracy}% acc, {finalStats.durationSec.toFixed(1)}s)
                </span>
                <span>
                  ghost <span className="text-[var(--text)]">{Math.round(replay.wpm)} wpm</span> (
                  {Math.round(replay.accuracy)}% acc, {ghostDurationSec.toFixed(1)}s)
                </span>
                <span className={wpmDelta >= 0 ? "text-[var(--main)]" : "text-[var(--error)]"}>
                  {wpmDelta >= 0 ? `+${wpmDelta}` : wpmDelta} wpm
                </span>
                {!(isTimeMode && timeLimitSec !== null) && (
                  <span className={timeDelta <= 0 ? "text-[var(--main)]" : "text-[var(--error)]"}>
                    {timeDelta <= 0 ? `${timeDelta.toFixed(1)}s` : `+${timeDelta.toFixed(1)}s`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startRematch}
                className="tc-btn-primary text-xs px-4 py-2"
              >
                <RotateCcw size={13} />
                <span>rematch ghost</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReplayModal(true)}
                className="tc-btn-subtle bg-[var(--bg)] text-xs px-3.5 py-2"
              >
                <Play size={13} />
                <span>watch their replay</span>
              </button>
              <Link
                href="/leaderboard"
                className="tc-btn-subtle bg-[var(--bg)] text-xs px-3.5 py-2"
              >
                back to leaderboard
              </Link>
            </div>
          </div>
        </div>
      )}

      <ReplayModal
        resultId={showReplayModal ? replay.resultId : null}
        onClose={() => setShowReplayModal(false)}
      />
    </div>
  );
}
