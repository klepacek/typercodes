import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, parsePrivacy, parseProfileStyle, parseTroll } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { parseIdList } from "@/lib/gamification";
import { coreCodeLanguagesSql } from "@/lib/languages";
import {
  MIN_LEADERBOARD_TIME_SEC,
  isStandardLeaderboardRun,
  normalizeLeaderboardOverride,
  rankedResultsSql,
  resolveLeaderboardEligibility,
  round1,
} from "@/lib/scoring";
import { computeStreaksFromDates, resolveEffectiveStreak } from "@/lib/streaks";
import { dayStringForOffset, parseTzOffsetMinutes, toSqliteOffsetModifier } from "@/lib/timezone";
import { DEFAULT_PROFILE_CUSTOMIZATION } from "@/lib/types";

export async function GET(
  req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const tzOffset = parseTzOffsetMinutes(new URL(req.url).searchParams.get("tzOffset"));
    const sqlMod = toSqliteOffsetModifier(tzOffset);
    const [db, viewer, championUserId] = await Promise.all([
      getDb(),
      getCurrentUser().catch(() => null),
      getLeaderboardChampionUserId().catch(() => null),
    ]);
    const userRow = await db.first<Record<string, unknown>>(
      `SELECT u.id, u.username, u.email, u.role, u.is_og, u.is_partner, u.is_banned, COALESCE(u.is_shadowbanned, 0) AS is_shadowbanned,
              COALESCE(u.leaderboard_override, 'auto') AS leaderboard_override,
              u.ban_reason, u.bio,
              u.github_handle, u.avatar_url, u.custom_tag, u.troll_json, u.totp_enabled,
              u.level_override, u.granted_achievements_json, u.revoked_achievements_json,
              u.privacy_json, u.profile_style_json, u.streak_current, u.streak_longest,
              u.streak_last_day, u.streak_reminders, u.discord_id, u.discord_username,
              u.discord_roles_synced_at, u.created_at, u.last_active_at, COALESCE(u.xp, 0) AS xp,
              COALESCE(b.data_url, '') AS banner_url
       FROM users u
       LEFT JOIN user_banners b ON b.user_id = u.id
       WHERE u.username = ?
       LIMIT 1`,
      [username]
    );
    if (!userRow || (Boolean(userRow.is_banned) && viewer?.role !== "admin")) {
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
          showOgTag: Boolean(userRow.is_og) && privacy.showOgTag,
        },
        customization: { ...DEFAULT_PROFILE_CUSTOMIZATION },
        profile: {
          username: String(userRow.username),
          role: String(userRow.role),
          isOg: Boolean(userRow.is_og) && privacy.showOgTag,
          bio: "",
          githubHandle: "",
          avatarUrl: String(userRow.avatar_url ?? ""),
          bannerUrl: "",
          customTag: String(userRow.custom_tag ?? ""),
          levelOverride: "",
          grantedAchievements: [],
          revokedAchievements: [],
          xp: 0,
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
          perfectRuns: 0,
          maxConsistency: 0,
          dailyTests: 0,
        },
        personalBests: [],
        heatmap: {},
        heatmapTotal: 0,
        recentTests: [],
      });
    }

    const visibility = {
      showStats: canViewAll || privacy.showStats,
      showActivity: canViewAll || privacy.showActivity,
      showAchievements: canViewAll || privacy.showAchievements,
      showGithub: canViewAll || privacy.showGithub,
      showOgTag: Boolean(privacy.showOgTag),
    };

    const isLeaderboardChampion =
      visibility.showStats && Boolean(championUserId && championUserId === userId);

    const [results, timeRow] = await Promise.all([
      db.all<Record<string, unknown>>(
        `SELECT id, language, mode, sub_mode, source, wpm, raw_wpm, accuracy,
                consistency, duration_sec, is_flagged, flag_reason, created_at
         FROM test_results
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 300`,
        [userId]
      ),
      db.first<{ total_sec: number }>(
        `SELECT COALESCE(SUM(duration_sec), 0) AS total_sec
         FROM test_results
         WHERE user_id = ? AND is_flagged = 0`,
        [userId]
      ),
    ]);

    const validResults = results.filter(
      (r) =>
        !r.is_flagged &&
        isStandardLeaderboardRun(String(r.mode), String(r.sub_mode), String(r.source))
    );
    const totalTests = validResults.length;
    const testsStarted = results.length;
    const totalTimeSec = Number(timeRow?.total_sec ?? 0);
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
    const perfectRuns = validResults.filter(
      (r) => Number(r.accuracy) >= 100 && Number(r.duration_sec) >= 10
    ).length;
    const maxConsistency = validResults
      .filter((r) => Number(r.duration_sec) >= 15)
      .reduce((mx, r) => Math.max(mx, Number(r.consistency || 0)), 0);
    const dailyTests = validResults.filter((r) => String(r.mode) === "daily").length;

    let overallBestId = "";
    let overallBestWpm = -1;
    for (const r of validResults) {
      const id = String(r.id);
      const wpm = Number(r.wpm);
      if (wpm > overallBestWpm) {
        overallBestWpm = wpm;
        overallBestId = id;
      }
    }

    const pbMap = new Map<
      string,
      { language: string; wpm: number; accuracy: number; mode: string; createdAt: string }
    >();
    type ModePbSlot = {
      wpm: number;
      rawWpm: number;
      accuracy: number;
      consistency: number;
      language: string;
      createdAt: string;
    };
    const timePbs: Record<string, ModePbSlot | null> = {
      "15": null,
      "30": null,
      "60": null,
      "120": null,
    };
    const linesPbs: Record<string, ModePbSlot | null> = {
      "6": null,
      "12": null,
      "24": null,
      "40": null,
    };
    for (const r of validResults) {
      const lang = String(r.language);
      const wpm = Number(r.wpm);
      const mode = String(r.mode);
      const subMode = String(r.sub_mode);
      const current = pbMap.get(lang);
      if (!current || wpm > current.wpm) {
        pbMap.set(lang, {
          language: lang,
          wpm,
          accuracy: Number(r.accuracy),
          mode,
          createdAt: String(r.created_at),
        });
      }
      const slotData: ModePbSlot = {
        wpm,
        rawWpm: Number(r.raw_wpm),
        accuracy: Number(r.accuracy),
        consistency: Number(r.consistency),
        language: lang,
        createdAt: String(r.created_at),
      };
      if (mode === "time" && subMode in timePbs) {
        const cur = timePbs[subMode];
        if (!cur || wpm > cur.wpm) timePbs[subMode] = slotData;
      } else if (mode === "lines" && subMode in linesPbs) {
        const cur = linesPbs[subMode];
        if (!cur || wpm > cur.wpm) linesPbs[subMode] = slotData;
      }
    }

    const lbOverride = normalizeLeaderboardOverride(userRow.leaderboard_override);
    const eligibleForLb = resolveLeaderboardEligibility(totalTimeSec, lbOverride);
    const computeTimeRank = async (subMode: string): Promise<number | null> => {
      if (
        !eligibleForLb ||
        lbOverride === "exclude" ||
        (lbOverride !== "include" && (privacy.isPrivate || privacy.showOnLeaderboard === false))
      ) {
        return null;
      }
      const myBest = timePbs[subMode]?.wpm;
      if (!myBest) return null;
      const row = await db.first<{ ahead: number }>(
        `SELECT COUNT(*) AS ahead
         FROM (
           SELECT r.user_id, MAX(r.wpm) AS best_wpm
           FROM test_results r
           JOIN users u ON u.id = r.user_id
           WHERE ${rankedResultsSql("r")}
             AND ${coreCodeLanguagesSql("r")}
             AND r.mode = 'time'
             AND r.sub_mode = ?
             AND r.user_id IS NOT NULL
             AND u.is_banned = 0
             AND COALESCE(u.is_shadowbanned, 0) = 0
             AND COALESCE(u.leaderboard_override, 'auto') != 'exclude'
             AND (
               COALESCE(u.leaderboard_override, 'auto') = 'include'
               OR (
                 u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
                 AND r.user_id IN (
                   SELECT er.user_id
                   FROM test_results er
                   WHERE ${rankedResultsSql("er")} AND er.user_id IS NOT NULL
                   GROUP BY er.user_id
                   HAVING SUM(er.duration_sec) >= ${MIN_LEADERBOARD_TIME_SEC}
                 )
               )
             )
           GROUP BY r.user_id
         )
         WHERE best_wpm > ?`,
        [subMode, myBest]
      );
      return Number(row?.ahead ?? 0) + 1;
    };

    const [rank15, rank30, rank60] = visibility.showStats
      ? await Promise.all([
          computeTimeRank("15"),
          computeTimeRank("30"),
          computeTimeRank("60"),
        ])
      : [null, null, null];

    let friendship: "self" | "friends" | "outgoing" | "incoming" | "none" =
      viewer?.id === userId ? "self" : "none";
    if (viewer && viewer.id !== userId) {
      const [u1, u2] = viewer.id < userId ? [viewer.id, userId] : [userId, viewer.id];
      const fRow = await db.first<{ status: string; requester_id: string }>(
        "SELECT status, requester_id FROM user_friends WHERE user_id = ? AND friend_id = ? LIMIT 1",
        [u1, u2]
      );
      if (fRow) {
        if (fRow.status === "accepted") friendship = "friends";
        else if (fRow.requester_id === viewer.id) friendship = "outgoing";
        else friendship = "incoming";
      }
    }

    const heatmap: Record<string, number> = {};
    let heatmapTotal = 0;
    if (visibility.showActivity) {
      const now = new Date();
      const queryStartUtc = new Date(now.getTime() - 373 * 86_400_000);
      const queryStartIso = queryStartUtc.toISOString();
      const yearAgoDay = dayStringForOffset(new Date(now.getTime() - 364 * 86_400_000), tzOffset);

      const dayRows = await db.all<{ day: string; c: number }>(
        `SELECT SUBSTR(datetime(created_at, ?), 1, 10) AS day, COUNT(*) AS c
         FROM test_results
         WHERE user_id = ? AND created_at >= ?
         GROUP BY day`,
        [sqlMod, userId, queryStartIso]
      );
      for (const row of dayRows) {
        const day = String(row.day ?? "");
        const count = Number(row.c ?? 0);
        if (!day || count <= 0) continue;
        heatmap[day] = count;
        if (day >= yearAgoDay) {
          heatmapTotal += count;
        }
      }
    }

    const effectiveStreak = userRow.streak_last_day
      ? resolveEffectiveStreak(
          Number(userRow.streak_current ?? 0),
          Number(userRow.streak_longest ?? 0),
          String(userRow.streak_last_day ?? ""),
          new Date(),
          tzOffset
        )
      : computeStreaksFromDates(
          validResults.map((r) => String(r.created_at)),
          new Date(),
          tzOffset
        );

    const isAdminViewer = Boolean(viewer && viewer.role === "admin");
    let adminMeta: {
      userId: string;
      email: string;
      isBanned: boolean;
      isShadowbanned: boolean;
      leaderboardOverride: "auto" | "include" | "exclude";
      isPartner: boolean;
      banReason: string;
      isPrivate: boolean;
      activeSessions: number;
      hasTroll: boolean;
      messageCount: number;
      totpEnabled: boolean;
      lastActiveAt: string | null;
    } | undefined;
    if (isAdminViewer) {
      const nowIso = new Date().toISOString();
      const [sessRow, msgRow] = await Promise.all([
        db.first<{ c: number }>(
          "SELECT COUNT(*) as c FROM sessions WHERE user_id = ? AND expires_at > ?",
          [userId, nowIso]
        ),
        db.first<{ c: number }>(
          "SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ?",
          [userId]
        ),
      ]);
      adminMeta = {
        userId,
        email: String(userRow.email ?? ""),
        isBanned: Boolean(userRow.is_banned),
        isShadowbanned: Boolean(userRow.is_shadowbanned),
        leaderboardOverride: lbOverride,
        isPartner: Boolean(userRow.is_partner),
        banReason: String(userRow.ban_reason ?? ""),
        isPrivate: privacy.isPrivate,
        activeSessions: Number(sessRow?.c ?? 0),
        hasTroll: Boolean(
          parseTroll(typeof userRow.troll_json === "string" ? userRow.troll_json : null)
        ),
        messageCount: Number(msgRow?.c ?? 0),
        totpEnabled: Boolean(userRow.totp_enabled),
        lastActiveAt: userRow.last_active_at ? String(userRow.last_active_at) : null,
      };
    }

    return NextResponse.json({
      privateProfile: false,
      isLeaderboardChampion,
      visibility,
      customization,
      ...(adminMeta ? { adminMeta } : {}),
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
        isOg: canViewAll ? Boolean(userRow.is_og) : Boolean(userRow.is_og) && privacy.showOgTag,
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
        xp: visibility.showStats ? Math.max(0, Number(userRow.xp ?? 0)) : 0,
        createdAt: String(userRow.created_at),
      },
      stats: visibility.showStats
        ? {
            testsStarted,
            testsCompleted: totalTests,
            totalTests,
            totalTimeSec: Math.round(totalTimeSec),
            avgWpm,
            avgAcc,
            bestWpm,
            maxAccuracy,
            distinctLanguages: pbMap.size,
            githubTests,
            perfectRuns,
            maxConsistency,
            dailyTests,
          }
        : {
            testsStarted: 0,
            testsCompleted: 0,
            totalTests: 0,
            totalTimeSec: 0,
            avgWpm: 0,
            avgAcc: 0,
            bestWpm: 0,
            maxAccuracy: 0,
            distinctLanguages: 0,
            githubTests: 0,
            perfectRuns: 0,
            maxConsistency: 0,
            dailyTests: 0,
          },
      modePbs: visibility.showStats
        ? { time: timePbs, lines: linesPbs }
        : {
            time: { "15": null, "30": null, "60": null, "120": null },
            lines: { "6": null, "12": null, "24": null, "40": null },
          },
      leaderboardRanks: visibility.showStats
        ? {
            eligible: eligibleForLb,
            excludedByAdmin: lbOverride === "exclude",
            includedByAdmin: lbOverride === "include",
            totalTimeSec: Math.round(totalTimeSec),
            time15: rank15,
            time30: rank30,
            time60: rank60,
          }
        : null,
      friendship,
      personalBests: visibility.showStats
        ? Array.from(pbMap.values()).sort((a, b) => b.wpm - a.wpm)
        : [],
      heatmap,
      heatmapTotal,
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
            isPb: !Boolean(r.is_flagged) && Boolean(overallBestId) && String(r.id) === overallBestId,
            isOverallPb: !Boolean(r.is_flagged) && Boolean(overallBestId) && String(r.id) === overallBestId,
            ...(isAdminViewer ? { flagReason: r.flag_reason ? String(r.flag_reason) : null } : {}),
            createdAt: String(r.created_at),
          }))
        : [],
    },
    {
      headers: {
        "Cache-Control": viewer
          ? "private, max-age=10"
          : "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    console.error("[api/profile/[username]] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
