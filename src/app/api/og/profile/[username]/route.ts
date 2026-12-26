import { getDb, getLeaderboardChampionUserId, parsePrivacy, parseProfileStyle } from "@/lib/db";
import { resolveTypingTier } from "@/lib/gamification";
import { computeStreaksFromDates, resolveEffectiveStreak } from "@/lib/streaks";
import { renderProfileOgPng } from "@/lib/ogPng";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const decoded = decodeURIComponent(username);
    const [db, championId] = await Promise.all([
      getDb(),
      getLeaderboardChampionUserId().catch(() => null),
    ]);

    const userRow = await db.first<Record<string, unknown>>(
      `SELECT id, username, bio, privacy_json, profile_style_json, level_override,
              streak_current, streak_longest, streak_last_day
       FROM users WHERE username = ? AND is_banned = 0 LIMIT 1`,
      [decoded]
    );

    if (!userRow) {
      const fallback = await renderProfileOgPng({
        username: decoded,
        rankLabel: "Developer",
        isChampion: false,
        bestWpm: 0,
        avgAcc: 0,
        tests: 0,
        streak: 0,
      });
      return new Response(new Uint8Array(fallback), {
        status: 404,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, s-maxage=60",
        },
      });
    }

    const userId = String(userRow.id);
    const privacy = parsePrivacy(
      typeof userRow.privacy_json === "string" ? userRow.privacy_json : null
    );
    const style = parseProfileStyle(
      typeof userRow.profile_style_json === "string" ? userRow.profile_style_json : null
    );

    if (privacy.isPrivate) {
      const png = await renderProfileOgPng({
        username: String(userRow.username),
        rankLabel: "Private",
        isChampion: false,
        bestWpm: 0,
        avgAcc: 0,
        tests: 0,
        streak: 0,
        accentHex: style.accentColor,
        subtitle: "private profile on typer.codes",
      });
      return new Response(new Uint8Array(png), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
        },
      });
    }

    let bestWpm = 0;
    let avgAcc = 0;
    let tests = 0;
    let streak = 0;

    if (privacy.showStats) {
      const statRow = await db.first<{
        total_tests: number;
        best_wpm: number;
        avg_acc: number;
      }>(
        `SELECT COUNT(*) AS total_tests,
                COALESCE(MAX(wpm), 0) AS best_wpm,
                COALESCE(AVG(accuracy), 0) AS avg_acc
         FROM test_results
         WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')`,
        [userId]
      );
      tests = Number(statRow?.total_tests ?? 0);
      bestWpm = Number(statRow?.best_wpm ?? 0);
      avgAcc = Number(statRow?.avg_acc ?? 0);

      if (userRow.streak_last_day) {
        streak = resolveEffectiveStreak(
          Number(userRow.streak_current ?? 0),
          Number(userRow.streak_longest ?? 0),
          String(userRow.streak_last_day ?? "")
        ).current;
      } else if (tests > 0) {
        const dates = await db.all<{ created_at: string }>(
          "SELECT created_at FROM test_results WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen') ORDER BY created_at DESC LIMIT 365",
          [userId]
        );
        streak = computeStreaksFromDates(dates.map((d) => String(d.created_at))).current;
      }
    }

    const tier = resolveTypingTier(
      bestWpm,
      typeof userRow.level_override === "string" ? userRow.level_override : ""
    );

    const png = await renderProfileOgPng({
      username: String(userRow.username),
      rankLabel: privacy.showStats ? tier.label : "Developer",
      isChampion: privacy.showStats && Boolean(championId && championId === userId),
      bestWpm,
      avgAcc,
      tests,
      streak,
      accentHex: style.accentColor,
      bannerPreset: style.bannerPreset,
      subtitle:
        String(userRow.bio ?? "").trim() ||
        style.keyboard ||
        "coding typing profile on typer.codes",
    });

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error("[api/og/profile] failed:", err);
    return new Response("OG render failed", { status: 500 });
  }
}
