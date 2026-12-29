import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, getSiteSettings, parsePrivacy, plainAll } from "@/lib/db";
import { checkPersistentRateLimit } from "@/lib/auth/rateLimit";
import { getEnvVar } from "@/lib/env";
import { verifyDiscordSignature } from "@/lib/discordInteractions";
import { resolveTypingTier } from "@/lib/gamification";
import { isValidLanguage } from "@/lib/languages";
import { createRaceRoom } from "@/lib/race";
import { utcDayString } from "@/lib/streaks";

const GOLD = 0xe2b714;
const SLATE = 0x45474a;
const EPHEMERAL_FLAG = 64;

interface DiscordOption {
  name: string;
  value?: string | number | boolean;
}

interface DiscordInteractionBody {
  type: number;
  data?: {
    name?: string;
    options?: DiscordOption[];
  };
  member?: {
    user?: { id: string; username?: string };
  };
  user?: { id: string; username?: string };
}

function getOptString(options: DiscordOption[] | undefined, name: string): string {
  const found = options?.find((o) => o.name === name);
  return typeof found?.value === "string" ? found.value.trim() : "";
}

function getOptNumber(options: DiscordOption[] | undefined, name: string): number | null {
  const found = options?.find((o) => o.name === name);
  return typeof found?.value === "number" && Number.isFinite(found.value) ? found.value : null;
}

function reply(payload: {
  embeds?: unknown[];
  components?: unknown[];
  content?: string;
  ephemeral?: boolean;
}) {
  return NextResponse.json({
    type: 4,
    data: {
      ...(payload.content ? { content: payload.content } : {}),
      ...(payload.embeds ? { embeds: payload.embeds } : {}),
      ...(payload.components ? { components: payload.components } : {}),
      ...(payload.ephemeral ? { flags: EPHEMERAL_FLAG } : {}),
    },
  });
}

function linkButtonRow(buttons: Array<{ label: string; url: string }>) {
  return [
    {
      type: 1,
      components: buttons.map((b) => ({
        type: 2,
        style: 5,
        label: b.label,
        url: b.url,
      })),
    },
  ];
}

export async function POST(req: Request) {
  const publicKeyHex = await getEnvVar("DISCORD_PUBLIC_KEY");
  const signatureHex = req.headers.get("x-signature-ed25519") || "";
  const timestamp = req.headers.get("x-signature-timestamp") || "";
  const rawBody = await req.text();

  const valid = await verifyDiscordSignature({
    publicKeyHex,
    signatureHex,
    timestamp,
    body: rawBody,
  });
  if (!valid) {
    return NextResponse.json({ error: "Invalid request signature" }, { status: 401 });
  }

  let body: DiscordInteractionBody;
  try {
    body = JSON.parse(rawBody) as DiscordInteractionBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Discord PING verification handshake
  if (body.type === 1) {
    return NextResponse.json({ type: 1 });
  }

  if (body.type !== 2 || !body.data?.name) {
    return reply({ content: "Unsupported interaction.", ephemeral: true });
  }

  const command = body.data.name;
  const options = body.data.options;
  const callerDiscordId = body.member?.user?.id || body.user?.id || "";
  const siteUrl = ((await getEnvVar("SITE_URL")) || "https://typer.codes").replace(/\/+$/, "");

  try {
    const db = await getDb();

    if (command === "profile") {
      const requested = getOptString(options, "username");
      const userRow = requested
        ? await db.first<Record<string, unknown>>(
            `SELECT id, username, bio, is_og, is_partner, is_banned, role, level_override,
                    streak_current, streak_longest, privacy_json, created_at
             FROM users WHERE username = ? LIMIT 1`,
            [requested]
          )
        : callerDiscordId
        ? await db.first<Record<string, unknown>>(
            `SELECT id, username, bio, is_og, is_partner, is_banned, role, level_override,
                    streak_current, streak_longest, privacy_json, created_at
             FROM users WHERE discord_id = ? LIMIT 1`,
            [callerDiscordId]
          )
        : null;

      if (!userRow || Boolean(userRow.is_banned)) {
        return reply({
          embeds: [
            {
              color: SLATE,
              title: requested ? `Player "${requested}" not found` : "No linked account found",
              description: requested
                ? "Double-check the spelling or link your account on typer.codes."
                : "Link your Discord account on your profile page to use `/profile` without a username.",
            },
          ],
          components: linkButtonRow([{ label: "Open typer.codes", url: `${siteUrl}/profile` }]),
          ephemeral: true,
        });
      }

      const username = String(userRow.username);
      const privacy = parsePrivacy(
        typeof userRow.privacy_json === "string" ? userRow.privacy_json : null
      );
      if (privacy.isPrivate || !privacy.showStats) {
        return reply({
          embeds: [
            {
              color: SLATE,
              title: username,
              description: "This player's stats are set to private.",
            },
          ],
          ephemeral: true,
        });
      }

      const [agg, champId] = await Promise.all([
        db.first<{ best_wpm: number | null; avg_acc: number | null; total: number }>(
          `SELECT MAX(wpm) AS best_wpm, AVG(accuracy) AS avg_acc, COUNT(*) AS total
           FROM test_results
           WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')
             AND (mode != 'time' OR sub_mode IN ('15', '30', '60', '120'))`,
          [String(userRow.id)]
        ),
        getLeaderboardChampionUserId().catch(() => null),
      ]);

      const bestWpm = Number(agg?.best_wpm ?? 0);
      const avgAcc = Number(agg?.avg_acc ?? 0);
      const totalTests = Number(agg?.total ?? 0);
      const tier = resolveTypingTier(bestWpm, String(userRow.level_override ?? ""));
      const tags: string[] = [];
      if (champId && champId === String(userRow.id)) tags.push("#1 Overall");
      if (userRow.is_partner) tags.push("Partner");
      if (userRow.is_og && privacy.showOgTag) tags.push("OG");
      tags.push(tier.label);

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `${username}`,
            url: `${siteUrl}/u/${encodeURIComponent(username)}`,
            description: [
              tags.join("  •  "),
              userRow.bio ? String(userRow.bio).slice(0, 140) : "",
            ]
              .filter(Boolean)
              .join("\n"),
            fields: [
              { name: "Best WPM", value: bestWpm > 0 ? bestWpm.toFixed(1) : "—", inline: true },
              { name: "Avg Acc", value: totalTests > 0 ? `${avgAcc.toFixed(1)}%` : "—", inline: true },
              { name: "Tests", value: String(totalTests), inline: true },
              { name: "Streak", value: `${Number(userRow.streak_current ?? 0)}d`, inline: true },
              { name: "Best Streak", value: `${Number(userRow.streak_longest ?? 0)}d`, inline: true },
            ],
            image: { url: `${siteUrl}/api/og/profile/${encodeURIComponent(username)}?v=4` },
            footer: { text: `typer.codes/u/${username}` },
          },
        ],
        components: linkButtonRow([
          { label: "View Profile", url: `${siteUrl}/u/${encodeURIComponent(username)}` },
          { label: "Race on typer.codes", url: `${siteUrl}/race` },
        ]),
      });
    }

    if (command === "leaderboard") {
      const board = getOptString(options, "board") || "all-time";
      const rawLang = getOptString(options, "language").toLowerCase();
      const lang = rawLang && isValidLanguage(rawLang) ? rawLang : "";
      const today = utcDayString();

      if (board === "weekly-xp") {
        const sinceIso = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
        const rows = await db.all<Record<string, unknown>>(
          `SELECT u.username, COUNT(r.id) AS tests, MAX(r.wpm) AS best_wpm,
                  SUM(ROUND(r.wpm * (r.accuracy / 100.0) * 1.5 + 15)) AS xp
           FROM test_results r
           JOIN users u ON u.id = r.user_id
           WHERE r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen')
             AND (r.mode != 'time' OR r.sub_mode IN ('15', '30', '60', '120'))
             AND r.created_at >= ?
             AND u.is_banned = 0
             AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
           GROUP BY u.id
           ORDER BY xp DESC
           LIMIT 10`,
          [sinceIso]
        );
        const lines = plainAll<Record<string, unknown>>(rows).map(
          (r, i) => `**#${i + 1}**  ${String(r.username)} — **${Number(r.xp ?? 0)} XP** (${Number(r.tests ?? 0)} tests, best ${Number(r.best_wpm ?? 0).toFixed(1)} WPM)`
        );
        return reply({
          embeds: [
            {
              color: GOLD,
              title: "Weekly XP Leaderboard",
              description: lines.length ? lines.join("\n") : "No ranked runs recorded in the last 7 days yet.",
              footer: { text: "typer.codes • last 7 days" },
            },
          ],
          components: linkButtonRow([{ label: "Full Leaderboard", url: `${siteUrl}/leaderboard?board=weekly-xp` }]),
        });
      }

      const where: string[] = [
        "r.is_flagged = 0",
        "r.mode NOT IN ('custom', 'zen')",
        "(r.mode != 'time' OR r.sub_mode IN ('15', '30', '60', '120'))",
        "u.is_banned = 0",
        `u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'`,
      ];
      const params: unknown[] = [];
      let title = "All-time Code Leaderboard";

      if (board === "time-30") {
        where.push("r.mode = 'time' AND r.sub_mode = '30'");
        title = "All-time Time 30 Leaderboard";
      } else if (board === "daily") {
        where.push("r.daily_date = ?");
        params.push(today);
        title = `Daily Leaderboard (${today})`;
      }
      if (lang) {
        where.push("r.language = ?");
        params.push(lang);
        title += ` • ${lang}`;
      }

      const rows = await db.all<Record<string, unknown>>(
        `SELECT u.username, MAX(r.wpm) AS wpm, r.accuracy, r.language
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE ${where.join(" AND ")}
         GROUP BY u.id
         ORDER BY wpm DESC, r.accuracy DESC
         LIMIT 10`,
        params
      );
      const lines = plainAll<Record<string, unknown>>(rows).map(
        (r, i) => `**#${i + 1}**  ${String(r.username)} — **${Number(r.wpm ?? 0).toFixed(1)} WPM** (${Number(r.accuracy ?? 0).toFixed(1)}% · ${String(r.language)})`
      );
      return reply({
        embeds: [
          {
            color: GOLD,
            title,
            description: lines.length ? lines.join("\n") : "No ranked runs yet for this filter — be the first!",
            footer: { text: "typer.codes/leaderboard" },
          },
        ],
        components: linkButtonRow([{ label: "Open Leaderboard", url: `${siteUrl}/leaderboard` }]),
      });
    }

    if (command === "daily") {
      const today = utcDayString();
      const rows = await db.all<Record<string, unknown>>(
        `SELECT u.username, MAX(r.wpm) AS wpm, r.accuracy, r.language
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE r.is_flagged = 0 AND r.daily_date = ?
           AND u.is_banned = 0
           AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
         GROUP BY u.id
         ORDER BY wpm DESC, r.accuracy DESC
         LIMIT 5`,
        [today]
      );
      const lines = plainAll<Record<string, unknown>>(rows).map(
        (r, i) => `**#${i + 1}**  ${String(r.username)} — **${Number(r.wpm ?? 0).toFixed(1)} WPM** (${Number(r.accuracy ?? 0).toFixed(1)}%)`
      );
      return reply({
        embeds: [
          {
            color: GOLD,
            title: `Daily Coding Challenge (${today})`,
            description: lines.length
              ? lines.join("\n")
              : "No submissions yet today — take the first spot on the board!",
            footer: { text: "Finish one test today to keep your streak alive" },
          },
        ],
        components: linkButtonRow([
          { label: "Play Daily Challenge", url: `${siteUrl}/?mode=daily` },
          { label: "Daily Board", url: `${siteUrl}/leaderboard?board=daily` },
        ]),
      });
    }

    if (command === "race") {
      const settings = await getSiteSettings();
      if (settings.maintenanceMode) {
        return reply({
          content: "typer.codes is currently under maintenance — try creating a race in a minute.",
          ephemeral: true,
        });
      }

      const rl = await checkPersistentRateLimit(
        `discord_race:${callerDiscordId || "anon"}`,
        10,
        10 * 60 * 1000
      );
      if (!rl.allowed) {
        return reply({
          content: `Too many race rooms created. Try again in ${rl.retryAfterSec}s.`,
          ephemeral: true,
        });
      }

      const rawLang = getOptString(options, "language").toLowerCase();
      const lang = rawLang && isValidLanguage(rawLang) ? rawLang : "typescript";
      const rawLines = getOptNumber(options, "lines");
      const lines = rawLines !== null ? Math.max(6, Math.min(20, Math.floor(rawLines))) : 10;

      const linkedHost = callerDiscordId
        ? await db.first<{ id: string; username: string }>(
            "SELECT id, username FROM users WHERE discord_id = ? AND is_banned = 0 LIMIT 1",
            [callerDiscordId]
          )
        : null;

      const hostId = linkedHost ? String(linkedHost.id) : "discord_open";
      const hostUsername = linkedHost ? String(linkedHost.username) : "";

      const room = await createRaceRoom({
        hostId,
        hostUsername,
        language: lang,
        lines,
      });

      const roomUrl = `${siteUrl}/race/${room.code}`;
      const callerLabel = callerDiscordId ? `<@${callerDiscordId}>` : "A challenger";

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `Live 1v1 Code Race • ${room.code}`,
            url: roomUrl,
            description: [
              `${callerLabel} opened a live race room — click the button below to jump in!`,
              `**Direct link:** ${roomUrl}`,
              linkedHost
                ? ""
                : "_First player to join automatically becomes room host._",
            ]
              .filter(Boolean)
              .join("\n"),
            fields: [
              { name: "Room Code", value: `\`${room.code}\``, inline: true },
              { name: "Language", value: room.language, inline: true },
              { name: "Length", value: `${room.lines} lines`, inline: true },
            ],
            footer: { text: "Expires in 2 hours • Mention @Race Pings to summon opponents" },
          },
        ],
        components: linkButtonRow([
          { label: `Join Race (${room.code})`, url: roomUrl },
          { label: "Race #1 Ghost Solo", url: `${siteUrl}/leaderboard` },
        ]),
      });
    }

    if (command === "stats") {
      const [usersRow, testsRow, topRow, themesRow] = await Promise.all([
        db.first<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE is_banned = 0"),
        db.first<{ c: number }>("SELECT COUNT(*) AS c FROM test_results WHERE is_flagged = 0"),
        db.first<{ wpm: number; username: string; language: string }>(
          `SELECT r.wpm, u.username, r.language
           FROM test_results r
           JOIN users u ON u.id = r.user_id
           WHERE r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen')
             AND (r.mode != 'time' OR r.sub_mode IN ('15', '30', '60', '120'))
             AND u.is_banned = 0
           ORDER BY r.wpm DESC
           LIMIT 1`
        ),
        db
          .first<{ c: number }>("SELECT COUNT(*) AS c FROM partner_themes WHERE status = 'published'")
          .catch(() => ({ c: 0 })),
      ]);

      return reply({
        embeds: [
          {
            color: GOLD,
            title: "typer.codes Live Stats",
            fields: [
              { name: "Registered Devs", value: String(Number(usersRow?.c ?? 0)), inline: true },
              { name: "Verified Tests", value: String(Number(testsRow?.c ?? 0)), inline: true },
              { name: "Partner Themes", value: String(Number(themesRow?.c ?? 0)), inline: true },
              {
                name: "All-time Record",
                value: topRow
                  ? `**${Number(topRow.wpm).toFixed(1)} WPM** by **${topRow.username}** (${topRow.language})`
                  : "—",
                inline: false,
              },
            ],
            footer: { text: "40 programming languages • typer.codes" },
          },
        ],
        components: linkButtonRow([
          { label: "Start Typing", url: siteUrl },
          { label: "Leaderboard", url: `${siteUrl}/leaderboard` },
        ]),
      });
    }

    if (command === "link") {
      return reply({
        ephemeral: true,
        embeds: [
          {
            color: GOLD,
            title: "Link your Discord account",
            description: [
              "Connect Discord on your **typer.codes** profile to automatically sync:",
              "• WPM tier roles (`60+` → `150+ WPM`)",
              "• `#1 Champion`, `OG`, `Supporter`, `Partner` & `Creator`",
              "• Instant `/profile` lookups with no username required",
              "",
              "Roles sync silently in the background every 30 minutes.",
            ].join("\n"),
          },
        ],
        components: linkButtonRow([
          { label: "Open Profile Settings", url: `${siteUrl}/profile` },
        ]),
      });
    }

    return reply({ content: "Unknown command.", ephemeral: true });
  } catch (err) {
    console.error("[api/discord/interactions] error:", err);
    return reply({ content: "Something went wrong querying typer.codes right now.", ephemeral: true });
  }
}
