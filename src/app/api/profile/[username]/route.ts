import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, parsePrivacy, parseProfileStyle } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { parseIdList } from "@/lib/gamification";
import { round1 } from "@/lib/scoring";
import { computeStreaksFromDates, resolveEffectiveStreak } from "@/lib/streaks";
import { DEFAULT_PROFILE_CUSTOMIZATION } from "@/lib/types";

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
      `SELECT u.id, u.username, u.role, u.bio, u.github_handle, u.avatar_url, u.custom_tag,
              u.level_override, u.granted_achievements_json, u.revoked_achievements_json,
              u.privacy_json, u.profile_style_json, u.streak_current, u.streak_longest,
              u.streak_last_day, u.streak_reminders, u.discord_id, u.discord_username,
              u.discord_roles_synced_at, u.created_at,
              COALESCE(b.data_url, '') AS banner_url
       FROM users u
       LEFT JOIN user_banners b ON b.user_id = u.id
       WHERE u.username = ? AND u.is_banned = 0
       LIMIT 1`,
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
          bannerUrl: "",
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

    const validResults = results.filter(
      (r) => !r.is_flagged && r.mode !== "custom" && r.mode !== "zen"
    );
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

    const effectiveStreak = userRow.streak_last_day
      ? resolveEffectiveStreak(
          Number(userRow.streak_current ?? 0),
          Number(userRow.streak_longest ?? 0),
          String(userRow.streak_last_day ?? "")
        )
      : computeStreaksFromDates(validResults.map((r) => String(r.created_at)));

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
        discordUsername: visibility.showGithub ? String(userRow.discord_username ?? "") : "",
        ...(canViewAll
          ? {
              discordLinked: Boolean(userRow.discord_id),
              discordRolesSyncedAt: String(userRow.discord_roles_synced_at ?? ""),
            }
          : {}),
        avatarUrl: String(userRow.avatar_url ?? ""),
        bannerUrl: String(userRow.banner_url ?? ""),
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
