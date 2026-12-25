import { NextResponse } from "next/server";
import { getDb, plain, plainAll } from "@/lib/db";
import { getWeakBigrams, getWeakSymbols, mergeBigramDna, mergeSyntaxDna, round1 } from "@/lib/scoring";
import type { BigramDnaEntry, SyntaxDnaEntry } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const db = getDb();
  const userRow = plain<Record<string, unknown>>(
    db
      .prepare(
        `SELECT id, username, role, bio, github_handle, created_at FROM users WHERE username = ? AND is_banned = 0 LIMIT 1`
      )
      .get(username)
  );
  if (!userRow) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const userId = String(userRow.id);
  const results = plainAll<Record<string, unknown>>(
    db
      .prepare(
        `SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 300`
      )
      .all(userId)
  );

  const validResults = results.filter((r) => !r.is_flagged);
  const totalTests = validResults.length;
  const totalTimeSec = validResults.reduce((acc, r) => acc + Number(r.duration_sec || 0), 0);
  const avgWpm = totalTests > 0 ? round1(validResults.reduce((a, r) => a + Number(r.wpm), 0) / totalTests) : 0;
  const avgAcc = totalTests > 0 ? round1(validResults.reduce((a, r) => a + Number(r.accuracy), 0) / totalTests) : 0;
  const bestWpm = totalTests > 0 ? Math.max(...validResults.map((r) => Number(r.wpm))) : 0;

  // Personal bests per language
  const pbMap = new Map<string, { language: string; wpm: number; accuracy: number; mode: string; createdAt: string }>();
  for (const r of validResults) {
    const lang = String(r.language);
    const wpm = Number(r.wpm);
    const current = pbMap.get(lang);
    if (!current || wpm > current.wpm) {
      pbMap.set(lang, {
        language: lang,
        wpm,
        accuracy: Number(r.accuracy),
        mode: String(r.mode),
        createdAt: String(r.created_at),
      });
    }
  }

  // 12-week heatmap counts (84 days)
  const heatmap: Record<string, number> = {};
  for (const r of results) {
    const day = String(r.created_at).slice(0, 10);
    heatmap[day] = (heatmap[day] ?? 0) + 1;
  }

  // Aggregate lifetime Syntax DNA & bigrams
  let mergedDna: SyntaxDnaEntry[] = [];
  let mergedBigrams: BigramDnaEntry[] = [];
  for (const r of validResults) {
    try {
      const parsed = JSON.parse(String(r.syntax_dna_json || "[]"));
      if (Array.isArray(parsed)) {
        mergedDna = mergeSyntaxDna(mergedDna, parsed as SyntaxDnaEntry[]);
      }
      const parsedBg = JSON.parse(String(r.bigrams_json || "[]"));
      if (Array.isArray(parsedBg)) {
        mergedBigrams = mergeBigramDna(mergedBigrams, parsedBg as BigramDnaEntry[]);
      }
    } catch {
      // ignore malformed
    }
  }

  // Compute daily streaks (UTC days)
  const activeDays = Array.from(new Set(validResults.map((r) => String(r.created_at).slice(0, 10)))).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDayMs: number | null = null;
  for (const iso of activeDays) {
    const ms = Date.parse(`${iso}T00:00:00Z`);
    if (prevDayMs !== null && Math.round((ms - prevDayMs) / 86400000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDayMs = ms;
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterdayIso = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  let currentStreak = 0;
  if (activeDays.includes(todayIso) || activeDays.includes(yesterdayIso)) {
    let cursorMs = Date.parse(`${activeDays.includes(todayIso) ? todayIso : yesterdayIso}T00:00:00Z`);
    const daySet = new Set(activeDays);
    while (daySet.has(new Date(cursorMs).toISOString().slice(0, 10))) {
      currentStreak += 1;
      cursorMs -= 86400000;
    }
  }

  return NextResponse.json({
    profile: {
      username: String(userRow.username),
      role: String(userRow.role),
      bio: String(userRow.bio ?? ""),
      githubHandle: String(userRow.github_handle ?? ""),
      createdAt: String(userRow.created_at),
    },
    stats: {
      totalTests,
      totalTimeSec: Math.round(totalTimeSec),
      avgWpm,
      avgAcc,
      bestWpm,
      currentStreak,
      longestStreak,
    },
    personalBests: Array.from(pbMap.values()).sort((a, b) => b.wpm - a.wpm),
    heatmap,
    weakSymbols: getWeakSymbols(mergedDna, 10),
    weakBigrams: getWeakBigrams(mergedBigrams, 10),
    recentTests: results.slice(0, 20).map((r) => ({
      id: String(r.id),
      language: String(r.language),
      mode: String(r.mode),
      subMode: String(r.sub_mode),
      source: String(r.source),
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      accuracy: Number(r.accuracy),
      consistency: Number(r.consistency),
      durationSec: Number(r.duration_sec),
      isFlagged: Boolean(r.is_flagged),
      createdAt: String(r.created_at),
    })),
  });
}
