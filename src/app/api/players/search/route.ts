import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, parsePrivacy } from "@/lib/db";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { resolveEffectiveStreak } from "@/lib/streaks";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`player_search:${ip}`, 60, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many search requests." }, { status: 429 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 32);
  if (q.length < 1) {
    return NextResponse.json({ players: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const escaped = q.replace(/[%_\\]/g, "\\$&");
  const prefix = `${escaped}%`;
  const contains = `%${escaped}%`;

  const [db, championId] = await Promise.all([getDb(), getLeaderboardChampionUserId()]);
  const rows = await db.all<Record<string, unknown>>(
    `SELECT u.id, u.username, u.role, u.is_og, u.avatar_url, u.github_handle, u.custom_tag,
            u.level_override, u.privacy_json, u.streak_current, u.streak_last_day,
            COALESCE(MAX(CASE WHEN r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen') THEN r.wpm ELSE 0 END), 0) AS best_wpm,
            COUNT(CASE WHEN r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen') THEN 1 END) AS tests
     FROM users u
     LEFT JOIN test_results r ON r.user_id = u.id
     WHERE u.is_banned = 0
       AND u.username LIKE ? ESCAPE '\\'
     GROUP BY u.id
     ORDER BY CASE WHEN u.username LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END,
              best_wpm DESC,
              u.username ASC
     LIMIT 12`,
    [contains, prefix]
  );

  const players = rows.map((r) => {
    const privacy = parsePrivacy(
      typeof r.privacy_json === "string" ? r.privacy_json : null
    );
    const hideStats = privacy.isPrivate || !privacy.showStats;
    const streakCurrent = hideStats
      ? 0
      : resolveEffectiveStreak(
          Number(r.streak_current ?? 0),
          Number(r.streak_current ?? 0),
          String(r.streak_last_day ?? "")
        ).current;

    return {
      username: String(r.username),
      role: r.role === "admin" ? "admin" : "user",
      isOg: Boolean(r.is_og) && privacy.showOgTag,
      avatarUrl: String(r.avatar_url ?? ""),
      githubHandle: privacy.isPrivate || !privacy.showGithub ? "" : String(r.github_handle ?? ""),
      customTag: String(r.custom_tag ?? ""),
      levelOverride: hideStats ? "" : String(r.level_override ?? ""),
      bestWpm: hideStats ? 0 : Math.round(Number(r.best_wpm ?? 0)),
      tests: hideStats ? 0 : Number(r.tests ?? 0),
      streakCurrent,
      isPrivate: privacy.isPrivate,
      isChampion: !hideStats && Boolean(championId && championId === String(r.id)),
    };
  });

  return NextResponse.json({ players }, { headers: { "Cache-Control": "no-store" } });
}
