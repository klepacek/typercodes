import { getDb, getLeaderboardChampionUserId, getSiteSettings } from "./db";
import { getEnvVar } from "./env";
import { isCreatorUsername } from "./gamification";

export const DISCORD_API = "https://discord.com/api/v10";
export const DISCORD_INVITE_URL = "https://discord.gg/tvscv9AXXz";

export const MANAGED_DISCORD_ROLES = [
  "Creator",
  "Partner",
  "#1 Champion",
  "Supporter",
  "OG",
  "150+ WPM",
  "120+ WPM",
  "100+ WPM",
  "80+ WPM",
  "60+ WPM",
] as const;

const ROLE_CACHE_TTL_MS = 5 * 60 * 1000;

const globalForDiscord = globalThis as typeof globalThis & {
  __typercodesDiscordRolesCache?: {
    guildId: string;
    map: Map<string, string>;
    expiresAt: number;
  };
};

export interface DiscordConfig {
  clientId: string;
  clientSecret: string;
  botToken: string;
  guildId: string;
}

export async function getDiscordConfig(): Promise<DiscordConfig> {
  const [clientId, clientSecret, botToken, guildId] = await Promise.all([
    getEnvVar("DISCORD_CLIENT_ID"),
    getEnvVar("DISCORD_CLIENT_SECRET"),
    getEnvVar("DISCORD_BOT_TOKEN"),
    getEnvVar("DISCORD_GUILD_ID"),
  ]);
  return {
    clientId: (clientId || "").trim(),
    clientSecret: (clientSecret || "").trim(),
    botToken: (botToken || "").trim(),
    guildId: (guildId || "").trim(),
  };
}

export function computeDesiredDiscordRoleNames(opts: {
  username: string;
  role: string;
  bestWpm: number;
  isChampion: boolean;
  supporters: string[];
  isOg?: boolean;
  isPartner?: boolean;
}): string[] {
  const desired: string[] = [];
  if (isCreatorUsername(opts.username) || opts.role === "admin") {
    desired.push("Creator");
  }
  if (opts.isPartner) {
    desired.push("Partner");
  }
  if (opts.isChampion) {
    desired.push("#1 Champion");
  }
  const lower = opts.username.trim().toLowerCase();
  if (opts.supporters.some((s) => s.trim().toLowerCase() === lower)) {
    desired.push("Supporter");
  }
  if (opts.isOg) {
    desired.push("OG");
  }
  if (opts.bestWpm >= 150) desired.push("150+ WPM");
  else if (opts.bestWpm >= 120) desired.push("120+ WPM");
  else if (opts.bestWpm >= 100) desired.push("100+ WPM");
  else if (opts.bestWpm >= 80) desired.push("80+ WPM");
  else if (opts.bestWpm >= 60) desired.push("60+ WPM");
  return desired;
}

function sameRoleSet(a: string[], b: string[]): boolean {
  const sa = Array.from(new Set(a)).sort();
  const sb = Array.from(new Set(b)).sort();
  if (sa.length !== sb.length) return false;
  for (let i = 0; i < sa.length; i++) {
    if (sa[i] !== sb[i]) return false;
  }
  return true;
}

async function discordFetch(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status === 429) {
    let waitMs = 1200;
    try {
      const body = (await res.clone().json()) as { retry_after?: number };
      if (typeof body.retry_after === "number" && body.retry_after > 0) {
        waitMs = Math.min(4000, Math.ceil(body.retry_after * 1000) + 150);
      }
    } catch {
      // ignore JSON parse errors
    }
    await new Promise((r) => setTimeout(r, waitMs));
    return fetch(url, init);
  }
  return res;
}

async function getGuildRoleMap(guildId: string, botToken: string): Promise<Map<string, string>> {
  const now = Date.now();
  const cached = globalForDiscord.__typercodesDiscordRolesCache;
  if (cached && cached.guildId === guildId && cached.expiresAt > now) {
    return cached.map;
  }
  const res = await discordFetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
    headers: {
      Authorization: `Bot ${botToken}`,
      "User-Agent": "typercodes-role-sync/1.0",
    },
  });
  if (!res.ok) {
    throw new Error(`Discord roles fetch failed: HTTP ${res.status}`);
  }
  const rows = (await res.json()) as Array<{ id: string; name: string }>;
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(r.name, r.id);
  }
  globalForDiscord.__typercodesDiscordRolesCache = {
    guildId,
    map,
    expiresAt: now + ROLE_CACHE_TTL_MS,
  };
  return map;
}

export interface DiscordSyncResult {
  ok: boolean;
  synced: boolean;
  inGuild: boolean;
  unchanged?: boolean;
  roles: string[];
  syncedAt?: string;
  reason?: string;
}

export interface DiscordBulkSyncResult {
  ok: boolean;
  checked: number;
  updated: number;
  unchanged: number;
  notInGuild: number;
  failed: number;
  reason?: string;
}

export async function syncUserDiscordRoles(
  userId: string,
  opts?: { accessToken?: string }
): Promise<DiscordSyncResult> {
  const cfg = await getDiscordConfig();
  if (!cfg.botToken || !cfg.guildId) {
    return { ok: false, synced: false, inGuild: false, roles: [], reason: "unconfigured" };
  }

  const db = await getDb();
  const [userRow, bestRow, champId, settings] = await Promise.all([
    db.first<{
      id: string;
      username: string;
      role: string;
      is_og: number;
      is_partner: number;
      is_banned: number;
      discord_id: string;
    }>(
      "SELECT id, username, role, is_og, is_partner, is_banned, discord_id FROM users WHERE id = ? LIMIT 1",
      [userId]
    ),
    db.first<{ best_wpm: number | null }>(
      `SELECT MAX(wpm) AS best_wpm
       FROM test_results
       WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')`,
      [userId]
    ),
    getLeaderboardChampionUserId().catch(() => null),
    getSiteSettings(),
  ]);

  if (!userRow || !userRow.discord_id) {
    return { ok: false, synced: false, inGuild: false, roles: [], reason: "not_linked" };
  }

  const discordId = String(userRow.discord_id);
  const bestWpm = userRow.is_banned ? 0 : Number(bestRow?.best_wpm ?? 0);
  const isChampion = !userRow.is_banned && Boolean(champId && champId === userRow.id);
  const desiredNames = userRow.is_banned
    ? []
    : computeDesiredDiscordRoleNames({
        username: String(userRow.username),
        role: String(userRow.role),
        bestWpm,
        isChampion,
        supporters: settings.supporters ?? [],
        isOg: Boolean(userRow.is_og),
        isPartner: Boolean(userRow.is_partner),
      });

  const roleMap = await getGuildRoleMap(cfg.guildId, cfg.botToken);
  const managedIdSet = new Set<string>();
  for (const name of MANAGED_DISCORD_ROLES) {
    const rid = roleMap.get(name);
    if (rid) managedIdSet.add(rid);
  }
  const desiredIds = desiredNames
    .map((name) => roleMap.get(name))
    .filter((id): id is string => Boolean(id));

  const headers: Record<string, string> = {
    Authorization: `Bot ${cfg.botToken}`,
    "Content-Type": "application/json",
    "User-Agent": "typercodes-role-sync/1.0",
  };

  const memberRes = await discordFetch(`${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`, {
    headers: {
      Authorization: `Bot ${cfg.botToken}`,
      "User-Agent": "typercodes-role-sync/1.0",
    },
  });

  if (memberRes.status === 404) {
    if (opts?.accessToken) {
      const joinRes = await discordFetch(`${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          access_token: opts.accessToken,
          roles: desiredIds,
        }),
      });
      if (joinRes.ok || joinRes.status === 201 || joinRes.status === 204) {
        const syncedAt = new Date().toISOString();
        await db.run("UPDATE users SET discord_roles_synced_at = ? WHERE id = ?", [syncedAt, userId]);
        return { ok: true, synced: true, inGuild: true, roles: desiredNames, syncedAt };
      }
      console.error("[discord] join member failed:", joinRes.status, await joinRes.text().catch(() => ""));
    }
    return { ok: true, synced: false, inGuild: false, roles: desiredNames, reason: "not_in_guild" };
  }

  if (!memberRes.ok) {
    const text = await memberRes.text().catch(() => "");
    console.error("[discord] get member failed:", memberRes.status, text);
    return { ok: false, synced: false, inGuild: false, roles: desiredNames, reason: "api_error" };
  }

  const member = (await memberRes.json()) as { roles?: string[] };
  const currentRoles = member.roles ?? [];
  const keptRoles = currentRoles.filter((rid) => !managedIdSet.has(rid));
  const nextRoles = Array.from(new Set([...keptRoles, ...desiredIds]));

  if (sameRoleSet(currentRoles, nextRoles)) {
    const syncedAt = new Date().toISOString();
    await db.run("UPDATE users SET discord_roles_synced_at = ? WHERE id = ?", [syncedAt, userId]);
    return { ok: true, synced: true, inGuild: true, unchanged: true, roles: desiredNames, syncedAt };
  }

  const patchRes = await discordFetch(`${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ roles: nextRoles }),
  });

  if (!patchRes.ok) {
    const text = await patchRes.text().catch(() => "");
    console.error("[discord] patch member roles failed:", patchRes.status, text);
    return { ok: false, synced: false, inGuild: true, roles: desiredNames, reason: "patch_failed" };
  }

  const syncedAt = new Date().toISOString();
  await db.run("UPDATE users SET discord_roles_synced_at = ? WHERE id = ?", [syncedAt, userId]);
  return { ok: true, synced: true, inGuild: true, unchanged: false, roles: desiredNames, syncedAt };
}

export async function syncAllLinkedDiscordRoles(): Promise<DiscordBulkSyncResult> {
  const cfg = await getDiscordConfig();
  if (!cfg.botToken || !cfg.guildId) {
    return {
      ok: false,
      checked: 0,
      updated: 0,
      unchanged: 0,
      notInGuild: 0,
      failed: 0,
      reason: "unconfigured",
    };
  }

  const db = await getDb();
  const [linkedUsers, champId, settings, roleMap] = await Promise.all([
    db.all<{
      id: string;
      username: string;
      role: string;
      is_og: number;
      is_partner: number;
      is_banned: number;
      discord_id: string;
      best_wpm: number | null;
    }>(
      `SELECT u.id, u.username, u.role, u.is_og, u.is_partner, u.is_banned, u.discord_id,
              MAX(r.wpm) AS best_wpm
       FROM users u
       LEFT JOIN test_results r
         ON r.user_id = u.id
        AND r.is_flagged = 0
        AND r.mode NOT IN ('custom', 'zen')
       WHERE u.discord_id != ''
       GROUP BY u.id`
    ),
    getLeaderboardChampionUserId().catch(() => null),
    getSiteSettings(),
    getGuildRoleMap(cfg.guildId, cfg.botToken),
  ]);

  const managedIdSet = new Set<string>();
  for (const name of MANAGED_DISCORD_ROLES) {
    const rid = roleMap.get(name);
    if (rid) managedIdSet.add(rid);
  }

  const authHeaders = {
    Authorization: `Bot ${cfg.botToken}`,
    "User-Agent": "typercodes-role-sync/1.0",
  };
  const patchHeaders = {
    ...authHeaders,
    "Content-Type": "application/json",
  };

  let updated = 0;
  let unchanged = 0;
  let notInGuild = 0;
  let failed = 0;

  for (let i = 0; i < linkedUsers.length; i++) {
    const u = linkedUsers[i]!;
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 120));
    }

    const discordId = String(u.discord_id);
    const bestWpm = u.is_banned ? 0 : Number(u.best_wpm ?? 0);
    const isChampion = !u.is_banned && Boolean(champId && champId === u.id);
    const desiredNames = u.is_banned
      ? []
      : computeDesiredDiscordRoleNames({
          username: String(u.username),
          role: String(u.role),
          bestWpm,
          isChampion,
          supporters: settings.supporters ?? [],
          isOg: Boolean(u.is_og),
          isPartner: Boolean(u.is_partner),
        });
    const desiredIds = desiredNames
      .map((name) => roleMap.get(name))
      .filter((id): id is string => Boolean(id));

    try {
      const memberRes = await discordFetch(
        `${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`,
        { headers: authHeaders }
      );
      if (memberRes.status === 404) {
        notInGuild += 1;
        continue;
      }
      if (!memberRes.ok) {
        failed += 1;
        continue;
      }
      const member = (await memberRes.json()) as { roles?: string[] };
      const currentRoles = member.roles ?? [];
      const keptRoles = currentRoles.filter((rid) => !managedIdSet.has(rid));
      const nextRoles = Array.from(new Set([...keptRoles, ...desiredIds]));

      if (sameRoleSet(currentRoles, nextRoles)) {
        unchanged += 1;
        continue;
      }

      const patchRes = await discordFetch(
        `${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`,
        {
          method: "PATCH",
          headers: patchHeaders,
          body: JSON.stringify({ roles: nextRoles }),
        }
      );
      if (!patchRes.ok) {
        failed += 1;
        continue;
      }
      await db.run("UPDATE users SET discord_roles_synced_at = ? WHERE id = ?", [
        new Date().toISOString(),
        u.id,
      ]);
      updated += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    ok: true,
    checked: linkedUsers.length,
    updated,
    unchanged,
    notInGuild,
    failed,
  };
}

export async function clearUserDiscordManagedRoles(discordId: string): Promise<void> {
  if (!discordId) return;
  try {
    const cfg = await getDiscordConfig();
    if (!cfg.botToken || !cfg.guildId) return;
    const roleMap = await getGuildRoleMap(cfg.guildId, cfg.botToken);
    const managedIdSet = new Set<string>();
    for (const name of MANAGED_DISCORD_ROLES) {
      const rid = roleMap.get(name);
      if (rid) managedIdSet.add(rid);
    }
    if (managedIdSet.size === 0) return;

    const memberRes = await discordFetch(`${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`, {
      headers: {
        Authorization: `Bot ${cfg.botToken}`,
        "User-Agent": "typercodes-role-sync/1.0",
      },
    });
    if (!memberRes.ok) return;
    const member = (await memberRes.json()) as { roles?: string[] };
    const nextRoles = (member.roles ?? []).filter((rid) => !managedIdSet.has(rid));
    await discordFetch(`${DISCORD_API}/guilds/${cfg.guildId}/members/${discordId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bot ${cfg.botToken}`,
        "Content-Type": "application/json",
        "User-Agent": "typercodes-role-sync/1.0",
      },
      body: JSON.stringify({ roles: nextRoles }),
    });
  } catch (err) {
    console.error("[discord] clearUserDiscordManagedRoles failed:", err);
  }
}
