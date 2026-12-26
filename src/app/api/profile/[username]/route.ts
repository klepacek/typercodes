import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, parsePrivacy, parseProfileStyle } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { parseIdList } from "@/lib/gamification";
import { getWeakSymbols, mergeSyntaxDna, round1 } from "@/lib/scoring";
import { computeStreaksFromDates, resolveEffectiveStreak } from "@/lib/streaks";
import { DEFAULT_PROFILE_CUSTOMIZATION, type SyntaxDnaEntry } from "@/lib/types";

function isoWeekKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function buildSyntaxDnaHistory(validResultsDesc: Array<Record<string, unknown>>) {
  const asc = [...validResultsDesc].reverse();
  const parsedRuns: Array<{ createdAt: string; dna: SyntaxDnaEntry[] }> = [];
  for (const r of asc) {
    try {
      const raw = JSON.parse(String(r.syntax_dna_json || "[]"));
      if (Array.isArray(raw) && raw.length > 0) {
        parsedRuns.push({ createdAt: String(r.created_at), dna: raw as SyntaxDnaEntry[] });
      }
    } catch {
      // ignore malformed
    }
  }

  if (parsedRuns.length === 0) {
    return { buckets: [], trackedSymbols: [] as string[] };
  }

  const weekSet = new Set(parsedRuns.map((r) => isoWeekKey(r.createdAt)));
  const useWeeks = weekSet.size >= 2;

  type BucketAcc = {
    label: string;
    tests: number;
    symMap: Map<string, { attempts: number; errors: number; totalLatencyMs: number }>;
  };

  const bucketsMap = new Map<string, BucketAcc>();
  if (useWeeks) {
    for (const run of parsedRuns) {
      const key = isoWeekKey(run.createdAt);
      const b = bucketsMap.get(key) ?? { label: key.slice(5), tests: 0, symMap: new Map() };
      b.tests += 1;
      for (const e of run.dna) {
        const cur = b.symMap.get(e.symbol) ?? { attempts: 0, errors: 0, totalLatencyMs: 0 };
        cur.attempts += Number(e.attempts || 0);
        cur.errors += Number(e.errors || 0);
        cur.totalLatencyMs += Number(e.totalLatencyMs || 0);
        b.symMap.set(e.symbol, cur);
      }
      bucketsMap.set(key, b);
    }
  } else {
    const slice = parsedRuns.slice(-10);
    slice.forEach((run, i) => {
      const key = `run-${i + 1}`;
      const symMap = new Map<string, { attempts: number; errors: number; totalLatencyMs: number }>();
      for (const e of run.dna) {
        const cur = symMap.get(e.symbol) ?? { attempts: 0, errors: 0, totalLatencyMs: 0 };
        cur.attempts += Number(e.attempts || 0);
        cur.errors += Number(e.errors || 0);
        cur.totalLatencyMs += Number(e.totalLatencyMs || 0);
        symMap.set(e.symbol, cur);
      }
      bucketsMap.set(key, { label: `#${i + 1}`, tests: 1, symMap });
    });
  }

  const allTotals = new Map<string, number>();
  const finalBuckets = Array.from(bucketsMap.values())
    .slice(-12)
    .map((b) => {
      let totAttempts = 0;
      let totErrors = 0;
      let totLatency = 0;
      const symbols: Record<string, { accuracy: number; latencyMs: number; attempts: number }> = {};
      for (const [sym, v] of b.symMap.entries()) {
        if (v.attempts <= 0) continue;
        totAttempts += v.attempts;
        totErrors += v.errors;
        totLatency += v.totalLatencyMs;
        allTotals.set(sym, (allTotals.get(sym) ?? 0) + v.attempts);
        symbols[sym] = {
          accuracy: round1(((v.attempts - v.errors) / v.attempts) * 100),
          latencyMs: Math.round(v.totalLatencyMs / v.attempts),
          attempts: v.attempts,
        };
      }
      return {
        label: b.label,
        tests: b.tests,
        accuracy: totAttempts > 0 ? round1(((totAttempts - totErrors) / totAttempts) * 100) : 100,
        latencyMs: totAttempts > 0 ? Math.round(totLatency / totAttempts) : 0,
        symbols,
      };
    });

  const trackedSymbols = Array.from(allTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([s]) => s);

  return { buckets: finalBuckets, trackedSymbols };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const [db, viewer, championUserId] = await Promise.all([
      getDb(),
      getCurrentUser().catch(() => null),
      getLeaderboardChampionUserId().catch(() => null),
    ]);
    const userRow = await db.first<Record<string, unknown>>(
      `SELECT id, username, role, bio, github_handle, avatar_url, custom_tag,
              level_override, granted_achievements_json, revoked_achievements_json,
              privacy_json, profile_style_json, streak_current, streak_longest,
              streak_last_day, streak_reminders, created_at
       FROM users WHERE username = ? AND is_banned = 0 LIMIT 1`,
      [username]
    );
    if (!userRow) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userId = String(userRow.id);
    const privacy = parsePrivacy(
      typeof userRow.privacy_json === "string" ? userRow.privacy_json : null
    );
    const customization = parseProfileStyle(
      typeof userRow.profile_style_json === "string" ? userRow.profile_style_json : null
    );
    const canViewAll = Boolean(viewer && (viewer.id === userId || viewer.role === "admin"));

    if (!canViewAll && privacy.isPrivate) {
      return NextResponse.json({
        privateProfile: true,
        isLeaderboardChampion: false,
        visibility: {
          showStats: false,
          showActivity: false,
          showAchievements: false,
          showGithub: false,
        },
        customization: { ...DEFAULT_PROFILE_CUSTOMIZATION },
        profile: {
          username: String(userRow.username),
          role: String(userRow.role),
          bio: "",
          githubHandle: "",
          avatarUrl: String(userRow.avatar_url ?? ""),
          customTag: String(userRow.custom_tag ?? ""),
          levelOverride: "",
          grantedAchievements: [],
          revokedAchievements: [],
          createdAt: String(userRow.created_at),
        },
        stats: {
          totalTests: 0,
          totalTimeSec: 0,
          avgWpm: 0,
          avgAcc: 0,
          bestWpm: 0,
          maxAccuracy: 0,
          distinctLanguages: 0,
          githubTests: 0,
        },
        personalBests: [],
        heatmap: {},
        weakSymbols: [],
        syntaxDnaHistory: { buckets: [], trackedSymbols: [] },
        recentTests: [],
      });
    }

    const visibility = {
      showStats: canViewAll || privacy.showStats,
      showActivity: canViewAll || privacy.showActivity,
      showAchievements: canViewAll || privacy.showAchievements,
      showGithub: canViewAll || privacy.showGithub,
    };

    const isLeaderboardChampion =
      visibility.showStats && Boolean(championUserId && championUserId === userId);

    const results = await db.all<Record<string, unknown>>(
      "SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 300",
      [userId]
    );

    const validResults = results.filter((r) => !r.is_flagged);
    const totalTests = validResults.length;
    const totalTimeSec = validResults.reduce((acc, r) => acc + Number(r.duration_sec || 0), 0);
    const avgWpm =
      totalTests > 0 ? round1(validResults.reduce((a, r) => a + Number(r.wpm), 0) / totalTests) : 0;
    const avgAcc =
      totalTests > 0
        ? round1(validResults.reduce((a, r) => a + Number(r.accuracy), 0) / totalTests)
        : 0;
    const bestWpm = totalTests > 0 ? Math.max(...validResults.map((r) => Number(r.wpm))) : 0;
    const maxAccuracy =
      totalTests > 0 ? Math.max(...validResults.map((r) => Number(r.accuracy))) : 0;
    const githubTests = validResults.filter((r) => String(r.source) === "github").length;

    const pbMap = new Map<
      string,
      { language: string; wpm: number; accuracy: number; mode: string; createdAt: string }
    >();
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
    if (visibility.showActivity) {
      for (const r of results) {
        const day = String(r.created_at).slice(0, 10);
        heatmap[day] = (heatmap[day] ?? 0) + 1;
      }
    }

    let mergedDna: SyntaxDnaEntry[] = [];
    if (visibility.showStats) {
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
    }

    const effectiveStreak = userRow.streak_last_day
      ? resolveEffectiveStreak(
          Number(userRow.streak_current ?? 0),
          Number(userRow.streak_longest ?? 0),
          String(userRow.streak_last_day ?? "")
        )
      : computeStreaksFromDates(validResults.map((r) => String(r.created_at)));

    const syntaxDnaHistory = visibility.showStats
      ? buildSyntaxDnaHistory(validResults)
      : { buckets: [], trackedSymbols: [] };

    return NextResponse.json({
      privateProfile: false,
      isLeaderboardChampion,
      visibility,
      customization,
      ...(visibility.showStats
        ? {
            streak: {
              ...effectiveStreak,
              ...(canViewAll ? { remindersEnabled: Boolean(userRow.streak_reminders) } : {}),
            },
          }
        : {}),
      ...(canViewAll ? { privacy } : {}),
      profile: {
        username: String(userRow.username),
        role: String(userRow.role),
        bio: String(userRow.bio ?? ""),
        githubHandle: visibility.showGithub ? String(userRow.github_handle ?? "") : "",
        avatarUrl: String(userRow.avatar_url ?? ""),
        customTag: String(userRow.custom_tag ?? ""),
        levelOverride: visibility.showStats ? String(userRow.level_override ?? "") : "",
        grantedAchievements: visibility.showAchievements
          ? parseIdList(userRow.granted_achievements_json)
          : [],
        revokedAchievements: visibility.showAchievements
          ? parseIdList(userRow.revoked_achievements_json)
          : [],
        createdAt: String(userRow.created_at),
      },
      stats: visibility.showStats
        ? {
            totalTests,
            totalTimeSec: Math.round(totalTimeSec),
            avgWpm,
            avgAcc,
            bestWpm,
            maxAccuracy,
            distinctLanguages: pbMap.size,
            githubTests,
          }
        : {
            totalTests: 0,
            totalTimeSec: 0,
            avgWpm: 0,
            avgAcc: 0,
            bestWpm: 0,
            maxAccuracy: 0,
            distinctLanguages: 0,
            githubTests: 0,
          },
      personalBests: visibility.showStats
        ? Array.from(pbMap.values()).sort((a, b) => b.wpm - a.wpm)
        : [],
      heatmap,
      weakSymbols: visibility.showStats ? getWeakSymbols(mergedDna, 10) : [],
      syntaxDnaHistory,
      recentTests: visibility.showActivity
        ? results.slice(0, 20).map((r) => ({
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
          }))
        : [],
    });
  } catch (err) {
    console.error("[api/profile/[username]] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
