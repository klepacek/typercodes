import { NextResponse } from "next/server";
import { getDb, getSiteSettings, plainAll } from "@/lib/db";
import { getEnvVar } from "@/lib/env";
import { requireAdmin } from "@/lib/auth/session";
import { DISCORD_API } from "@/lib/discord";
import { rankedResultsSql } from "@/lib/scoring";
import { SEASON_MAP, resolveEffectiveSeason } from "@/lib/seasons";
import { previousUtcDay, utcDayString } from "@/lib/streaks";

const GOLD = 0x58c9a5;
const DAILY_PINGS_ROLE_ID = "1587529813407563868";
const ANNOUNCEMENT_PINGS_ROLE_ID = "1587444151140749428";
const EVENT_PINGS_ROLE_ID = "1587529815370633237";

async function hasValidCronBearer(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  const cronSecret = (await getEnvVar("CRON_SECRET")) || (await getEnvVar("SESSION_SECRET"));
  if (!cronSecret || cronSecret.length < 16) return false;
  if (token.length !== cronSecret.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) {
    diff |= token.charCodeAt(i) ^ cronSecret.charCodeAt(i);
  }
  return diff === 0;
}

function isoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

async function postDiscordChannelMessage(channelId: string, botToken: string, payload: unknown): Promise<boolean> {
  const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
      "User-Agent": "typercodes-discord-digest/1.0",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    console.error("[cron/discord-digest] send failed:", channelId, res.status, await res.text().catch(() => ""));
    return false;
  }
  return true;
}

export async function POST(req: Request) {
  const bearerOk = await hasValidCronBearer(req);
  if (!bearerOk) {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
  }

  const botToken = await getEnvVar("DISCORD_BOT_TOKEN");
  const dailyChannelId = await getEnvVar("DISCORD_DAILY_CHANNEL_ID");
  const flexChannelId = await getEnvVar("DISCORD_FLEX_CHANNEL_ID");
  const siteUrl = ((await getEnvVar("SITE_URL")) || "https://typer.codes").replace(/\/+$/, "");

  if (!botToken || !dailyChannelId) {
    return NextResponse.json({ ok: false, reason: "unconfigured" }, { status: 503 });
  }

  const url = new URL(req.url);
  const forceDaily = url.searchParams.get("forceDaily") === "1";
  const forceWeekly = url.searchParams.get("forceWeekly") === "1";

  const now = new Date();
  const today = utcDayString(now);
  const yesterday = previousUtcDay(today);
  const weekKey = isoWeekKey(now);
  const isMonday = now.getUTCDay() === 1;

  const db = await getDb();
  let dailyPosted = false;
  let weeklyPosted = false;

  // 1. Daily Coding Challenge drop
  const dailyState = await db.first<{ value_json: string }>(
    "SELECT value_json FROM site_settings WHERE key = 'discord_daily_posted_day' LIMIT 1"
  );
  const lastDaily = dailyState ? JSON.parse(dailyState.value_json || '""') : "";

  if (forceDaily || lastDaily !== today) {
    const yesterdayTop = await db.first<{ username: string; wpm: number; accuracy: number; language: string }>(
      `SELECT u.username, MAX(r.wpm) AS wpm, r.accuracy, r.language
       FROM test_results r
       JOIN users u ON u.id = r.user_id
       WHERE r.is_flagged = 0 AND r.daily_date = ?
         AND u.is_banned = 0
         AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
       GROUP BY u.id
       ORDER BY wpm DESC, r.accuracy DESC
       LIMIT 1`,
      [yesterday]
    );

    const lines = [
      `Today's shared Daily Coding Challenge (**${today}**) is live.`,
      "Finish one ranked run today to lock in your streak and claim a spot on the daily board.",
    ];
    if (yesterdayTop) {
      lines.push(
        "",
        `**Yesterday's winner (${yesterday})**`,
        `**${yesterdayTop.username}** — **${Number(yesterdayTop.wpm).toFixed(1)} WPM** (${Number(yesterdayTop.accuracy).toFixed(1)}% · ${yesterdayTop.language})`
      );
    }

    const ok = await postDiscordChannelMessage(dailyChannelId, botToken, {
      content: `<@&${DAILY_PINGS_ROLE_ID}>`,
      allowed_mentions: { roles: [DAILY_PINGS_ROLE_ID] },
      embeds: [
        {
          color: GOLD,
          title: `Daily Coding Challenge • ${today}`,
          description: lines.join("\n"),
          footer: { text: "Check standings anytime with /daily" },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: "Play Daily Challenge", url: `${siteUrl}/?mode=daily` },
            { type: 2, style: 5, label: "Daily Board", url: `${siteUrl}/leaderboard?board=daily` },
          ],
        },
      ],
    });

    if (ok) {
      dailyPosted = true;
      await db.run(
        `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
         VALUES ('discord_daily_posted_day', ?, ?, 'cron')
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
        [JSON.stringify(today), now.toISOString()]
      );
    }
  }

  // 2. Weekly Top Typists recap (Mondays or forced)
  if (flexChannelId && (forceWeekly || isMonday)) {
    const weeklyState = await db.first<{ value_json: string }>(
      "SELECT value_json FROM site_settings WHERE key = 'discord_weekly_posted_week' LIMIT 1"
    );
    const lastWeek = weeklyState ? JSON.parse(weeklyState.value_json || '""') : "";

    if (forceWeekly || lastWeek !== weekKey) {
      const sinceIso = new Date(now.getTime() - 7 * 86400 * 1000).toISOString();
      const rows = await db.all<Record<string, unknown>>(
        `SELECT u.username, COUNT(r.id) AS tests, MAX(r.wpm) AS best_wpm,
                SUM(ROUND(r.wpm * (r.accuracy / 100.0) * 1.5 + 15)) AS xp
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE ${rankedResultsSql("r")}
           AND r.created_at >= ?
           AND u.is_banned = 0
           AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
         GROUP BY u.id
         ORDER BY xp DESC
         LIMIT 5`,
        [sinceIso]
      );
      const list = plainAll<Record<string, unknown>>(rows);
      if (list.length > 0) {
        const desc = list
          .map(
            (r, i) =>
              `**#${i + 1}**  ${String(r.username)} — **${Number(r.xp ?? 0)} XP** (${Number(r.tests ?? 0)} tests, best ${Number(r.best_wpm ?? 0).toFixed(1)} WPM)`
          )
          .join("\n");

        const ok = await postDiscordChannelMessage(flexChannelId, botToken, {
          embeds: [
            {
              color: GOLD,
              title: `Weekly Top Typists (${weekKey})`,
              description: desc,
              footer: { text: "Run /leaderboard board:Weekly XP anytime" },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                { type: 2, style: 5, label: "Weekly XP Board", url: `${siteUrl}/leaderboard?board=weekly-xp` },
              ],
            },
          ],
        });

        if (ok) {
          weeklyPosted = true;
          await db.run(
            `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
             VALUES ('discord_weekly_posted_week', ?, ?, 'cron')
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
            [JSON.stringify(weekKey), now.toISOString()]
          );
        }
      }
    }
  }

  // 3. Announce active/new seasonal event to Discord once per season change
  let seasonAnnounced: string | null = null;
  try {
    const settings = await getSiteSettings();
    const activeSeason = resolveEffectiveSeason(settings.seasonal);
    const seasonState = await db.first<{ value_json: string }>(
      "SELECT value_json FROM site_settings WHERE key = 'discord_last_announced_season' LIMIT 1"
    );
    const lastSeason = seasonState ? JSON.parse(seasonState.value_json || '""') : "";
    if (activeSeason !== "none" && activeSeason !== lastSeason) {
      const def = SEASON_MAP[activeSeason];
      const ok = await postDiscordChannelMessage(dailyChannelId, botToken, {
        content: `<@&${ANNOUNCEMENT_PINGS_ROLE_ID}> <@&${EVENT_PINGS_ROLE_ID}>`,
        allowed_mentions: { roles: [ANNOUNCEMENT_PINGS_ROLE_ID, EVENT_PINGS_ROLE_ID] },
        embeds: [
          {
            color: parseInt(def.accent.replace("#", ""), 16) || GOLD,
            title: `${def.name} season is now live on typer.codes`,
            description: `${def.description}\n\nLimited seasonal themes and ambient effects are now active across the site.`,
            footer: { text: "typer.codes seasonal event • Open Themes in Command Palette" },
          },
        ],
        components: [
          {
            type: 1,
            components: [
              { type: 2, style: 5, label: "Explore Seasonal Event", url: siteUrl },
            ],
          },
        ],
      });
      if (ok) {
        seasonAnnounced = activeSeason;
        await db.run(
          `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
           VALUES ('discord_last_announced_season', ?, ?, 'cron')
           ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
          [JSON.stringify(activeSeason), now.toISOString()]
        );
      }
    } else if (activeSeason === "none" && lastSeason !== "none") {
      await db.run(
        `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
         VALUES ('discord_last_announced_season', '"none"', ?, 'cron')
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
        [now.toISOString()]
      );
    }
  } catch (err) {
    console.warn("[cron/discord-digest] season announcement skipped:", err);
  }

  // Lightweight daily DB housekeeping to prevent unbounded table growth
  let pruned = false;
  try {
    const nowIso = now.toISOString();
    const ninetyDaysAgoIso = new Date(now.getTime() - 90 * 86_400_000).toISOString();
    await Promise.all([
      db.run("DELETE FROM sessions WHERE expires_at < ?", [nowIso]),
      db.run("DELETE FROM rate_limits WHERE reset_at < ?", [now.getTime()]),
      db.run("DELETE FROM analytics_events WHERE created_at < ?", [ninetyDaysAgoIso]),
    ]);
    pruned = true;
  } catch (err) {
    console.warn("[cron/discord-digest] housekeeping skipped:", err);
  }

  return NextResponse.json({
    ok: true,
    day: today,
    week: weekKey,
    dailyPosted,
    weeklyPosted,
    seasonAnnounced,
    pruned,
  });
}
