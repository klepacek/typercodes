"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, RotateCw, Swords, Trophy } from "lucide-react";
import { generateProceduralSnippet } from "@/lib/generator";
import { LANGUAGE_MAP } from "@/lib/languages";
import { calcAccuracy, calcConsistency, calcRawWpm, calcWpm } from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";
import { safeJson } from "@/lib/http";
import { useApp } from "./AppContext";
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
  const { user, prefs } = useApp();
  const [challenge, setChallenge] = useState<ChallengeData | null>(null);
  const [attempts, setAttempts] = useState<ChallengeAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [focused, setFocused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [submitting, setSubmitting] = useState(false);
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
        return safeJson<{ challenge: ChallengeData; attempts: ChallengeAttempt[] } | null>(res, null);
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
    setFinished(false);
    setResult(null);
    totalKeystrokesRef.current = 0;
    totalErrorsRef.current = 0;
    timelineRef.current = [];
    lastSecRef.current = 0;
    if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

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

  const applyChar = (ch: string) => {
    if (finished || !code) return;
    const now = Date.now();
    if (!startedAt) setStartedAt(now);
    const cur = typedRef.current;
    if (cur.length >= code.length) return;
    const expected = code[cur.length];
    const ok = ch === expected;
    totalKeystrokesRef.current += 1;
    if (!ok) totalErrorsRef.current += 1;
    playKeySound(prefs.soundPack, ch === "\n" ? "enter" : ok ? "ok" : "err", prefs.soundVolume, prefs.soundOnError);

    let next = cur + ch;
    // Smart auto-indent after newline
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
  };

  const applyBackspace = () => {
    if (finished) return;
    const cur = typedRef.current;
    if (!cur) return;
    const next = cur.slice(0, -1);
    typedRef.current = next;
    setTyped(next);
  };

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
  const userProgress = code.length > 0 ? Math.min(1, typed.length / code.length) : 0;
  const ghostChars = startedAt
    ? Math.min(code.length, (elapsedSec * challenge.creatorWpm * 5) / 60)
    : 0;
  const ghostProgress = code.length > 0 ? Math.min(1, ghostChars / code.length) : 0;

  return (
    <div className="w-full max-w-[960px] mx-auto py-8 flex flex-col gap-6">
      {/* Challenger target banner */}
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="inline-flex items-center gap-2 text-xs text-[var(--main)]">
            <Swords size={14} />
            <span>head-to-head challenge · {langName}</span>
          </div>
          <h1 className="text-xl font-medium text-[var(--text)]">
            Beat <span className="text-[var(--main)]">{challenge.creatorName}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--sub)] tabular-nums">
            <span>target {Math.round(challenge.creatorWpm)} wpm</span>
            <span>{challenge.creatorAccuracy.toFixed(1)}% acc</span>
            <span>{challenge.creatorDurationSec.toFixed(1)}s</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user && (
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={24}
              placeholder="your name (optional)"
              className="tc-input bg-[var(--bg)] text-xs py-2 w-40"
            />
          )}
          <button
            type="button"
            onClick={handleCopyLink}
            className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "copied" : "copy link"}</span>
          </button>
          <button
            type="button"
            onClick={resetRun}
            className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3"
            title="Restart challenge"
          >
            <RotateCw size={13} />
          </button>
        </div>
      </section>

      {/* Live race progress bars */}
      <div className="rounded-xl bg-[var(--bg-alt)]/60 p-4 flex flex-col gap-2.5 text-xs">
        <div className="flex items-center gap-3">
          <span className="w-24 truncate text-[var(--text)]">you</span>
          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--main)] transition-all duration-100"
              style={{ width: `${Math.round(userProgress * 100)}%` }}
            />
          </div>
          <span className="w-12 text-right tabular-nums text-[var(--sub)]">
            {Math.round(userProgress * 100)}%
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-24 truncate text-[var(--sub)]">{challenge.creatorName}</span>
          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--sub)] transition-all duration-100"
              style={{ width: `${Math.round(ghostProgress * 100)}%` }}
            />
          </div>
          <span className="w-12 text-right tabular-nums text-[var(--sub)]">
            {Math.round(challenge.creatorWpm)}wpm
          </span>
        </div>
      </div>

      {/* Typing surface OR Head-to-head result */}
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
                {Math.round(challenge.creatorWpm)} <span className="text-sm text-[var(--sub)]">wpm</span>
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
            <button type="button" onClick={handleCopyLink} className="tc-btn-subtle text-xs px-4 py-2.5">
              {copied ? "copied" : "copy challenge link"}
            </button>
            <Link href="/" className="tc-btn-subtle text-xs px-4 py-2.5">
              new test
            </Link>
          </div>
        </section>
      ) : (
        <div
          onClick={() => inputRef.current?.focus()}
          className="relative rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--sub-alt)]/50 p-5 sm:p-7 cursor-text"
        >
          <textarea
            ref={inputRef}
            defaultValue={INPUT_SENTINEL}
            aria-label="Challenge typing input"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            data-tc-typing-input="true"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.metaKey || e.ctrlKey || e.altKey) return;
              if (e.key === "Backspace") {
                e.preventDefault();
                applyBackspace();
              } else if (e.key === "Enter") {
                e.preventDefault();
                applyChar("\n");
              } else if (e.key === "Tab") {
                e.preventDefault();
                applyChar(" ");
                applyChar(" ");
              } else if (e.key.length === 1) {
                e.preventDefault();
                applyChar(e.key);
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              if (v.length < INPUT_SENTINEL.length) {
                applyBackspace();
              } else if (v.length > INPUT_SENTINEL.length) {
                const inserted = v.slice(INPUT_SENTINEL.length);
                for (const ch of inserted) applyChar(ch);
              }
              e.target.value = INPUT_SENTINEL;
            }}
            className="absolute opacity-0 w-px h-px top-0 left-0"
            style={{ fontSize: "16px" }}
          />
          <pre
            className={`font-mono-code text-[0.95rem] sm:text-[1.1rem] leading-[1.7] whitespace-pre-wrap break-words select-none transition-opacity ${
              !focused && !startedAt ? "opacity-75" : "opacity-100"
            }`}
          >
            {code.split("").map((ch, i) => {
              const isTyped = i < typed.length;
              const isCurrent = i === typed.length;
              const ok = isTyped && typed[i] === ch;
              const err = isTyped && typed[i] !== ch;
              return (
                <span
                  key={i}
                  className={isCurrent && focused ? "border-l-2 border-[var(--caret)]" : undefined}
                  style={{
                    color: err ? "var(--error)" : ok ? "var(--text)" : "var(--sub)",
                    backgroundColor: err && ch === " " ? "var(--error-extra)" : undefined,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </pre>
          {!focused && !startedAt && (
            <div className="mt-4 text-xs text-[var(--sub)]">click here and start typing to race {challenge.creatorName}</div>
          )}
        </div>
      )}

      {/* Challenge attempts leaderboard */}
      {attempts.length > 0 && (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--bg)] text-xs text-[var(--sub)]">
            challenge leaderboard ({attempts.length})
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                <th className="py-2.5 px-5 font-normal w-12">#</th>
                <th className="py-2.5 px-3 font-normal">player</th>
                <th className="py-2.5 px-3 font-normal text-right">wpm</th>
                <th className="py-2.5 px-3 font-normal text-right">acc</th>
                <th className="py-2.5 px-5 font-normal text-right">time</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id} className="border-b border-[var(--bg)]/60 last:border-b-0">
                  <td className="py-2.5 px-5 tabular-nums text-[var(--sub)]">{a.rank}</td>
                  <td className="py-2.5 px-3 text-[var(--text)]">{a.playerName}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--main)] font-medium">
                    {Math.round(a.wpm)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text)]">
                    {a.accuracy.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-5 text-right tabular-nums text-[var(--sub)]">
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
