import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache, parsePrivacy, parseProfileStyle, parseTroll } from "@/lib/db";
import { ACTIVE_WINDOW_MS } from "@/lib/activity";
import { syncUserDiscordRoles } from "@/lib/discord";
import { generateToken, hashPassword, newId, sha256 } from "@/lib/auth/crypto";
import { invalidateSessionCache, logAdminAction, requireAdmin } from "@/lib/auth/session";
import {
  ALL_ACHIEVEMENT_DEFS,
  getNextTierId,
  isCreatorUsername,
  isValidTierId,
  isWithinOgAutoGrantWindow,
  parseIdList,
  resolveTypingTier,
} from "@/lib/gamification";
import { isValidLanguage } from "@/lib/languages";
import { normalizeLeaderboardOverride, rankedResultsSql, type LeaderboardOverride } from "@/lib/scoring";
import { clearUserNotificationsByAdmin, createUserNotification } from "@/lib/notifications";
import {
  isValidEmail,
  validateAvatarDataUrl,
  validateBio,
  validateUsername,
} from "@/lib/moderation/contentFilter";
import {
  DEFAULT_PREFERENCES,
  type ProfileCustomization,
  type ProfilePrivacy,
} from "@/lib/types";

const VALID_ACH_IDS = new Set(ALL_ACHIEVEMENT_DEFS.map((a) => a.id));

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const filter = url.searchParams.get("filter") || "all";
  const exactId = (url.searchParams.get("id") || "").trim();
  const exactUsername = (url.searchParams.get("username") || "").trim();
  const db = await getDb();

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (exactId) {
    where.push("u.id = ?");
    params.push(exactId);
  }
  if (exactUsername) {
    where.push("u.username = ?");
    params.push(exactUsername);
  }
  if (q) {
    where.push("(u.username LIKE ? OR u.email LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (filter === "banned") {
    where.push("u.is_banned = 1");
  } else if (filter === "active") {
    where.push("u.is_banned = 0");
  } else if (filter === "online") {
    where.push("u.last_active_at >= ?");
    params.push(new Date(Date.now() - ACTIVE_WINDOW_MS).toISOString());
  } else if (filter === "admins") {
    where.push("u.role = 'admin'");
  } else if (filter === "og") {
    where.push("u.is_og = 1");
  } else if (filter === "partners") {
    where.push("u.is_partner = 1");
  } else if (filter === "shadowbanned") {
    where.push("COALESCE(u.is_shadowbanned, 0) = 1");
  } else if (filter === "lb_included") {
    where.push("COALESCE(u.leaderboard_override, 'auto') = 'include'");
  } else if (filter === "lb_excluded") {
    where.push("COALESCE(u.leaderboard_override, 'auto') = 'exclude'");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const now = new Date().toISOString();

  const rows = await db.all<Record<string, unknown>>(
    `SELECT u.id, u.username, u.email, u.role, u.is_og, u.is_partner, u.is_banned, COALESCE(u.is_shadowbanned, 0) AS is_shadowbanned,
            COALESCE(u.leaderboard_override, 'auto') AS leaderboard_override,
            u.ban_reason, u.custom_tag,
            u.bio, u.avatar_url, u.github_handle, u.level_override, u.troll_json,
            u.granted_achievements_json, u.revoked_achievements_json,
            u.streak_current, u.streak_longest, u.streak_last_day,
            u.discord_id, u.discord_username, u.discord_roles_synced_at,
            u.privacy_json, u.profile_style_json, u.totp_enabled,
            COALESCE(b.data_url, '') AS banner_url,
            u.created_at, u.last_login_at, u.last_active_at,
            COUNT(DISTINCT r.id) as test_count,
            SUM(CASE WHEN r.is_flagged = 1 THEN 1 ELSE 0 END) as flagged_count,
            COALESCE(MAX(CASE WHEN ${rankedResultsSql("r")} THEN r.wpm ELSE 0 END), 0) as best_wpm,
            (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) as active_sessions,
            (SELECT COUNT(*) FROM user_notifications n WHERE n.user_id = u.id) as message_count
     FROM users u
     LEFT JOIN test_results r ON r.user_id = u.id
     LEFT JOIN user_banners b ON b.user_id = u.id
     ${whereSql}
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT 150`,
    [now, ...params]
  );

  return NextResponse.json({
    users: rows.map((u) => ({
      id: String(u.id),
      username: String(u.username),
      email: String(u.email),
      role: u.role === "admin" ? "admin" : "user",
      isOg: Boolean(u.is_og),
      isPartner: Boolean(u.is_partner),
      isBanned: Boolean(u.is_banned),
      isShadowbanned: Boolean(u.is_shadowbanned),
      leaderboardOverride: normalizeLeaderboardOverride(u.leaderboard_override),
      banReason: String(u.ban_reason ?? ""),
      customTag: String(u.custom_tag ?? ""),
      bio: String(u.bio ?? ""),
      avatarUrl: String(u.avatar_url ?? ""),
      bannerUrl: String(u.banner_url ?? ""),
      githubHandle: String(u.github_handle ?? ""),
      levelOverride: String(u.level_override ?? ""),
      grantedAchievements: parseIdList(u.granted_achievements_json),
      revokedAchievements: parseIdList(u.revoked_achievements_json),
      streakCurrent: Number(u.streak_current ?? 0),
      streakLongest: Number(u.streak_longest ?? 0),
      streakLastDay: String(u.streak_last_day ?? ""),
      discordId: String(u.discord_id ?? ""),
      discordUsername: String(u.discord_username ?? ""),
      discordRolesSyncedAt: String(u.discord_roles_synced_at ?? ""),
      privacy: parsePrivacy(typeof u.privacy_json === "string" ? u.privacy_json : null),
      customization: parseProfileStyle(
        typeof u.profile_style_json === "string" ? u.profile_style_json : null
      ),
      totpEnabled: Boolean(u.totp_enabled),
      testCount: Number(u.test_count ?? 0),
      flaggedCount: Number(u.flagged_count ?? 0),
      bestWpm: Number(u.best_wpm ?? 0),
      activeSessions: Number(u.active_sessions ?? 0),
      messageCount: Number(u.message_count ?? 0),
      hasTroll: Boolean(parseTroll(typeof u.troll_json === "string" ? u.troll_json : null)),
      createdAt: String(u.created_at),
      lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
      lastActiveAt: u.last_active_at ? String(u.last_active_at) : null,
    })),
  });
  } catch (err) {
    console.error("[api/admin/users] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    username?: string;
    email?: string;
    password?: string;
    role?: "user" | "admin";
    isOg?: boolean;
    customTag?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role: "user" | "admin" = body.role === "admin" ? "admin" : "user";
  const isOg =
    typeof body.isOg === "boolean"
      ? body.isOg
        ? 1
        : 0
      : isWithinOgAutoGrantWindow()
      ? 1
      : 0;
  const customTag = typeof body.customTag === "string" ? body.customTag.trim().slice(0, 24) : "";

  const nameCheck = validateUsername(username);
  if (!nameCheck.ok) {
    return NextResponse.json({ error: nameCheck.error }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.first<{ id: string }>(
    "SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1",
    [username, email]
  );
  if (existing) {
    return NextResponse.json({ error: "Username or email already exists." }, { status: 409 });
  }

  const id = newId();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  await db.run(
    `INSERT INTO users (id, username, email, password_hash, role, is_og, custom_tag, preferences_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, username, email, passwordHash, role, isOg, customTag, JSON.stringify(DEFAULT_PREFERENCES), now]
  );

  await logAdminAction(auth.user.id, "user.create", "user", id, {
    username,
    role,
    isOg: Boolean(isOg),
    customTag,
  });
  return NextResponse.json({ ok: true, id, username, email, role, isOg: Boolean(isOg) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    id?: string;
    ids?: string[];
    bulkAction?:
      | "ban"
      | "unban"
      | "kick_sessions"
      | "clear_trolls"
      | "lb_include"
      | "lb_exclude"
      | "lb_auto";
    role?: "user" | "admin";
    isOg?: boolean;
    isPartner?: boolean;
    isBanned?: boolean;
    isShadowbanned?: boolean;
    leaderboardOverride?: LeaderboardOverride;
    banReason?: string;
    customTag?: string;
    bio?: string;
    githubHandle?: string;
    avatarUrl?: string;
    newUsername?: string;
    newEmail?: string;
    newPassword?: string;
    bannerUrl?: string;
    streakCurrent?: number;
    streakLongest?: number;
    streakLastDay?: string;
    privacy?: Partial<ProfilePrivacy>;
    customization?: Partial<ProfileCustomization>;
    language?: string;
    levelOverride?: string;
    achievementId?: string;
    action?:
      | "kick_sessions"
      | "clear_profile"
      | "clear_banner"
      | "reset_appearance"
      | "reset_privacy"
      | "reset_streak"
      | "unlink_discord"
      | "sync_discord"
      | "wipe_scores"
      | "wipe_flagged_scores"
      | "wipe_language_scores"
      | "grant_achievement"
      | "revoke_achievement"
      | "grant_all_achievements"
      | "clear_achievements"
      | "reset_preferences"
      | "disable_mfa"
      | "clear_messages"
      | "level_up"
      | "generate_reset_link";
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();

  // Bulk moderation actions across multiple users
  if (body.bulkAction && Array.isArray(body.ids) && body.ids.length > 0) {
    const safeIds = body.ids.filter((x) => typeof x === "string" && x.length > 0).slice(0, 100);
    let affected = 0;
    for (const uid of safeIds) {
      const row = await db.first<{ id: string; username: string; role: string }>(
        "SELECT id, username, role FROM users WHERE id = ?",
        [uid]
      );
      if (!row) continue;
      if (body.bulkAction === "ban") {
        if (row.id === auth.user.id || isCreatorUsername(row.username) || row.role === "admin") continue;
        await db.run("UPDATE users SET is_banned = 1, ban_reason = 'bulk ban by admin' WHERE id = ?", [uid]);
        await db.run("DELETE FROM sessions WHERE user_id = ?", [uid]);
        invalidateSessionCache(uid);
        invalidateChampionCache();
        await Promise.race([
          syncUserDiscordRoles(uid).catch(() => {}),
          new Promise((r) => setTimeout(r, 2500)),
        ]);
        affected++;
      } else if (body.bulkAction === "unban") {
        await db.run("UPDATE users SET is_banned = 0, ban_reason = '' WHERE id = ?", [uid]);
        invalidateSessionCache(uid);
        invalidateChampionCache();
        await Promise.race([
          syncUserDiscordRoles(uid).catch(() => {}),
          new Promise((r) => setTimeout(r, 2500)),
        ]);
        affected++;
      } else if (body.bulkAction === "kick_sessions") {
        if (row.id === auth.user.id) continue;
        await db.run("DELETE FROM sessions WHERE user_id = ?", [uid]);
        invalidateSessionCache(uid);
        affected++;
      } else if (body.bulkAction === "clear_trolls") {
        await db.run("UPDATE users SET troll_json = '{}' WHERE id = ?", [uid]);
        invalidateSessionCache(uid);
        affected++;
      } else if (
        body.bulkAction === "lb_include" ||
        body.bulkAction === "lb_exclude" ||
        body.bulkAction === "lb_auto"
      ) {
        const nextOv: LeaderboardOverride =
          body.bulkAction === "lb_include"
            ? "include"
            : body.bulkAction === "lb_exclude"
            ? "exclude"
            : "auto";
        await db.run("UPDATE users SET leaderboard_override = ? WHERE id = ?", [nextOv, uid]);
        invalidateChampionCache();
        affected++;
      }
    }
    await logAdminAction(auth.user.id, `user.bulk_${body.bulkAction}`, "user", null, { affected });
    return NextResponse.json({ ok: true, affected });
  }

  const targetId = body.id ?? "";
  if (!targetId) return NextResponse.json({ error: "User id required" }, { status: 400 });

  const target = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [targetId]);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const targetName = String(target.username);
  const isProtected = targetId === auth.user.id || isCreatorUsername(targetName);

  // Instant moderation / progression actions
  if (body.action === "kick_sessions") {
    const res = await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.kick_sessions", "user", targetId, {
      username: targetName,
      revoked: res.changes,
    });
    return NextResponse.json({ ok: true, revoked: res.changes });
  }

  if (body.action === "clear_profile") {
    await db.run("UPDATE users SET bio = '', avatar_url = '' WHERE id = ?", [targetId]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.clear_profile", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "wipe_scores") {
    await db
      .run(
        "DELETE FROM result_replays WHERE result_id IN (SELECT id FROM test_results WHERE user_id = ?)",
        [targetId]
      )
      .catch(() => undefined);
    const res = await db.run("DELETE FROM test_results WHERE user_id = ?", [targetId]);
    invalidateChampionCache();
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    await logAdminAction(auth.user.id, "user.wipe_scores", "user", targetId, {
      username: targetName,
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  }

  if (body.action === "clear_banner") {
    await db.run("DELETE FROM user_banners WHERE user_id = ?", [targetId]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.clear_banner", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reset_appearance") {
    await db.run("DELETE FROM user_banners WHERE user_id = ?", [targetId]);
    await db.run("UPDATE users SET profile_style_json = '{}' WHERE id = ?", [targetId]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.reset_appearance", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reset_privacy") {
    await db.run("UPDATE users SET privacy_json = '{}' WHERE id = ?", [targetId]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.reset_privacy", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reset_streak") {
    await db.run(
      "UPDATE users SET streak_current = 0, streak_longest = 0, streak_last_day = '' WHERE id = ?",
      [targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.reset_streak", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "unlink_discord") {
    await db.run(
      "UPDATE users SET discord_id = '', discord_username = '', discord_linked_at = '', discord_roles_synced_at = '' WHERE id = ?",
      [targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.unlink_discord", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "sync_discord") {
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    const refreshed = await db.first<{ discord_roles_synced_at: string }>(
      "SELECT discord_roles_synced_at FROM users WHERE id = ? LIMIT 1",
      [targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.sync_discord", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({
      ok: true,
      discordRolesSyncedAt: String(refreshed?.discord_roles_synced_at ?? ""),
    });
  }

  if (body.action === "wipe_flagged_scores") {
    await db
      .run(
        "DELETE FROM result_replays WHERE result_id IN (SELECT id FROM test_results WHERE user_id = ? AND is_flagged = 1)",
        [targetId]
      )
      .catch(() => undefined);
    const res = await db.run(
      "DELETE FROM test_results WHERE user_id = ? AND is_flagged = 1",
      [targetId]
    );
    invalidateChampionCache();
    await logAdminAction(auth.user.id, "user.wipe_flagged_scores", "user", targetId, {
      username: targetName,
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  }

  if (body.action === "wipe_language_scores") {
    const lang = typeof body.language === "string" ? body.language.trim().toLowerCase() : "";
    if (!isValidLanguage(lang)) {
      return NextResponse.json({ error: "Invalid language id" }, { status: 400 });
    }
    await db
      .run(
        "DELETE FROM result_replays WHERE result_id IN (SELECT id FROM test_results WHERE user_id = ? AND language = ?)",
        [targetId, lang]
      )
      .catch(() => undefined);
    const res = await db.run(
      "DELETE FROM test_results WHERE user_id = ? AND language = ?",
      [targetId, lang]
    );
    invalidateChampionCache();
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    await logAdminAction(auth.user.id, "user.wipe_language_scores", "user", targetId, {
      username: targetName,
      language: lang,
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes, language: lang });
  }

  if (body.action === "grant_all_achievements") {
    const allIds = ALL_ACHIEVEMENT_DEFS.map((a) => a.id);
    await db.run(
      "UPDATE users SET granted_achievements_json = ?, revoked_achievements_json = '[]' WHERE id = ?",
      [JSON.stringify(allIds), targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.grant_all_achievements", "user", targetId, {
      username: targetName,
      count: allIds.length,
    });
    return NextResponse.json({
      ok: true,
      grantedAchievements: allIds,
      revokedAchievements: [],
    });
  }

  if (body.action === "clear_achievements") {
    await db.run(
      "UPDATE users SET granted_achievements_json = '[]', revoked_achievements_json = '[]' WHERE id = ?",
      [targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.clear_achievements", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({
      ok: true,
      grantedAchievements: [],
      revokedAchievements: [],
    });
  }

  if (body.action === "reset_preferences") {
    await db.run("UPDATE users SET preferences_json = ? WHERE id = ?", [
      JSON.stringify(DEFAULT_PREFERENCES),
      targetId,
    ]);
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.reset_preferences", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "disable_mfa") {
    if (isCreatorUsername(targetName) && targetId !== auth.user.id) {
      return NextResponse.json(
        { error: "Cannot disable MFA on the creator account" },
        { status: 400 }
      );
    }
    await db.run(
      "UPDATE users SET totp_enabled = 0, totp_secret = '', totp_recovery_hashes_json = '[]' WHERE id = ?",
      [targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, "user.disable_mfa", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "clear_messages") {
    const deleted = await clearUserNotificationsByAdmin(targetId);
    await logAdminAction(auth.user.id, "user.clear_messages", "user", targetId, {
      username: targetName,
      deleted,
    });
    return NextResponse.json({ ok: true, deleted });
  }

  if (body.action === "grant_achievement" || body.action === "revoke_achievement") {
    const achId = typeof body.achievementId === "string" ? body.achievementId.trim() : "";
    if (!VALID_ACH_IDS.has(achId)) {
      return NextResponse.json({ error: "Unknown achievement id" }, { status: 400 });
    }
    const granted = new Set(parseIdList(target.granted_achievements_json));
    const revoked = new Set(parseIdList(target.revoked_achievements_json));

    if (body.action === "grant_achievement") {
      granted.add(achId);
      revoked.delete(achId);
    } else {
      revoked.add(achId);
      granted.delete(achId);
    }

    const grantedArr = Array.from(granted);
    const revokedArr = Array.from(revoked);
    await db.run(
      "UPDATE users SET granted_achievements_json = ?, revoked_achievements_json = ? WHERE id = ?",
      [JSON.stringify(grantedArr), JSON.stringify(revokedArr), targetId]
    );
    invalidateSessionCache(targetId);
    await logAdminAction(auth.user.id, `user.${body.action}`, "user", targetId, {
      username: targetName,
      achievementId: achId,
    });
    return NextResponse.json({
      ok: true,
      grantedAchievements: grantedArr,
      revokedAchievements: revokedArr,
    });
  }

  if (body.action === "level_up") {
    const bestRow = await db.first<{ best_wpm: number }>(
      `SELECT COALESCE(MAX(wpm), 0) as best_wpm FROM test_results WHERE user_id = ? AND ${rankedResultsSql()}`,
      [targetId]
    );
    const bestWpm = Number(bestRow?.best_wpm ?? 0);
    const current = resolveTypingTier(bestWpm, String(target.level_override ?? ""));
    const nextId = getNextTierId(current.id) ?? current.id;
    await db.run("UPDATE users SET level_override = ? WHERE id = ?", [nextId, targetId]);
    invalidateSessionCache(targetId);
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    await logAdminAction(auth.user.id, "user.level_up", "user", targetId, {
      username: targetName,
      from: current.id,
      to: nextId,
    });
    return NextResponse.json({ ok: true, levelOverride: nextId });
  }

  if (body.action === "generate_reset_link") {
    if (Number(target.is_banned)) {
      return NextResponse.json({ error: "Cannot generate a reset link for a banned user" }, { status: 400 });
    }
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    await db.run("DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL", [targetId]);
    const token = generateToken(32);
    const tokenHash = await sha256(token);
    await db.run(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [newId(), targetId, tokenHash, expiresAt.toISOString(), now.toISOString()]
    );
    await logAdminAction(auth.user.id, "user.generate_reset_link", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({
      ok: true,
      resetPath: `/reset-password?token=${encodeURIComponent(token)}`,
    });
  }

  // Guard self / creator against destructive state edits
  if (isProtected && body.role === "user") {
    return NextResponse.json({ error: "Cannot demote yourself or the creator account" }, { status: 400 });
  }
  if (isProtected && body.isBanned === true) {
    return NextResponse.json({ error: "Cannot ban yourself or the creator account" }, { status: 400 });
  }
  if (isProtected && body.isShadowbanned === true) {
    return NextResponse.json({ error: "Cannot shadowban yourself or the creator account" }, { status: 400 });
  }

  const nextRole =
    body.role === "admin" || body.role === "user" ? body.role : String(target.role);
  const nextIsOg =
    typeof body.isOg === "boolean" ? (body.isOg ? 1 : 0) : Number(target.is_og ?? 0);
  const nextIsPartner =
    typeof body.isPartner === "boolean"
      ? body.isPartner
        ? 1
        : 0
      : Number(target.is_partner ?? 0);
  const prevIsPartner = Number(target.is_partner ?? 0);
  const nextShadowbanned =
    typeof body.isShadowbanned === "boolean"
      ? body.isShadowbanned
        ? 1
        : 0
      : Number(target.is_shadowbanned ?? 0);
  const prevLbOverride = normalizeLeaderboardOverride(target.leaderboard_override);
  const nextLbOverride: LeaderboardOverride =
    body.leaderboardOverride === "auto" ||
    body.leaderboardOverride === "include" ||
    body.leaderboardOverride === "exclude"
      ? body.leaderboardOverride
      : prevLbOverride;
  const nextBanned =
    typeof body.isBanned === "boolean" ? (body.isBanned ? 1 : 0) : Number(target.is_banned);
  const nextBanReason =
    nextBanned === 0
      ? ""
      : typeof body.banReason === "string"
      ? body.banReason.trim().slice(0, 180)
      : String(target.ban_reason ?? "");
  const nextCustomTag =
    typeof body.customTag === "string"
      ? body.customTag.trim().slice(0, 24)
      : String(target.custom_tag ?? "");

  let nextBio = String(target.bio ?? "");
  if (typeof body.bio === "string") {
    const bioTrimmed = body.bio.trim().slice(0, 220);
    const bioCheck = validateBio(bioTrimmed);
    if (!bioCheck.ok) {
      return NextResponse.json({ error: bioCheck.error }, { status: 400 });
    }
    nextBio = bioTrimmed;
  }

  let nextGithub = String(target.github_handle ?? "");
  if (typeof body.githubHandle === "string") {
    const cleaned = body.githubHandle.trim().replace(/^@/, "").slice(0, 39);
    if (cleaned && !/^[a-zA-Z0-9-]{1,39}$/.test(cleaned)) {
      return NextResponse.json({ error: "Invalid GitHub username format" }, { status: 400 });
    }
    nextGithub = cleaned;
  }

  let nextAvatar = String(target.avatar_url ?? "");
  if (typeof body.avatarUrl === "string") {
    if (!validateAvatarDataUrl(body.avatarUrl)) {
      return NextResponse.json({ error: "Invalid avatar image" }, { status: 400 });
    }
    nextAvatar = body.avatarUrl;
  }

  let nextLevelOverride = String(target.level_override ?? "");
  if (typeof body.levelOverride === "string") {
    const candidate = body.levelOverride.trim().toLowerCase();
    if (candidate !== "" && !isValidTierId(candidate)) {
      return NextResponse.json({ error: "Invalid typing rank override" }, { status: 400 });
    }
    nextLevelOverride = candidate;
  }

  let nextUsername = targetName;
  if (typeof body.newUsername === "string" && body.newUsername.trim() && body.newUsername.trim() !== targetName) {
    const candidate = body.newUsername.trim();
    const check = validateUsername(candidate, { allowReserved: true });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    const conflict = await db.first<{ id: string }>(
      "SELECT id FROM users WHERE username = ? AND id != ? LIMIT 1",
      [candidate, targetId]
    );
    if (conflict) {
      return NextResponse.json({ error: "That username is already taken" }, { status: 409 });
    }
    nextUsername = candidate;
  }

  let nextEmail = String(target.email ?? "");
  if (typeof body.newEmail === "string" && body.newEmail.trim()) {
    const candidateEmail = body.newEmail.trim().toLowerCase();
    if (!isValidEmail(candidateEmail)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    if (candidateEmail !== nextEmail.toLowerCase()) {
      const emailConflict = await db.first<{ id: string }>(
        "SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1",
        [candidateEmail, targetId]
      );
      if (emailConflict) {
        return NextResponse.json({ error: "That email is already taken" }, { status: 409 });
      }
      nextEmail = candidateEmail;
    }
  }

  const nextStreakCurrent =
    typeof body.streakCurrent === "number" && Number.isFinite(body.streakCurrent)
      ? Math.max(0, Math.min(36500, Math.floor(body.streakCurrent)))
      : Number(target.streak_current ?? 0);
  const nextStreakLongest =
    typeof body.streakLongest === "number" && Number.isFinite(body.streakLongest)
      ? Math.max(0, Math.min(36500, Math.floor(body.streakLongest)))
      : Number(target.streak_longest ?? 0);
  let nextStreakLastDay = String(target.streak_last_day ?? "");
  if (typeof body.streakLastDay === "string") {
    const d = body.streakLastDay.trim();
    if (d !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      return NextResponse.json({ error: "Streak last day must be YYYY-MM-DD or empty" }, { status: 400 });
    }
    nextStreakLastDay = d;
  }

  const currentPrivacy = parsePrivacy(
    typeof target.privacy_json === "string" ? target.privacy_json : null
  );
  const nextPrivacy: ProfilePrivacy = body.privacy
    ? {
        isPrivate:
          typeof body.privacy.isPrivate === "boolean"
            ? body.privacy.isPrivate
            : currentPrivacy.isPrivate,
        showStats:
          typeof body.privacy.showStats === "boolean"
            ? body.privacy.showStats
            : currentPrivacy.showStats,
        showActivity:
          typeof body.privacy.showActivity === "boolean"
            ? body.privacy.showActivity
            : currentPrivacy.showActivity,
        showAchievements:
          typeof body.privacy.showAchievements === "boolean"
            ? body.privacy.showAchievements
            : currentPrivacy.showAchievements,
        showGithub:
          typeof body.privacy.showGithub === "boolean"
            ? body.privacy.showGithub
            : currentPrivacy.showGithub,
        showOnLeaderboard:
          typeof body.privacy.showOnLeaderboard === "boolean"
            ? body.privacy.showOnLeaderboard
            : currentPrivacy.showOnLeaderboard,
        showOgTag:
          typeof body.privacy.showOgTag === "boolean"
            ? body.privacy.showOgTag
            : currentPrivacy.showOgTag,
      }
    : currentPrivacy;

  const currentStyle = parseProfileStyle(
    typeof target.profile_style_json === "string" ? target.profile_style_json : null
  );
  const nextStyle: ProfileCustomization = body.customization
    ? parseProfileStyle(
        JSON.stringify({
          ...currentStyle,
          ...body.customization,
        })
      )
    : currentStyle;

  if (body.bannerUrl === "") {
    await db.run("DELETE FROM user_banners WHERE user_id = ?", [targetId]);
  }

  await db.run(
    `UPDATE users
     SET username = ?, email = ?, role = ?, is_og = ?, is_partner = ?, is_banned = ?, is_shadowbanned = ?, leaderboard_override = ?, ban_reason = ?, custom_tag = ?,
         bio = ?, github_handle = ?, avatar_url = ?, level_override = ?,
         streak_current = ?, streak_longest = ?, streak_last_day = ?,
         privacy_json = ?, profile_style_json = ?
     WHERE id = ?`,
    [
      nextUsername,
      nextEmail,
      nextRole,
      nextIsOg,
      nextIsPartner,
      nextBanned,
      nextShadowbanned,
      nextLbOverride,
      nextBanReason,
      nextCustomTag,
      nextBio,
      nextGithub,
      nextAvatar,
      nextLevelOverride,
      nextStreakCurrent,
      nextStreakLongest,
      nextStreakLastDay,
      JSON.stringify(nextPrivacy),
      JSON.stringify(nextStyle),
      targetId,
    ]
  );

  if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
    if (body.newPassword.length < 8 || body.newPassword.length > 128) {
      return NextResponse.json({ error: "Temporary password must be at least 8 characters" }, { status: 400 });
    }
    await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [
      await hashPassword(body.newPassword),
      targetId,
    ]);
    await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  }

  if (nextBanned === 1) {
    await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  }

  if (
    nextRole !== target.role ||
    nextIsOg !== Number(target.is_og ?? 0) ||
    nextIsPartner !== prevIsPartner ||
    nextBanned !== Number(target.is_banned ?? 0) ||
    nextShadowbanned !== Number(target.is_shadowbanned ?? 0) ||
    nextLbOverride !== prevLbOverride
  ) {
    invalidateChampionCache();
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  }

  if (nextIsPartner === 1 && prevIsPartner === 0) {
    await createUserNotification({
      userId: targetId,
      category: "inbox",
      tag: "partner",
      title: "partner theme studio unlocked",
      message:
        "You have been granted partner access. Create, preview, and submit your custom typer.codes theme for review.",
      linkText: "open theme studio",
      linkUrl: "/theme-studio",
    }).catch(() => undefined);
  }

  await logAdminAction(auth.user.id, "user.update", "user", targetId, {
    previousUsername: targetName,
    username: nextUsername,
    role: nextRole,
    isOg: Boolean(nextIsOg),
    isPartner: Boolean(nextIsPartner),
    isBanned: Boolean(nextBanned),
    isShadowbanned: Boolean(nextShadowbanned),
    banReason: nextBanReason || undefined,
    customTag: nextCustomTag || undefined,
    levelOverride: nextLevelOverride || undefined,
    passwordReset: Boolean(body.newPassword),
  });
  invalidateSessionCache(targetId);

  return NextResponse.json({
    ok: true,
    user: {
      id: targetId,
      username: nextUsername,
      email: nextEmail,
      role: nextRole,
      isOg: Boolean(nextIsOg),
      isPartner: Boolean(nextIsPartner),
      isBanned: Boolean(nextBanned),
      isShadowbanned: Boolean(nextShadowbanned),
      banReason: nextBanReason,
      customTag: nextCustomTag,
      bio: nextBio,
      githubHandle: nextGithub,
      avatarUrl: nextAvatar,
      levelOverride: nextLevelOverride,
      streakCurrent: nextStreakCurrent,
      streakLongest: nextStreakLongest,
      streakLastDay: nextStreakLastDay,
      privacy: nextPrivacy,
      customization: nextStyle,
      ...(body.bannerUrl === "" ? { bannerUrl: "" } : {}),
    },
  });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const targetId = url.searchParams.get("id") || "";
  if (!targetId) {
    return NextResponse.json({ error: "User id required" }, { status: 400 });
  }

  const db = await getDb();
  const target = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [targetId]);
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const targetName = String(target.username);
  if (targetId === auth.user.id || isCreatorUsername(targetName) || target.role === "admin") {
    return NextResponse.json(
      { error: "Cannot delete your own account, an admin, or the creator" },
      { status: 400 }
    );
  }

  await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  await db.run("DELETE FROM users WHERE id = ?", [targetId]);
  invalidateSessionCache(targetId);
  invalidateChampionCache();

  await logAdminAction(auth.user.id, "user.delete", "user", targetId, {
    username: targetName,
    email: String(target.email),
  });

  return NextResponse.json({ ok: true });
}
