"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Eye, EyeOff, RotateCw, Swords, Trophy } from "lucide-react";
import { generateProceduralSnippet } from "@/lib/generator";
import { LANGUAGE_MAP } from "@/lib/languages";
import { calcAccuracy, calcConsistency, calcRawWpm, calcWpm } from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";
import { safeJson } from "@/lib/http";
import { useApp } from "./AppContext";
import {
  DuelTypingCanvas,
  OPPONENT_COLORS,
  type DuelGhostCursor,
  type DuelRacer,
} from "./DuelTypingCanvas";
import type { LanguageId } from "@/lib/types";

export interface ChallengeData {
  id: string;
  slug: string;
  creatorName: string;
  language: LanguageId;
  mode: string;
  subMode: string;
  targetLines: number;
  seed: number | null;
  includeComments: boolean;
  includeTypes: boolean;
  symbolBoost: boolean;
  customCode: string | null;
  creatorWpm: number;
  creatorRawWpm: number;
  creatorAccuracy: number;
  creatorConsistency: number;
  creatorDurationSec: number;
  createdAt: string;
}

export interface ChallengeAttempt {
  rank: number;
  id: string;
  playerName: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  createdAt: string;
}

const INPUT_SENTINEL = " ";

export function ChallengeClient({ slug }: { slug: string }) {
  const { user, prefs, setTypingActive } = useApp();
  const [challenge, setChallenge] = useState<ChallengeData | null>(null);
  const [attempts, setAttempts] = useState<ChallengeAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ghostCharIndex, setGhostCharIndex] = useState(0);
  const [hideGhost, setHideGhost] = useState(false);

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
  const [result, setResult] = useState<{
    wpm: number;
    rawWpm: number;
    accuracy: number;
    consistency: number;
    durationSec: number;
    verdict: "won" | "lost" | "tied";
    deltaWpm: number;
  } | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typedRef = useRef("");
  const totalKeystrokesRef = useRef(0);
  const totalErrorsRef = useRef(0);
  const timelineRef = useRef<number[]>([]);
  const lastSecRef = useRef(0);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/challenges/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Challenge not found");
        return safeJson<{ challenge: ChallengeData; attempts: ChallengeAttempt[] } | null>(
          res,
          null
        );
      })
      .then((data) => {
        if (!data?.challenge) throw new Error("Challenge not found");
        setChallenge(data.challenge);
        setAttempts(data.attempts ?? []);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const code = useMemo(() => {
    if (!challenge) return "";
    if (challenge.customCode) return challenge.customCode;
    return generateProceduralSnippet({
      language: challenge.language,
      targetLines: challenge.targetLines,
      includeComments: challenge.includeComments,
      includeTypes: challenge.includeTypes,
      symbolBoost: challenge.symbolBoost,
      seed: challenge.seed ?? 1,
    }).code;
  }, [challenge]);

  const resetRun = useCallback(() => {
    setTyped("");
    typedRef.current = "";
    setStartedAt(null);
    setElapsedSec(0);
    setGhostCharIndex(0);
    setFinished(false);
    setResult(null);
    totalKeystrokesRef.current = 0;
    totalErrorsRef.current = 0;
    timelineRef.current = [];
    lastSecRef.current = 0;
    if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  // Fade header/footer cleanly while typing
  useEffect(() => {
    setTypingActive(Boolean(startedAt && !finished));
    return () => setTypingActive(false);
  }, [finished, setTypingActive, startedAt]);

  // Elapsed timer for stats & progress
  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      const sec = (Date.now() - startedAt) / 1000;
      setElapsedSec(sec);
      const whole = Math.floor(sec);
      if (whole > lastSecRef.current && whole > 0) {
        lastSecRef.current = whole;
        timelineRef.current.push(calcRawWpm(totalKeystrokesRef.current, sec));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, finished]);

  // Smooth 60fps ghost cursor for the challenger
  useEffect(() => {
    if (!startedAt || finished || !challenge || !code || hideGhost) return;
    let rafId = 0;
    const charsPerSec = Math.max(0.5, (challenge.creatorWpm * 5) / 60);
    const tick = () => {
      const sec = (Date.now() - startedAt) / 1000;
      const idx = Math.min(code.length, Math.floor(sec * charsPerSec));
      setGhostCharIndex((prev) => (prev === idx ? prev : idx));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [challenge, code, finished, hideGhost, startedAt]);

  const finishRun = useCallback(
    async (finalTyped: string) => {
      if (!challenge || finished) return;
      setFinished(true);
      const durationSec = Math.max(0.5, startedAt ? (Date.now() - startedAt) / 1000 : 1);
      let correct = 0;
      for (let i = 0; i < Math.min(finalTyped.length, code.length); i++) {
        if (finalTyped[i] === code[i]) correct++;
      }
      const wpm = calcWpm(correct, durationSec);
      const rawWpm = calcRawWpm(totalKeystrokesRef.current || finalTyped.length, durationSec);
      const accuracy = calcAccuracy(
        Math.max(0, totalKeystrokesRef.current - totalErrorsRef.current),
        totalKeystrokesRef.current || finalTyped.length
      );
      const consistency = calcConsistency(
        timelineRef.current.length > 0 ? timelineRef.current : [rawWpm]
      );
      const deltaWpm = Number((wpm - challenge.creatorWpm).toFixed(1));
      const verdict: "won" | "lost" | "tied" =
        deltaWpm > 0 ? "won" : deltaWpm < 0 ? "lost" : "tied";

      setResult({ wpm, rawWpm, accuracy, consistency, durationSec, verdict, deltaWpm });

      setSubmitting(true);
      try {
        const res = await fetch(`/api/challenges/${encodeURIComponent(challenge.slug)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: user ? user.username : guestName || "Guest",
            wpm,
            rawWpm,
            accuracy,
            consistency,
            durationSec,
          }),
        });
        const data = await safeJson<{ attempts?: ChallengeAttempt[] }>(res, {});
        if (res.ok && data.attempts) setAttempts(data.attempts);
      } finally {
        setSubmitting(false);
      }
    },
    [challenge, code, finished, guestName, startedAt, user]
  );

  const applyChar = useCallback(
    (ch: string) => {
      if (finished || !code) return;
      const now = Date.now();
      if (!startedAt) setStartedAt(now);
      const cur = typedRef.current;
      if (cur.length >= code.length) return;
      const expected = code[cur.length];
      const ok = ch === expected;
      totalKeystrokesRef.current += 1;
      if (!ok) totalErrorsRef.current += 1;
      playKeySound(
        prefs.soundPack,
        ch === "\n" ? "enter" : ok ? "ok" : "err",
        prefs.soundVolume,
        prefs.soundOnError
      );

      let next = cur + ch;
      if (ch === "\n" && expected === "\n" && prefs.autoIndent) {
        let i = next.length;
        while (i < code.length && code[i] === " ") {
          next += " ";
          i++;
        }
      }
      typedRef.current = next;
      setTyped(next);
      if (next.length >= code.length) {
        void finishRun(next);
      }
    },
    [code, finishRun, finished, prefs.autoIndent, prefs.soundOnError, prefs.soundPack, prefs.soundVolume, startedAt]
  );

  const applyBackspace = useCallback(() => {
    if (finished) return;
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
    typedRef.current = next;
    setTyped(next);
  }, [finished, prefs.autoIndent]);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/challenge/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">loading challenge...</div>;
  }
  if (error || !challenge) {
    return (
      <div className="py-16 text-center flex flex-col items-center gap-4">
        <p className="text-sm text-[var(--error)]">{error || "Challenge not found"}</p>
        <Link href="/" className="tc-btn-primary text-xs px-5 py-2.5">
          back to typing test
        </Link>
      </div>
    );
  }

  const langName = LANGUAGE_MAP[challenge.language]?.name || challenge.language;
  const userProgressPct = code.length > 0 ? Math.min(100, (typed.length / code.length) * 100) : 0;
  const ghostProgressPct =
    code.length > 0 ? Math.min(100, (ghostCharIndex / code.length) * 100) : 0;

  let correct = 0;
  for (let i = 0; i < Math.min(typed.length, code.length); i++) {
    if (typed[i] === code[i]) correct++;
  }
  const liveWpm = startedAt ? calcWpm(correct, Math.max(0.5, elapsedSec)) : 0;
  const liveAcc =
    totalKeystrokesRef.current > 0
      ? calcAccuracy(
          Math.max(0, totalKeystrokesRef.current - totalErrorsRef.current),
          totalKeystrokesRef.current
        )
      : 100;

  const racers: DuelRacer[] = [
    {
      id: "self",
      label: `${user ? user.username : guestName || "you"} (you)`,
      isSelf: true,
      progressPct: userProgressPct,
      wpm: liveWpm,
      accuracy: liveAcc,
      color: "var(--main)",
    },
    {
      id: "creator",
      label: challenge.creatorName,
      isSelf: false,
      progressPct: ghostProgressPct,
      wpm: challenge.creatorWpm,
      accuracy: challenge.creatorAccuracy,
      color: OPPONENT_COLORS[0]!,
    },
  ];

  const ghosts: DuelGhostCursor[] = startedAt
    ? [
        {
          id: "creator",
          name: challenge.creatorName,
          charIndex: ghostCharIndex,
          color: OPPONENT_COLORS[0]!,
          finished: ghostCharIndex >= code.length,
        },
      ]
    : [];

  return (
    <div className="w-full max-w-[1440px] mx-auto py-4 sm:py-6 flex flex-col gap-6">
      {/* Minimal frameless top bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 transition-opacity duration-200 ${
          startedAt && !finished ? "opacity-45 hover:opacity-100" : "opacity-100"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
          <Swords size={16} className="text-[var(--main)]" />
          <span className="text-[var(--sub)]">beat</span>
          <span className="text-[var(--text)] font-medium">{challenge.creatorName}</span>
          <span className="text-[var(--sub)] tabular-nums">
            · {langName} · target {Math.round(challenge.creatorWpm)} wpm
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {!user && !startedAt && (
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={24}
              placeholder="your name"
              className="tc-input bg-[var(--bg-alt)] text-xs py-1 px-2.5 w-32"
            />
          )}
          <button
            type="button"
            onClick={toggleHideGhost}
            title="Hide live opponent ghost cursor and progress bar until you finish"
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hideGhost ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            {hideGhost ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{hideGhost ? "opponent hidden" : "hide opponent"}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            {copied ? <Check size={13} className="text-[var(--main)]" /> : <Copy size={13} />}
            <span>{copied ? "copied" : "copy link"}</span>
          </button>
          <button
            type="button"
            onClick={resetRun}
            className="inline-flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
            title="Restart challenge"
          >
            <RotateCw size={13} />
            <span>restart</span>
          </button>
        </div>
      </div>

      {/* Typing surface (frameless) OR Head-to-head result */}
      {result ? (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Trophy
                size={20}
                className={result.verdict === "won" ? "text-[var(--main)]" : "text-[var(--sub)]"}
              />
              <h2 className="text-lg font-medium text-[var(--text)]">
                {result.verdict === "won"
                  ? `You beat ${challenge.creatorName} by +${result.deltaWpm} WPM!`
                  : result.verdict === "tied"
                  ? `Dead heat with ${challenge.creatorName}!`
                  : `${challenge.creatorName} leads by ${Math.abs(result.deltaWpm)} WPM`}
              </h2>
            </div>
            {submitting && <span className="text-xs text-[var(--sub)]">saving attempt...</span>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-2 border border-[var(--main)]/40">
              <div className="text-[var(--sub)]">{user ? user.username : guestName || "You"}</div>
              <div className="text-3xl font-medium text-[var(--main)] tabular-nums">
                {Math.round(result.wpm)} <span className="text-sm text-[var(--sub)]">wpm</span>
              </div>
              <div className="flex gap-4 text-[var(--sub)] tabular-nums">
                <span>{result.accuracy.toFixed(1)}% acc</span>
                <span>{result.durationSec.toFixed(1)}s</span>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-2 border border-[var(--sub-alt)]/50">
              <div className="text-[var(--sub)]">{challenge.creatorName}</div>
              <div className="text-3xl font-medium text-[var(--text)] tabular-nums">
                {Math.round(challenge.creatorWpm)}{" "}
                <span className="text-sm text-[var(--sub)]">wpm</span>
              </div>
              <div className="flex gap-4 text-[var(--sub)] tabular-nums">
                <span>{challenge.creatorAccuracy.toFixed(1)}% acc</span>
                <span>{challenge.creatorDurationSec.toFixed(1)}s</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={resetRun} className="tc-btn-primary text-xs px-5 py-2.5">
              rematch
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="tc-btn-subtle text-xs px-4 py-2.5"
            >
              {copied ? "copied" : "copy challenge link"}
            </button>
            <Link href="/" className="tc-btn-subtle text-xs px-4 py-2.5">
              new test
            </Link>
          </div>
        </section>
      ) : (
        <DuelTypingCanvas
          code={code}
          language={challenge.language}
          typed={typed}
          active={!finished}
          disabled={finished}
          racers={hideGhost && !finished ? racers.filter((r) => r.isSelf) : racers}
          ghosts={hideGhost && !finished ? [] : ghosts}
          opponentHiddenCount={hideGhost && !finished ? 1 : 0}
          ghostTransitionMs={80}
          inputRef={inputRef}
          onChar={applyChar}
          onBackspace={applyBackspace}
          onEnter={() => applyChar("\n")}
        />
      )}

      {/* Challenge attempts leaderboard (shown once finished or if attempts exist while idle) */}
      {attempts.length > 0 && (!startedAt || result) && (
        <section className="pt-4 border-t border-[var(--sub-alt)]/45 overflow-hidden">
          <div className="pb-3 text-xs text-[var(--sub)]">
            challenge leaderboard ({attempts.length})
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-[var(--sub)] border-b border-[var(--sub-alt)]/50">
                <th className="py-2 pr-4 font-normal w-10">#</th>
                <th className="py-2 px-3 font-normal">player</th>
                <th className="py-2 px-3 font-normal text-right">wpm</th>
                <th className="py-2 px-3 font-normal text-right">acc</th>
                <th className="py-2 pl-3 font-normal text-right">time</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id} className="border-b border-[var(--sub-alt)]/30 last:border-b-0">
                  <td className="py-2 pr-4 tabular-nums text-[var(--sub)]">{a.rank}</td>
                  <td className="py-2 px-3 text-[var(--text)]">{a.playerName}</td>
                  <td className="py-2 px-3 text-right tabular-nums text-[var(--main)] font-medium">
                    {Math.round(a.wpm)}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-[var(--text)]">
                    {a.accuracy.toFixed(1)}%
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums text-[var(--sub)]">
                    {a.durationSec.toFixed(1)}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
