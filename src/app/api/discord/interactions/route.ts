import { NextResponse } from "next/server";
import { getDb, getLeaderboardChampionUserId, getSiteSettings, parsePrivacy, plainAll } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { checkPersistentRateLimit } from "@/lib/auth/rateLimit";
import { getEnvVar } from "@/lib/env";
import { verifyDiscordSignature } from "@/lib/discordInteractions";
import { TYPING_TIERS, resolveTypingTier } from "@/lib/gamification";
import { isValidLanguage } from "@/lib/languages";
import { createRaceRoom } from "@/lib/race";
import { utcDayString } from "@/lib/streaks";

const GOLD = 0x34d399;
const SLATE = 0x252a35;
const EPHEMERAL_FLAG = 64;
const RACE_PINGS_ROLE_ID = "1586547590462177464";
const EVENT_PINGS_ROLE_ID = "1587529815370633237";
const EMOJI_LOGO = "<:typercodes:1587529947973423165>";
const EMOJI_CROWN = "<:tc_crown:1587529954554552441>";
const EMOJI_FIRE = "<:tc_fire:1587529962297098403>";
const EMOJI_BOLT = "<:tc_bolt:1587529968995532902>";

interface DiscordOption {
  name: string;
  type?: number;
  value?: string | number | boolean;
  options?: DiscordOption[];
}

interface DiscordInteractionBody {
  type: number;
  guild_id?: string;
  channel_id?: string;
  data?: {
    name?: string;
    custom_id?: string;
    options?: DiscordOption[];
  };
  member?: {
    permissions?: string;
    user?: { id: string; username?: string };
  };
  user?: { id: string; username?: string };
}

const GIVEAWAY_CATEGORY_LABELS: Record<string, string> = {
  custom_theme: "Custom Theme",
  third_party: "3rd Party Item",
  special_role: "Special Role",
};

function pickRandomWinners<T>(items: T[], count: number): T[] {
  const pool = [...items];
  const target = Math.min(pool.length, Math.max(1, count));
  const winners: T[] = [];
  const rand = new Uint32Array(1);
  for (let i = 0; i < target; i++) {
    crypto.getRandomValues(rand);
    const idx = rand[0]! % pool.length;
    winners.push(pool.splice(idx, 1)[0]!);
  }
  return winners;
}

function buildGiveawayEmbed({
  id,
  prize,
  category,
  note,
  winnerCount,
  hostDiscordId,
  endsAtIso,
  entryCount,
  status,
  winnerIds,
}: {
  id: string;
  prize: string;
  category: string;
  note: string;
  winnerCount: number;
  hostDiscordId: string;
  endsAtIso: string;
  entryCount: number;
  status: string;
  winnerIds?: string[];
}) {
  const endsUnix = Math.floor(Date.parse(endsAtIso) / 1000);
  const categoryLabel = GIVEAWAY_CATEGORY_LABELS[category] || "Custom Theme";
  const isActive = status === "active";
  const descParts = [
    `**Prize:** ${prize}`,
    note ? note : "",
    !isActive
      ? winnerIds && winnerIds.length > 0
        ? `**Winners:** ${winnerIds.map((w) => `<@${w}>`).join(", ")}`
        : "**Winners:** No entries were recorded."
      : `Click **Enter Giveaway** below to join. Ends <t:${endsUnix}:R> (<t:${endsUnix}:f>).`,
  ].filter(Boolean);

  return {
    color: isActive ? GOLD : SLATE,
    title: isActive ? `Giveaway: ${prize}` : `Giveaway Ended: ${prize}`,
    description: descParts.join("\n"),
    fields: [
      { name: "Category", value: categoryLabel, inline: true },
      { name: "Winners", value: String(winnerCount), inline: true },
      { name: "Entries", value: String(entryCount), inline: true },
      { name: "Host", value: hostDiscordId ? `<@${hostDiscordId}>` : "Admin", inline: true },
      { name: "ID", value: `\`${id}\``, inline: true },
    ],
    footer: { text: isActive ? `typer.codes giveaway • ID ${id}` : `Ended • ID ${id}` },
  };
}

function giveawayButtonRow(id: string, entryCount: number, disabled = false) {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: 1,
          custom_id: `giveaway_enter:${id}`,
          label: disabled
            ? `Giveaway Ended (${entryCount})`
            : entryCount > 0
            ? `Enter Giveaway (${entryCount})`
            : "Enter Giveaway",
          disabled,
        },
      ],
    },
  ];
}

async function isDiscordHostAuthorized(
  db: Awaited<ReturnType<typeof getDb>>,
  callerDiscordId: string,
  memberPermissions?: string
): Promise<boolean> {
  if (memberPermissions) {
    try {
      const perms = BigInt(memberPermissions);
      if ((perms & 0x28n) !== 0n) return true; // ADMINISTRATOR (0x8) or MANAGE_GUILD (0x20)
    } catch {
      // ignore invalid permission bitfield
    }
  }
  if (!callerDiscordId) return false;
  const linked = await db.first<{ role: string }>(
    "SELECT role FROM users WHERE discord_id = ? AND is_banned = 0 LIMIT 1",
    [callerDiscordId]
  );
  return linked?.role === "admin";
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
  allowed_mentions?: unknown;
}) {
  return NextResponse.json({
    type: 4,
    data: {
      ...(payload.content ? { content: payload.content } : {}),
      ...(payload.embeds ? { embeds: payload.embeds } : {}),
      ...(payload.components ? { components: payload.components } : {}),
      ...(payload.allowed_mentions ? { allowed_mentions: payload.allowed_mentions } : {}),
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

  const callerDiscordId = body.member?.user?.id || body.user?.id || "";
  const callerUsername = body.member?.user?.username || body.user?.username || "";
  const siteUrl = ((await getEnvVar("SITE_URL")) || "https://typer.codes").replace(/\/+$/, "");

  // Handle button clicks (e.g. giveaway entry)
  if (body.type === 3 && body.data?.custom_id?.startsWith("giveaway_enter:")) {
    const giveawayId = body.data.custom_id.slice("giveaway_enter:".length).trim();
    if (!giveawayId || !callerDiscordId) {
      return reply({ content: "Could not enter giveaway.", ephemeral: true });
    }
    try {
      const db = await getDb();
      const gw = await db.first<Record<string, unknown>>(
        "SELECT * FROM discord_giveaways WHERE id = ? LIMIT 1",
        [giveawayId]
      );
      if (!gw) {
        return reply({ content: "That giveaway was not found.", ephemeral: true });
      }
      const endsAtIso = String(gw.ends_at);
      const isExpired = Date.parse(endsAtIso) <= Date.now();
      if (String(gw.status) !== "active" || isExpired) {
        return reply({ content: "This giveaway has already ended.", ephemeral: true });
      }

      const existing = await db.first<{ discord_user_id: string }>(
        "SELECT discord_user_id FROM discord_giveaway_entries WHERE giveaway_id = ? AND discord_user_id = ? LIMIT 1",
        [giveawayId, callerDiscordId]
      );
      if (existing) {
        return reply({
          content: `You are already entered in this giveaway (ID: \`${giveawayId}\`).`,
          ephemeral: true,
        });
      }

      await db.run(
        "INSERT OR IGNORE INTO discord_giveaway_entries (giveaway_id, discord_user_id, discord_username, entered_at) VALUES (?, ?, ?, ?)",
        [giveawayId, callerDiscordId, callerUsername, new Date().toISOString()]
      );
      const countRow = await db.first<{ c: number }>(
        "SELECT COUNT(*) AS c FROM discord_giveaway_entries WHERE giveaway_id = ?",
        [giveawayId]
      );
      const entryCount = Number(countRow?.c ?? 0);

      return NextResponse.json({
        type: 7, // UPDATE_MESSAGE
        data: {
          embeds: [
            buildGiveawayEmbed({
              id: giveawayId,
              prize: String(gw.prize),
              category: String(gw.category),
              note: String(gw.note ?? ""),
              winnerCount: Number(gw.winner_count ?? 1),
              hostDiscordId: String(gw.host_discord_id ?? ""),
              endsAtIso,
              entryCount,
              status: "active",
            }),
          ],
          components: giveawayButtonRow(giveawayId, entryCount, false),
        },
      });
    } catch (err) {
      console.error("[api/discord/interactions] giveaway button error:", err);
      return reply({ content: "Could not record your entry right now.", ephemeral: true });
    }
  }

  if (body.type !== 2 || !body.data?.name) {
    return reply({ content: "Unsupported interaction.", ephemeral: true });
  }

  const command = body.data.name;
  const options = body.data.options;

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
            title: `${EMOJI_LOGO} ${username}`,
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
            image: { url: `${siteUrl}/api/og/profile/${encodeURIComponent(username)}?v=5` },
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
              title: `${EMOJI_BOLT} Weekly XP Leaderboard`,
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
      let title = `${EMOJI_CROWN} All-time Code Leaderboard`;

      if (board === "time-30") {
        where.push("r.mode = 'time' AND r.sub_mode = '30'");
        title = `${EMOJI_CROWN} All-time Time 30 Leaderboard`;
      } else if (board === "daily") {
        where.push("r.daily_date = ?");
        params.push(today);
        title = `${EMOJI_FIRE} Daily Leaderboard (${today})`;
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
            title: `${EMOJI_FIRE} Daily Coding Challenge (${today})`,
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
        content: `<@&${RACE_PINGS_ROLE_ID}>`,
        allowed_mentions: { roles: [RACE_PINGS_ROLE_ID] },
        embeds: [
          {
            color: GOLD,
            title: `${EMOJI_BOLT} Live 1v1 Code Race • ${room.code}`,
            url: roomUrl,
            description: [
              `${callerLabel} opened a live race room. Click the button below to jump in!`,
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
            footer: { text: "Expires in 2 hours • Auto-pinged @Race Pings" },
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

    if (command === "giveaway") {
      const sub = options?.[0];
      const subName = sub?.name || "list";
      const subOpts = sub?.options;

      if (subName === "list") {
        const rows = await db.all<Record<string, unknown>>(
          `SELECT g.id, g.prize, g.category, g.winner_count, g.ends_at, g.status,
                  (SELECT COUNT(*) FROM discord_giveaway_entries e WHERE e.giveaway_id = g.id) AS entries
           FROM discord_giveaways g
           ORDER BY CASE WHEN g.status = 'active' THEN 0 ELSE 1 END, g.created_at DESC
           LIMIT 10`
        );
        const list = plainAll<Record<string, unknown>>(rows);
        const lines = list.map((g) => {
          const unix = Math.floor(Date.parse(String(g.ends_at)) / 1000);
          const statusText = String(g.status) === "active" ? `ends <t:${unix}:R>` : "ended";
          return `**\`${String(g.id)}\`** ${String(g.prize)} (${Number(g.entries ?? 0)} entries, ${Number(g.winner_count ?? 1)} winner(s), ${statusText})`;
        });
        return reply({
          embeds: [
            {
              color: GOLD,
              title: "Community Giveaways",
              description: lines.length
                ? lines.join("\n")
                : "No giveaways have been hosted yet.",
              footer: { text: "typer.codes giveaways" },
            },
          ],
          ephemeral: true,
        });
      }

      const allowed = await isDiscordHostAuthorized(
        db,
        callerDiscordId,
        body.member?.permissions
      );
      if (!allowed) {
        return reply({
          content: "Only server admins or the Creator can manage giveaways.",
          ephemeral: true,
        });
      }

      if (subName === "create") {
        const prize = getOptString(subOpts, "prize").slice(0, 120);
        const durationMin = Math.floor(getOptNumber(subOpts, "duration_minutes") ?? 0);
        const winners = Math.max(1, Math.min(20, Math.floor(getOptNumber(subOpts, "winners") ?? 1)));
        const rawCategory = getOptString(subOpts, "category") || "custom_theme";
        const category = rawCategory in GIVEAWAY_CATEGORY_LABELS ? rawCategory : "custom_theme";
        const note = getOptString(subOpts, "note").slice(0, 400);

        if (!prize || durationMin < 1 || durationMin > 43_200) {
          return reply({
            content: "Provide a prize and duration between 1 and 43200 minutes.",
            ephemeral: true,
          });
        }

        const id = newId().slice(0, 8);
        const now = new Date();
        const endsAtIso = new Date(now.getTime() + durationMin * 60_000).toISOString();

        await db.run(
          `INSERT INTO discord_giveaways
           (id, guild_id, channel_id, message_id, prize, category, note, winner_count, host_discord_id, ends_at, status, winners_json, created_at)
           VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, 'active', '[]', ?)`,
          [
            id,
            body.guild_id || "",
            body.channel_id || "",
            prize,
            category,
            note,
            winners,
            callerDiscordId,
            endsAtIso,
            now.toISOString(),
          ]
        );

        return reply({
          content: `<@&${EVENT_PINGS_ROLE_ID}>`,
          allowed_mentions: { roles: [EVENT_PINGS_ROLE_ID] },
          embeds: [
            buildGiveawayEmbed({
              id,
              prize,
              category,
              note,
              winnerCount: winners,
              hostDiscordId: callerDiscordId,
              endsAtIso,
              entryCount: 0,
              status: "active",
            }),
          ],
          components: giveawayButtonRow(id, 0, false),
        });
      }

      if (subName === "end" || subName === "reroll") {
        const giveawayId = getOptString(subOpts, "id");
        const gw = await db.first<Record<string, unknown>>(
          "SELECT * FROM discord_giveaways WHERE id = ? LIMIT 1",
          [giveawayId]
        );
        if (!gw) {
          return reply({
            content: `No giveaway found with ID \`${giveawayId}\`.`,
            ephemeral: true,
          });
        }

        const entryRows = await db.all<{ discord_user_id: string }>(
          "SELECT discord_user_id FROM discord_giveaway_entries WHERE giveaway_id = ?",
          [giveawayId]
        );
        const entrantIds = plainAll<{ discord_user_id: string }>(entryRows).map(
          (r) => String(r.discord_user_id)
        );
        const winnerCount = Math.max(1, Number(gw.winner_count ?? 1));
        const winners = entrantIds.length > 0 ? pickRandomWinners(entrantIds, winnerCount) : [];

        await db.run(
          "UPDATE discord_giveaways SET status = 'ended', winners_json = ? WHERE id = ?",
          [JSON.stringify(winners), giveawayId]
        );

        const prize = String(gw.prize);
        const heading = subName === "reroll" ? `Rerolled: ${prize}` : `Giveaway Ended: ${prize}`;
        return reply({
          content:
            winners.length > 0
              ? `Congratulations ${winners.map((w) => `<@${w}>`).join(", ")}! You won **${prize}** (ID: \`${giveawayId}\`).`
              : `Giveaway **${prize}** (ID: \`${giveawayId}\`) ended with no entries.`,
          embeds: [
            {
              ...buildGiveawayEmbed({
                id: giveawayId,
                prize,
                category: String(gw.category),
                note: String(gw.note ?? ""),
                winnerCount,
                hostDiscordId: String(gw.host_discord_id ?? ""),
                endsAtIso: String(gw.ends_at),
                entryCount: entrantIds.length,
                status: "ended",
                winnerIds: winners,
              }),
              title: heading,
            },
          ],
        });
      }
    }

    if (command === "compare") {
      const u1Name = getOptString(options, "user1");
      const u2Name = getOptString(options, "user2");
      if (!u1Name || !u2Name) {
        return reply({ content: "Provide two usernames to compare.", ephemeral: true });
      }
      const [row1, row2] = await Promise.all([
        db.first<Record<string, unknown>>(
          `SELECT id, username, is_banned, privacy_json, level_override, streak_current
           FROM users WHERE lower(username) = lower(?) LIMIT 1`,
          [u1Name]
        ),
        db.first<Record<string, unknown>>(
          `SELECT id, username, is_banned, privacy_json, level_override, streak_current
           FROM users WHERE lower(username) = lower(?) LIMIT 1`,
          [u2Name]
        ),
      ]);
      if (!row1 || Boolean(row1.is_banned) || !row2 || Boolean(row2.is_banned)) {
        return reply({
          content: `Could not find both players (\`${u1Name}\` and \`${u2Name}\`).`,
          ephemeral: true,
        });
      }
      const p1 = parsePrivacy(typeof row1.privacy_json === "string" ? row1.privacy_json : null);
      const p2 = parsePrivacy(typeof row2.privacy_json === "string" ? row2.privacy_json : null);
      if (p1.isPrivate || !p1.showStats || p2.isPrivate || !p2.showStats) {
        return reply({
          content: "One of those players has private stats enabled.",
          ephemeral: true,
        });
      }

      const [agg1, agg2] = await Promise.all([
        db.first<{ best_wpm: number | null; avg_acc: number | null; total: number }>(
          `SELECT MAX(wpm) AS best_wpm, AVG(accuracy) AS avg_acc, COUNT(*) AS total
           FROM test_results
           WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')
             AND (mode != 'time' OR sub_mode IN ('15', '30', '60', '120'))`,
          [String(row1.id)]
        ),
        db.first<{ best_wpm: number | null; avg_acc: number | null; total: number }>(
          `SELECT MAX(wpm) AS best_wpm, AVG(accuracy) AS avg_acc, COUNT(*) AS total
           FROM test_results
           WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')
             AND (mode != 'time' OR sub_mode IN ('15', '30', '60', '120'))`,
          [String(row2.id)]
        ),
      ]);

      const name1 = String(row1.username);
      const name2 = String(row2.username);
      const wpm1 = Number(agg1?.best_wpm ?? 0);
      const wpm2 = Number(agg2?.best_wpm ?? 0);
      const acc1 = Number(agg1?.avg_acc ?? 0);
      const acc2 = Number(agg2?.avg_acc ?? 0);
      const tests1 = Number(agg1?.total ?? 0);
      const tests2 = Number(agg2?.total ?? 0);
      const streak1 = Number(row1.streak_current ?? 0);
      const streak2 = Number(row2.streak_current ?? 0);
      const tier1 = resolveTypingTier(wpm1, String(row1.level_override ?? ""));
      const tier2 = resolveTypingTier(wpm2, String(row2.level_override ?? ""));

      let score1 = 0;
      let score2 = 0;
      if (wpm1 > wpm2) score1++; else if (wpm2 > wpm1) score2++;
      if (acc1 > acc2) score1++; else if (acc2 > acc1) score2++;
      if (tests1 > tests2) score1++; else if (tests2 > tests1) score2++;
      if (streak1 > streak2) score1++; else if (streak2 > streak1) score2++;
      const verdict =
        score1 > score2
          ? `${name1} leads (${score1} vs ${score2})`
          : score2 > score1
          ? `${name2} leads (${score2} vs ${score1})`
          : "Dead even!";

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `${EMOJI_BOLT} ${name1} vs ${name2}`,
            description: `**${verdict}**`,
            fields: [
              {
                name: name1,
                value: [
                  `Rank: **${tier1.label}**`,
                  `Best WPM: **${wpm1 > 0 ? wpm1.toFixed(1) : "0"}**`,
                  `Avg Acc: **${tests1 > 0 ? `${acc1.toFixed(1)}%` : "0%"}**`,
                  `Tests: **${tests1}**`,
                  `Streak: **${streak1}d**`,
                ].join("\n"),
                inline: true,
              },
              {
                name: name2,
                value: [
                  `Rank: **${tier2.label}**`,
                  `Best WPM: **${wpm2 > 0 ? wpm2.toFixed(1) : "0"}**`,
                  `Avg Acc: **${tests2 > 0 ? `${acc2.toFixed(1)}%` : "0%"}**`,
                  `Tests: **${tests2}**`,
                  `Streak: **${streak2}d**`,
                ].join("\n"),
                inline: true,
              },
            ],
            footer: { text: "typer.codes head-to-head comparison" },
          },
        ],
        components: linkButtonRow([
          { label: `${name1}'s Profile`, url: `${siteUrl}/u/${encodeURIComponent(name1)}` },
          { label: `${name2}'s Profile`, url: `${siteUrl}/u/${encodeURIComponent(name2)}` },
        ]),
      });
    }

    if (command === "ranks") {
      const splitIdx = Math.ceil(TYPING_TIERS.length / 2);
      const formatTier = (t: (typeof TYPING_TIERS)[number]) =>
        t.nextWpm !== null
          ? `**${t.label}** · \`${t.minWpm}..${t.nextWpm - 1} WPM\``
          : `**${t.label}** · \`${t.minWpm}+ WPM\``;
      const col1 = TYPING_TIERS.slice(0, splitIdx).map(formatTier).join("\n");
      const col2 = TYPING_TIERS.slice(splitIdx).map(formatTier).join("\n");

      let personalLine = "";
      if (callerDiscordId) {
        const linked = await db.first<{ id: string; username: string; level_override: string }>(
          "SELECT id, username, level_override FROM users WHERE discord_id = ? AND is_banned = 0 LIMIT 1",
          [callerDiscordId]
        );
        if (linked) {
          const agg = await db.first<{ best_wpm: number | null }>(
            `SELECT MAX(wpm) AS best_wpm FROM test_results
             WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')
               AND (mode != 'time' OR sub_mode IN ('15', '30', '60', '120'))`,
            [String(linked.id)]
          );
          const best = Number(agg?.best_wpm ?? 0);
          const tier = resolveTypingTier(best, String(linked.level_override ?? ""));
          personalLine =
            tier.nextWpm !== null
              ? `Your rank (**${linked.username}**): **${tier.label}** (${best.toFixed(1)} WPM, **${Math.max(0, tier.nextWpm - best).toFixed(1)} WPM** to next rank)`
              : `Your rank (**${linked.username}**): **${tier.label}** (${best.toFixed(1)} WPM, max rank reached!)`;
        }
      }

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `${EMOJI_CROWN} typer.codes Typing Ranks`,
            description: personalLine || "Hit higher speeds on ranked runs to unlock higher ranks and Discord roles.",
            fields: [
              { name: "Foundations & Mid", value: col1, inline: true },
              { name: "High Speed & Elite", value: col2, inline: true },
            ],
            footer: { text: "17 ranks from Novice to Omniscient (400+ WPM)" },
          },
        ],
        components: linkButtonRow([
          { label: "Climb the Ranks", url: siteUrl },
          { label: "Leaderboard", url: `${siteUrl}/leaderboard` },
        ]),
      });
    }

    if (command === "recent") {
      const requested = getOptString(options, "username");
      const userRow = requested
        ? await db.first<{ id: string; username: string; is_banned: number; privacy_json: string }>(
            "SELECT id, username, is_banned, privacy_json FROM users WHERE lower(username) = lower(?) LIMIT 1",
            [requested]
          )
        : callerDiscordId
        ? await db.first<{ id: string; username: string; is_banned: number; privacy_json: string }>(
            "SELECT id, username, is_banned, privacy_json FROM users WHERE discord_id = ? LIMIT 1",
            [callerDiscordId]
          )
        : null;

      if (!userRow || Boolean(userRow.is_banned)) {
        return reply({
          content: requested
            ? `Player \`${requested}\` was not found.`
            : "Link your Discord account on your profile page or pass a `username`.",
          ephemeral: true,
        });
      }
      const privacy = parsePrivacy(typeof userRow.privacy_json === "string" ? userRow.privacy_json : null);
      if (privacy.isPrivate || !privacy.showActivity) {
        return reply({
          content: `**${userRow.username}** keeps their recent runs private.`,
          ephemeral: true,
        });
      }

      const rows = await db.all<Record<string, unknown>>(
        `SELECT id, language, mode, sub_mode, wpm, accuracy, created_at
         FROM test_results
         WHERE user_id = ? AND is_flagged = 0
         ORDER BY created_at DESC
         LIMIT 5`,
        [String(userRow.id)]
      );
      const runs = plainAll<Record<string, unknown>>(rows);
      const lines = runs.map((r) => {
        const unix = Math.floor(Date.parse(String(r.created_at)) / 1000);
        const id = encodeURIComponent(String(r.id));
        return `**${Math.round(Number(r.wpm))} WPM** · ${Number(r.accuracy).toFixed(1)}% · ${String(r.language)} (${String(r.mode)} ${String(r.sub_mode)}) · <t:${unix}:R> · [view](${siteUrl}/r/${id})`;
      });

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `${EMOJI_LOGO} Recent runs by ${String(userRow.username)}`,
            description: lines.length ? lines.join("\n") : "No verified runs saved yet.",
            footer: { text: `typer.codes/u/${String(userRow.username)}` },
          },
        ],
        components: linkButtonRow([
          { label: "Full Profile", url: `${siteUrl}/u/${encodeURIComponent(String(userRow.username))}` },
        ]),
      });
    }

    if (command === "challenge") {
      const rawLang = getOptString(options, "language").toLowerCase();
      const lang = rawLang && isValidLanguage(rawLang) ? rawLang : "typescript";
      const rawMode = getOptString(options, "mode") || "time-30";
      let challengeUrl = `${siteUrl}/?lang=${encodeURIComponent(lang)}&mode=time&time=30`;
      let modeLabel = "Time 30s";
      if (rawMode === "time-60") {
        challengeUrl = `${siteUrl}/?lang=${encodeURIComponent(lang)}&mode=time&time=60`;
        modeLabel = "Time 60s";
      } else if (rawMode === "lines-10") {
        challengeUrl = `${siteUrl}/?lang=${encodeURIComponent(lang)}&mode=lines&lines=10`;
        modeLabel = "Lines 10";
      } else if (rawMode === "daily") {
        challengeUrl = `${siteUrl}/?mode=daily`;
        modeLabel = "Daily Challenge";
      }
      const callerLabel = callerDiscordId ? `<@${callerDiscordId}>` : "Someone";

      return reply({
        embeds: [
          {
            color: GOLD,
            title: `${EMOJI_FIRE} Typing Challenge Dropped`,
            description: `${callerLabel} threw down a **${modeLabel}** challenge${rawMode === "daily" ? "" : ` in **${lang}**`}. Beat their score and post your link!`,
            footer: { text: "typer.codes • click below to start immediately" },
          },
        ],
        components: linkButtonRow([
          { label: "Start Challenge", url: challengeUrl },
          { label: "Leaderboard", url: `${siteUrl}/leaderboard` },
        ]),
      });
    }

    return reply({ content: "Unknown command.", ephemeral: true });
  } catch (err) {
    console.error("[api/discord/interactions] error:", err);
    return reply({ content: "Something went wrong querying typer.codes right now.", ephemeral: true });
  }
}
