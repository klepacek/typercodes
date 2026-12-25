import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { parseIdList } from "@/lib/gamification";
import { getWeakSymbols, mergeSyntaxDna, round1 } from "@/lib/scoring";
import type { SyntaxDnaEntry } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
  const { username } = await context.params;
  const db = await getDb();
  const userRow = await db.first<Record<string, unknown>>(
    `SELECT id, username, role, bio, github_handle, avatar_url, custom_tag,
            level_override, granted_achievements_json, revoked_achievements_json, created_at
     FROM users WHERE username = ? AND is_banned = 0 LIMIT 1`,
    [username]
  );
  if (!userRow) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const userId = String(userRow.id);
  const results = await db.all<Record<string, unknown>>(
    "SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 300",
    [userId]
  );

  const validResults = results.filter((r) => !r.is_flagged);
  const totalTests = validResults.length;
  const totalTimeSec = validResults.reduce((acc, r) => acc + Number(r.duration_sec || 0), 0);
  const avgWpm = totalTests > 0 ? round1(validResults.reduce((a, r) => a + Number(r.wpm), 0) / totalTests) : 0;
  const avgAcc = totalTests > 0 ? round1(validResults.reduce((a, r) => a + Number(r.accuracy), 0) / totalTests) : 0;
  const bestWpm = totalTests > 0 ? Math.max(...validResults.map((r) => Number(r.wpm))) : 0;
  const maxAccuracy = totalTests > 0 ? Math.max(...validResults.map((r) => Number(r.accuracy))) : 0;
  const githubTests = validResults.filter((r) => String(r.source) === "github").length;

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

  const heatmap: Record<string, number> = {};
  for (const r of results) {
    const day = String(r.created_at).slice(0, 10);
    heatmap[day] = (heatmap[day] ?? 0) + 1;
  }

  let mergedDna: SyntaxDnaEntry[] = [];
  for (const r of validResults) {
    try {
      const parsed = JSON.parse(String(r.syntax_dna_json || "[]"));
      if (Array.isArray(parsed)) {
        mergedDna = mergeSyntaxDna(mergedDna, parsed as SyntaxDnaEntry[]);
      }
    } catch {
      // ignore malformed
    }
  }

  return NextResponse.json({
    profile: {
      username: String(userRow.username),
      role: String(userRow.role),
      bio: String(userRow.bio ?? ""),
      githubHandle: String(userRow.github_handle ?? ""),
      avatarUrl: String(userRow.avatar_url ?? ""),
      customTag: String(userRow.custom_tag ?? ""),
      levelOverride: String(userRow.level_override ?? ""),
      grantedAchievements: parseIdList(userRow.granted_achievements_json),
      revokedAchievements: parseIdList(userRow.revoked_achievements_json),
      createdAt: String(userRow.created_at),
    },
    stats: {
      totalTests,
      totalTimeSec: Math.round(totalTimeSec),
      avgWpm,
      avgAcc,
      bestWpm,
      maxAccuracy,
      distinctLanguages: pbMap.size,
      githubTests,
    },
    personalBests: Array.from(pbMap.values()).sort((a, b) => b.wpm - a.wpm),
    heatmap,
    weakSymbols: getWeakSymbols(mergedDna, 10),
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
  } catch (err) {
    console.error("[api/profile/[username]] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
