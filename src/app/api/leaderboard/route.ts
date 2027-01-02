import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, parsePrivacy } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { coreCodeLanguagesSql, isValidLanguage } from "@/lib/languages";
import {
  MIN_LEADERBOARD_TIME_SEC,
  normalizeLeaderboardOverride,
  rankedResultsSql,
  resolveLeaderboardEligibility,
} from "@/lib/scoring";
import { resolveEffectiveStreak } from "@/lib/streaks";

const PAGE_SIZE = 20;
const LB_CACHE_TTL_MS = 60_000;
const LB_CACHE_MAX = 40;

const globalForLb = globalThis as typeof globalThis & {
  __typercodesLeaderboardCache?: Map<
    string,
    { ranked: Array<Record<string, unknown> & { username: string }>; expiresAt: number }
  >;
};

function getLbCache() {
  if (!globalForLb.__typercodesLeaderboardCache) {
    globalForLb.__typercodesLeaderboardCache = new Map();
  }
  return globalForLb.__typercodesLeaderboardCache;
}

async function loadOverallBestWpmMap(
  db: Awaited<ReturnType<typeof getDb>>,
  userIds: string[]
): Promise<Map<string, number>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, number>();
  const CHUNK_SIZE = 80; // Safely below SQLite/D1 100-bound-parameter limit
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk.map(() => "?").join(", ");
    const rows = await db.all<{ user_id: string; best_wpm: number }>(
      `SELECT user_id, MAX(wpm) AS best_wpm
       FROM test_results
       WHERE ${rankedResultsSql()}
         AND user_id IN (${placeholders})
       GROUP BY user_id`,
      chunk
    );
    for (const row of rows) {
      map.set(String(row.user_id), Number(row.best_wpm ?? 0));
    }
  }
  return map;
}

export async function GET(req: Request) {
  try {
  const url = new URL(req.url);
  const rawBoard = url.searchParams.get("board");
  const legacyPeriod = url.searchParams.get("period");
  const board: "all-time" | "weekly-xp" | "daily" =
    rawBoard === "weekly-xp" || legacyPeriod === "weekly"
      ? "weekly-xp"
      : rawBoard === "daily" || legacyPeriod === "daily"
      ? "daily"
      : "all-time";

  const langParam = url.searchParams.get("lang") || (board === "weekly-xp" ? "all" : "code");
  const subModeParam = url.searchParams.get("subMode") || "all";
  const scope: "everyone" | "friends" =
    url.searchParams.get("scope") === "friends" ? "friends" : "everyone";
  const page = Math.max(1, Math.floor(Number(url.searchParams.get("page")) || 1));

  // Next 15-minute refresh boundary for the Monkeytype-style countdown timer
  const intervalMs = 15 * 60 * 1000;
  const nextUpdateAt = new Date(Math.ceil(Date.now() / intervalMs) * intervalMs).toISOString();

  const [db, currentUser, championUserId] = await Promise.all([
    getDb(),
    getCurrentUser().catch(() => null),
    getLeaderboardChampionUserId().catch(() => null),
  ]);

  let eligibility: {
    requiredTimeSec: number;
    totalTimeSec: number;
    eligible: boolean;
    excludedByAdmin: boolean;
  } | null = null;
  if (currentUser) {
    const [timeRow, userOverrideRow] = await Promise.all([
      db.first<{ total_sec: number }>(
        `SELECT COALESCE(SUM(duration_sec), 0) AS total_sec
         FROM test_results
         WHERE user_id = ? AND ${rankedResultsSql()}`,
        [currentUser.id]
      ),
      db.first<{ lb_override: string }>(
        `SELECT COALESCE(leaderboard_override, 'auto') AS lb_override
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [currentUser.id]
      ),
    ]);
    const totalTimeSec = Math.round(Number(timeRow?.total_sec ?? 0));
    const lbOverride = normalizeLeaderboardOverride(userOverrideRow?.lb_override);
    eligibility = {
      requiredTimeSec: MIN_LEADERBOARD_TIME_SEC,
      totalTimeSec,
      eligible: resolveLeaderboardEligibility(totalTimeSec, lbOverride),
      excludedByAdmin: lbOverride === "exclude",
    };
  }

  let friendUserIds: string[] | null = null;
  if (scope === "friends") {
    if (!currentUser) {
      return NextResponse.json(
        {
          board,
          scope,
          page: 1,
          pageSize: PAGE_SIZE,
          totalCount: 0,
          totalPages: 1,
          nextUpdateAt,
          entries: [],
          myEntry: null,
          eligibility: null,
          requiresAuth: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    const friendRows = await db.all<{ other_id: string }>(
      `SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END AS other_id
       FROM user_friends
       WHERE status = 'accepted' AND (user_id = ? OR friend_id = ?)`,
      [currentUser.id, currentUser.id, currentUser.id]
    );
    friendUserIds = Array.from(
      new Set([currentUser.id, ...friendRows.map((r) => String(r.other_id))])
    );
  }

  const eligibleUsersSubquery = `r.user_id IN (
    SELECT er.user_id
    FROM test_results er
    WHERE ${rankedResultsSql("er")} AND er.user_id IS NOT NULL
    GROUP BY er.user_id
    HAVING SUM(er.duration_sec) >= ${MIN_LEADERBOARD_TIME_SEC}
  )`;

  const lbCache = getLbCache();
  const lbKey = `${board}:${langParam}:${board === "weekly-xp" ? "all" : subModeParam}`;
  const nowMs = Date.now();
  const cachedLb = scope === "everyone" ? lbCache.get(lbKey) : undefined;

  if (cachedLb && cachedLb.expiresAt > nowMs) {
    const totalCount = cachedLb.ranked.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    const entries = cachedLb.ranked.slice(start, start + PAGE_SIZE);
    const myEntry = currentUser
      ? cachedLb.ranked.find((e) => e.username === currentUser.username) ?? null
      : null;

    return NextResponse.json(
      {
        board,
        scope,
        page: safePage,
        pageSize: PAGE_SIZE,
        totalCount,
        totalPages,
        nextUpdateAt,
        entries,
        myEntry,
        eligibility,
      },
      {
        headers: {
          "Cache-Control": currentUser
            ? "private, max-age=10"
            : "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  }

  if (board === "weekly-xp") {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const where: string[] = [
      rankedResultsSql("r"),
      "r.user_id IS NOT NULL",
      "u.is_banned = 0",
      "(COALESCE(u.is_shadowbanned, 0) = 0 OR r.user_id = ?)",
      "COALESCE(u.leaderboard_override, 'auto') != 'exclude'",
      `(COALESCE(u.leaderboard_override, 'auto') = 'include' OR (u.privacy_json NOT LIKE '%"showOnLeaderboard":false%' AND ${eligibleUsersSubquery}))`,
      "r.created_at >= ?",
    ];
    const params: Array<string | number> = [currentUser?.id ?? "", cutoff];

    if (friendUserIds) {
      const placeholders = friendUserIds.map(() => "?").join(", ");
      where.push(`r.user_id IN (${placeholders})`);
      params.push(...friendUserIds);
    }

    if (langParam === "code") {
      where.push(coreCodeLanguagesSql("r"));
    } else if (langParam !== "all" && isValidLanguage(langParam)) {
      where.push("r.language = ?");
      params.push(langParam);
    }

    const rows = await db.all<Record<string, unknown>>(
      `SELECT u.id AS user_id,
              u.username,
              u.role,
              u.is_og,
              COALESCE(u.is_partner, 0) AS is_partner,
              u.privacy_json,
              u.github_handle,
              u.avatar_url,
              u.custom_tag,
              u.level_override,
              u.streak_current,
              u.streak_last_day,
              SUM(r.chars_correct) AS xp,
              COUNT(*) AS tests,
              AVG(r.wpm) AS avg_wpm,
              AVG(r.accuracy) AS avg_acc,
              MAX(r.created_at) AS last_active
       FROM test_results r
       JOIN users u ON u.id = r.user_id
       WHERE ${where.join(" AND ")}
       GROUP BY u.id, u.username, u.role, u.is_og, u.is_partner, u.privacy_json, u.github_handle, u.avatar_url, u.custom_tag, u.level_override, u.streak_current, u.streak_last_day
       ORDER BY xp DESC, avg_wpm DESC
       LIMIT 500`,
      params
    );

    const overallBestMap = await loadOverallBestWpmMap(
      db,
      rows.map((r) => String(r.user_id))
    );

    const ranked = rows.map((r, idx) => {
      const uid = String(r.user_id);
      const bestWpm = Number(overallBestMap.get(uid) ?? r.avg_wpm ?? 0);
      return {
        rank: idx + 1,
        id: uid,
        username: String(r.username),
        role: r.role === "admin" ? "admin" : "user",
        isOg:
          Boolean(r.is_og) &&
          parsePrivacy(typeof r.privacy_json === "string" ? r.privacy_json : null).showOgTag,
        isPartner: Boolean(r.is_partner),
        githubHandle: String(r.github_handle ?? ""),
        avatarUrl: String(r.avatar_url ?? ""),
        customTag: String(r.custom_tag ?? ""),
        levelOverride: String(r.level_override ?? ""),
        bestWpm,
        isChampion: Boolean(championUserId && championUserId === uid),
        streakCurrent: resolveEffectiveStreak(
          Number(r.streak_current ?? 0),
          Number(r.streak_current ?? 0),
          String(r.streak_last_day ?? "")
        ).current,
        xp: Math.round(Number(r.xp ?? 0)),
        tests: Number(r.tests ?? 0),
        wpm: Number(r.avg_wpm ?? 0),
        rawWpm: Number(r.avg_wpm ?? 0),
        accuracy: Number(r.avg_acc ?? 0),
        consistency: 0,
        language: langParam === "all" ? "all" : langParam,
        mode: "weekly-xp",
        subMode: "7d",
        createdAt: String(r.last_active),
      };
    });

    if (scope === "everyone") {
      if (lbCache.size >= LB_CACHE_MAX) {
        const firstKey = lbCache.keys().next().value;
        if (firstKey) lbCache.delete(firstKey);
      }
      lbCache.set(lbKey, { ranked, expiresAt: nowMs + LB_CACHE_TTL_MS });
    }

    const totalCount = ranked.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    const entries = ranked.slice(start, start + PAGE_SIZE);
    const myEntry = currentUser
      ? ranked.find((e) => e.username === currentUser.username) ?? null
      : null;

    return NextResponse.json(
      {
        board,
        scope,
        page: safePage,
        pageSize: PAGE_SIZE,
        totalCount,
        totalPages,
        nextUpdateAt,
        entries,
        myEntry,
        eligibility,
      },
      {
        headers: {
          "Cache-Control": currentUser
            ? "private, max-age=10"
            : "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  }

  // all-time & daily: deduplicate to each developer's best run (requires 10m typed minimum)
  const where: string[] = [
    rankedResultsSql("r"),
    "r.user_id IS NOT NULL",
    "u.is_banned = 0",
    "(COALESCE(u.is_shadowbanned, 0) = 0 OR r.user_id = ?)",
    "COALESCE(u.leaderboard_override, 'auto') != 'exclude'",
    `(COALESCE(u.leaderboard_override, 'auto') = 'include' OR (u.privacy_json NOT LIKE '%"showOnLeaderboard\":false%' AND ${eligibleUsersSubquery}))`,
  ];
  const params: Array<string | number> = [currentUser?.id ?? ""];

  if (friendUserIds) {
    const placeholders = friendUserIds.map(() => "?").join(", ");
    where.push(`r.user_id IN (${placeholders})`);
    params.push(...friendUserIds);
  }

  if (langParam === "code") {
    where.push(coreCodeLanguagesSql("r"));
  } else if (langParam !== "all" && isValidLanguage(langParam)) {
    where.push("r.language = ?");
    params.push(langParam);
  }
  if (["15", "30", "60", "120"].includes(subModeParam)) {
    where.push("r.mode = 'time'");
    where.push("r.sub_mode = ?");
    params.push(subModeParam);
  }
  if (board === "daily") {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    where.push("r.created_at >= ?");
    params.push(cutoff);
  }

  const rows = await db.all<Record<string, unknown>>(
    `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm,
            r.accuracy, r.consistency, r.duration_sec, r.created_at,
            CASE WHEN rp.result_id IS NOT NULL THEN 1 ELSE 0 END AS has_replay,
            u.username, u.role, u.is_og, COALESCE(u.is_partner, 0) AS is_partner, u.privacy_json, u.github_handle, u.avatar_url, u.custom_tag, u.level_override,
            u.streak_current, u.streak_last_day
     FROM test_results r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN result_replays rp ON rp.result_id = r.id
     WHERE ${where.join(" AND ")}
     ORDER BY r.wpm DESC, r.accuracy DESC, r.created_at ASC
     LIMIT 1000`,
    params
  );

  // Keep best run per user while preserving descending order
  const seenUsers = new Set<string>();
  const bestRows: Array<Record<string, unknown>> = [];
  for (const r of rows) {
    const uid = String(r.user_id);
    if (seenUsers.has(uid)) continue;
    seenUsers.add(uid);
    bestRows.push(r);
  }

  const overallBestMap = await loadOverallBestWpmMap(
    db,
    bestRows.map((r) => String(r.user_id))
  );

  const ranked = bestRows.map((r, idx) => {
    const uid = String(r.user_id);
    const bestWpm = Math.max(Number(overallBestMap.get(uid) ?? 0), Number(r.wpm ?? 0));
    return {
      rank: idx + 1,
      id: String(r.id),
      username: String(r.username),
      role: r.role === "admin" ? "admin" : "user",
      isOg:
        Boolean(r.is_og) &&
        parsePrivacy(typeof r.privacy_json === "string" ? r.privacy_json : null).showOgTag,
      isPartner: Boolean(r.is_partner),
      githubHandle: String(r.github_handle ?? ""),
      avatarUrl: String(r.avatar_url ?? ""),
      customTag: String(r.custom_tag ?? ""),
      levelOverride: String(r.level_override ?? ""),
      bestWpm,
      isChampion: Boolean(championUserId && championUserId === uid),
      streakCurrent: resolveEffectiveStreak(
        Number(r.streak_current ?? 0),
        Number(r.streak_current ?? 0),
        String(r.streak_last_day ?? "")
      ).current,
      language: String(r.language),
      mode: String(r.mode),
      subMode: String(r.sub_mode),
      source: String(r.source),
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      accuracy: Number(r.accuracy),
      consistency: Number(r.consistency),
      durationSec: Number(r.duration_sec),
      hasReplay: Boolean(r.has_replay),
      createdAt: String(r.created_at),
    };
  });

  if (scope === "everyone") {
    if (lbCache.size >= LB_CACHE_MAX) {
      const firstKey = lbCache.keys().next().value;
      if (firstKey) lbCache.delete(firstKey);
    }
    lbCache.set(lbKey, { ranked, expiresAt: nowMs + LB_CACHE_TTL_MS });
  }

  const totalCount = ranked.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const entries = ranked.slice(start, start + PAGE_SIZE);
  const myEntry = currentUser
    ? ranked.find((e) => e.username === currentUser.username) ?? null
    : null;

  return NextResponse.json(
    {
      board,
      scope,
      page: safePage,
      pageSize: PAGE_SIZE,
      totalCount,
      totalPages,
      nextUpdateAt,
      entries,
      myEntry,
      eligibility,
    },
    {
      headers: {
        "Cache-Control": currentUser
          ? "private, max-age=10"
          : "public, s-maxage=30, stale-while-revalidate=60",
      },
    }
  );
  } catch (err) {
    console.error("[api/leaderboard] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
