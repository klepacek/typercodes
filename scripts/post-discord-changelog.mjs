import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CHANGELOG_PATH = path.resolve("src/lib/changelog.ts");
const SITE_URL = "https://typer.codes";
const ICON_URL = `${SITE_URL}/icon-512.png`;
const CHANGELOG_URL = `${SITE_URL}/changelog`;
const CHANGELOG_PING_ROLE_ID = (process.env.DISCORD_CHANGELOG_PING_ROLE_ID ?? "1586547587798802513").trim();

/**
 * Only ping @changelog pings for major/minor releases (x.0.0, x.y.0)
 * unless explicitly overridden by entry.ping or CLI flags (--ping / --no-ping).
 */
export function shouldPingChangelog(entry, cliOverride = undefined) {
  if (cliOverride === true || cliOverride === false) return cliOverride;
  if (typeof entry?.ping === "boolean") return entry.ping;
  const match = String(entry?.version ?? "").trim().match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (match) {
    return Number(match[3]) === 0;
  }
  return false;
}

function parseChangelogSource(source) {
  const marker = "export const CHANGELOG_ENTRIES";
  const idx = source.indexOf(marker);
  if (idx === -1) {
    throw new Error("Could not find CHANGELOG_ENTRIES in changelog.ts");
  }
  const eqIdx = source.indexOf("=", idx);
  if (eqIdx === -1) {
    throw new Error("Could not find array initializer for CHANGELOG_ENTRIES");
  }
  let body = source.slice(eqIdx + 1).trim();
  const appVerIdx = body.indexOf("export const APP_VERSION");
  if (appVerIdx !== -1) {
    body = body.slice(0, appVerIdx).trim();
  }
  // Remove trailing semicolon if present
  if (body.endsWith(";")) {
    body = body.slice(0, -1).trim();
  }
  // Evaluate pure literal array from the trusted repository file
  const entries = new Function(`return (${body});`)();
  if (!Array.isArray(entries)) {
    throw new Error("Parsed CHANGELOG_ENTRIES is not an array");
  }
  return entries;
}

const REPO_URL = "https://github.com/typercodes/typercodes";

function formatBullet(ch) {
  const prefix = ch.prefix || ch.kind;
  const sha = ch.commit ? ` ([\`${ch.commit}\`](${REPO_URL}/commit/${ch.commit}))` : "";
  return `• **${prefix}:** ${ch.text}${sha}`;
}

function packFieldLines(lines, limit = 1000) {
  const out = [];
  let len = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const addLen = line.length + (out.length > 0 ? 1 : 0);
    if (len + addLen > limit) {
      const remaining = lines.length - i;
      out.push(`• *+ ${remaining} more on typer.codes/changelog*`);
      break;
    }
    out.push(line);
    len += addLen;
  }
  return out.join("\n");
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function buildEmbed(entry) {
  const buckets = {
    feat: [],
    impr: [],
    fix: [],
    security: [],
    nerd: [],
  };

  for (const ch of entry.changes || []) {
    const line = formatBullet(ch);
    if (buckets[ch.kind]) buckets[ch.kind].push(line);
    else buckets.feat.push(line);
  }

  const sectionDefs = [
    ["feat", "✨ Features"],
    ["impr", "⚡ Improvements"],
    ["fix", "🔧 Fixes"],
    ["security", "🔒 Security"],
    ["nerd", "🤓 Nerd stuff"],
  ];

  const fields = [];
  for (const [kind, name] of sectionDefs) {
    if (buckets[kind].length > 0) {
      fields.push({
        name,
        value: packFieldLines(buckets[kind]),
        inline: false,
      });
    }
  }

  return {
    author: {
      name: "typer.codes · changelog",
      url: CHANGELOG_URL,
      icon_url: ICON_URL,
    },
    title: `${entry.version} · ${capitalize(entry.title)}`,
    url: CHANGELOG_URL,
    color: 0x58c9a5,
    fields,
    footer: {
      text: `Released ${entry.date} · typer.codes/changelog`,
    },
  };
}

async function postWebhook(webhookUrl, entry, isLast = false, cliOverride = undefined) {
  const payload = {
    username: "typer.codes changelog",
    avatar_url: ICON_URL,
    embeds: [buildEmbed(entry)],
  };
  const pingRole =
    isLast &&
    CHANGELOG_PING_ROLE_ID &&
    CHANGELOG_PING_ROLE_ID !== "off" &&
    shouldPingChangelog(entry, cliOverride);
  if (pingRole) {
    payload.content = `<@&${CHANGELOG_PING_ROLE_ID}> · **${entry.version}** is now live on typer.codes`;
    payload.allowed_mentions = { roles: [CHANGELOG_PING_ROLE_ID] };
  } else if (isLast) {
    payload.content = `**${entry.version}** is now live on typer.codes`;
    payload.allowed_mentions = { parse: [] };
  }
  if (isLast) {
    payload.components = [
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Full Changelog", url: CHANGELOG_URL },
          { type: 2, style: 5, label: "Open typer.codes", url: SITE_URL },
        ],
      },
    ];
  }
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Discord webhook failed HTTP ${res.status}: ${errText}`);
  }
  return { pingRole };
}

async function main() {
  const args = process.argv.slice(2);
  const cliPingOverride = args.includes("--ping")
    ? true
    : args.includes("--no-ping")
    ? false
    : undefined;
  const currentEntries = parseChangelogSource(fs.readFileSync(CHANGELOG_PATH, "utf8"));

  if (args.includes("--dump-json")) {
    const out = currentEntries.map((entry) => ({
      version: entry.version,
      date: entry.date,
      title: entry.title,
      shouldPing: shouldPingChangelog(entry, cliPingOverride),
      embed: buildEmbed(entry),
    }));
    process.stdout.write(JSON.stringify(out, null, 2));
    return;
  }

  if (args.includes("--dry-run")) {
    const latest = currentEntries[0];
    console.log(
      JSON.stringify(
        {
          shouldPing: shouldPingChangelog(latest, cliPingOverride),
          embeds: [buildEmbed(latest)],
        },
        null,
        2
      )
    );
    return;
  }

  const webhookUrl = (process.env.DISCORD_CHANGELOG_WEBHOOK_URL || "").trim();
  if (!webhookUrl) {
    console.log("DISCORD_CHANGELOG_WEBHOOK_URL not set — skipping Discord post.");
    return;
  }

  let toPost = [];
  const versionFlagIdx = args.indexOf("--version");
  if (versionFlagIdx !== -1 && args[versionFlagIdx + 1]) {
    const target = args[versionFlagIdx + 1].trim();
    const match = currentEntries.find((e) => e.version === target);
    if (!match) {
      throw new Error(`Version "${target}" not found in src/lib/changelog.ts`);
    }
    toPost = [match];
  } else if (args.includes("--auto")) {
    let prevSource = "";
    try {
      prevSource = execFileSync("git", ["show", "HEAD~1:src/lib/changelog.ts"], {
        encoding: "utf8",
      });
    } catch {
      console.log("No previous changelog revision found — skipping auto post.");
      return;
    }
    const prevEntries = parseChangelogSource(prevSource);
    const prevVersions = new Set(prevEntries.map((e) => e.version));
    toPost = currentEntries.filter((e) => !prevVersions.has(e.version)).reverse();
    if (toPost.length === 0) {
      console.log("No new changelog entries in this commit.");
      return;
    }
  } else {
    toPost = [currentEntries[0]];
  }

  for (let i = 0; i < toPost.length; i++) {
    const entry = toPost[i];
    const isLast = i === toPost.length - 1;
    const { pingRole } = await postWebhook(webhookUrl, entry, isLast, cliPingOverride);
    console.log(
      `Posted ${entry.version} to Discord changelog webhook (${pingRole ? "with @changelog pings" : "silent, no role ping"}).`
    );
    if (!isLast) {
      await new Promise((r) => setTimeout(r, 600));
    }
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
