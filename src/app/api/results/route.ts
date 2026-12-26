import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidLanguage } from "@/lib/languages";
import { evaluateAntiCheat, mergeSyntaxDna, round1 } from "@/lib/scoring";
import { computeStreaksFromDates, nextStreakState } from "@/lib/streaks";
import type { CodeSource, SyntaxDnaEntry, TestMode } from "@/lib/types";

const VALID_MODES = new Set<TestMode>(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);
const VALID_SOURCES = new Set<CodeSource>(["procedural", "github", "custom"]);

function safeParseDna(raw: unknown): SyntaxDnaEntry[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const url = new URL(req.url);
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 30)));
  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    [user.id, limit]
  );
  return NextResponse.json({
    results: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      language: r.language,
      mode: r.mode,
      subMode: r.sub_mode,
      source: r.source,
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      cpm: Number(r.cpm),
      accuracy: Number(r.accuracy),
      consistency: Number(r.consistency),
      charsCorrect: Number(r.chars_correct),
      charsIncorrect: Number(r.chars_incorrect),
      charsExtra: Number(r.chars_extra),
      charsMissed: Number(r.chars_missed),
      durationSec: Number(r.duration_sec),
      syntaxDna: safeParseDna(r.syntax_dna_json),
      isFlagged: Boolean(r.is_flagged),
      flagReason: r.flag_reason ?? null,
      dailyDate: r.daily_date ?? null,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language = typeof body.language === "string" && isValidLanguage(body.language) ? body.language : null;
  const mode = typeof body.mode === "string" && VALID_MODES.has(body.mode as TestMode) ? (body.mode as TestMode) : null;
  const subMode = typeof body.subMode === "string" ? body.subMode.slice(0, 32) : "";
  const source = typeof body.source === "string" && VALID_SOURCES.has(body.source as CodeSource) ? (body.source as CodeSource) : "procedural";

  if (!language || !mode) {
    return NextResponse.json({ error: "Valid language and mode are required." }, { status: 400 });
  }

  const wpm = round1(Math.max(0, Number(body.wpm || 0)));
  const rawWpm = round1(Math.max(0, Number(body.rawWpm || 0)));
  const cpm = Math.max(0, Math.round(Number(body.cpm || 0)));
  const accuracy = round1(Math.max(0, Math.min(100, Number(body.accuracy || 0))));
  const consistency = round1(Math.max(0, Math.min(100, Number(body.consistency || 0))));
  const charsCorrect = Math.max(0, Math.floor(Number(body.charsCorrect || 0)));
  const charsIncorrect = Math.max(0, Math.floor(Number(body.charsIncorrect || 0)));
  const charsExtra = Math.max(0, Math.floor(Number(body.charsExtra || 0)));
  const charsMissed = Math.max(0, Math.floor(Number(body.charsMissed || 0)));
  const durationSec = round1(Math.max(0, Number(body.durationSec || 0)));
  const dailyDate = mode === "daily" ? new Date().toISOString().slice(0, 10) : null;
  const syntaxDna = Array.isArray(body.syntaxDna) ? mergeSyntaxDna(body.syntaxDna as SyntaxDnaEntry[]) : [];

  const user = await getCurrentUser();
  const check = evaluateAntiCheat({
    wpm,
    rawWpm,
    accuracy,
    charsCorrect,
    charsIncorrect,
    charsExtra,
    charsMissed,
    durationSec,
  });

  const db = await getDb();
  let isNewPb = false;

  if (!user) {
    const ip = getClientIp(req);
    const rl = await checkPersistentRateLimit(`results_guest:${ip}`, 40, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { saved: false, reason: "rate_limited", isFlagged: check.isFlagged, isNewPb: false },
        { status: 429 }
      );
    }
  } else if (!check.isFlagged) {
    const prevBest = await db.first<{ best_wpm: number | null }>(
      `SELECT MAX(wpm) as best_wpm
       FROM test_results
       WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ? AND is_flagged = 0`,
      [user.id, language, mode, subMode]
    );
    const prev = prevBest?.best_wpm !== null && prevBest?.best_wpm !== undefined ? Number(prevBest.best_wpm) : null;
    isNewPb = prev === null || wpm > prev;
  }

  const id = newId();
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO test_results
     (id, user_id, language, mode, sub_mode, source, wpm, raw_wpm, cpm, accuracy, consistency,
      chars_correct, chars_incorrect, chars_extra, chars_missed, duration_sec, syntax_dna_json,
      is_flagged, flag_reason, daily_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      user ? user.id : null,
      language,
      mode,
      subMode,
      source,
      wpm,
      rawWpm,
      cpm,
      accuracy,
      consistency,
      charsCorrect,
      charsIncorrect,
      charsExtra,
      charsMissed,
      durationSec,
      JSON.stringify(syntaxDna),
      check.isFlagged ? 1 : 0,
      check.flagReason,
      dailyDate,
      now,
    ]
  );

  let streakInfo: { current: number; longest: number } | undefined;
  if (user && !check.isFlagged) {
    if (isNewPb) {
      invalidateChampionCache();
    }
    const streakRow = await db.first<{
      streak_current: number;
      streak_longest: number;
      streak_last_day: string;
    }>(
      "SELECT streak_current, streak_longest, streak_last_day FROM users WHERE id = ?",
      [user.id]
    );
    let nextStreak: { current: number; longest: number; lastDay: string };
    if (streakRow?.streak_last_day) {
      nextStreak = nextStreakState(
        Number(streakRow.streak_current ?? 0),
        Number(streakRow.streak_longest ?? 0),
        String(streakRow.streak_last_day ?? "")
      );
    } else {
      const dateRows = await db.all<{ created_at: string }>(
        "SELECT created_at FROM test_results WHERE user_id = ? AND is_flagged = 0 ORDER BY created_at DESC LIMIT 365",
        [user.id]
      );
      const backfilled = computeStreaksFromDates(dateRows.map((r) => String(r.created_at)));
      nextStreak = {
        current: backfilled.current,
        longest: backfilled.longest,
        lastDay: backfilled.lastDay,
      };
    }
    await db.run(
      "UPDATE users SET streak_current = ?, streak_longest = ?, streak_last_day = ? WHERE id = ?",
      [nextStreak.current, nextStreak.longest, nextStreak.lastDay, user.id]
    );
    streakInfo = { current: nextStreak.current, longest: nextStreak.longest };
  }

  return NextResponse.json(
    {
      saved: true,
      guest: !user,
      id,
      isFlagged: check.isFlagged,
      flagReason: check.flagReason,
      isNewPb,
      ...(streakInfo ? { streak: streakInfo } : {}),
    },
    { status: 201 }
  );
}
