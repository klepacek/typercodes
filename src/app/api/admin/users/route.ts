import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache, parseTroll } from "@/lib/db";
import { syncUserDiscordRoles } from "@/lib/discord";
import { generateToken, hashPassword, newId, sha256 } from "@/lib/auth/crypto";
import { invalidateSessionCache, logAdminAction, requireAdmin } from "@/lib/auth/session";
import {
  ALL_ACHIEVEMENT_DEFS,
  getNextTierId,
  isCreatorUsername,
  isValidTierId,
  parseIdList,
  resolveTypingTier,
} from "@/lib/gamification";
import {
  validateAvatarDataUrl,
  validateBio,
  validateUsername,
} from "@/lib/moderation/contentFilter";
import { DEFAULT_PREFERENCES } from "@/lib/types";

const VALID_ACH_IDS = new Set(ALL_ACHIEVEMENT_DEFS.map((a) => a.id));

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const filter = url.searchParams.get("filter") || "all";
  const db = await getDb();

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (q) {
    where.push("(u.username LIKE ? OR u.email LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (filter === "banned") {
    where.push("u.is_banned = 1");
  } else if (filter === "active") {
    where.push("u.is_banned = 0");
  } else if (filter === "admins") {
    where.push("u.role = 'admin'");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const now = new Date().toISOString();

  const rows = await db.all<Record<string, unknown>>(
    `SELECT u.id, u.username, u.email, u.role, u.is_banned, u.ban_reason, u.custom_tag,
            u.bio, u.avatar_url, u.github_handle, u.level_override, u.troll_json,
            u.granted_achievements_json, u.revoked_achievements_json,
            u.created_at, u.last_login_at,
            COUNT(DISTINCT r.id) as test_count,
            COALESCE(MAX(CASE WHEN r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen') THEN r.wpm ELSE 0 END), 0) as best_wpm,
            (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) as active_sessions
     FROM users u
     LEFT JOIN test_results r ON r.user_id = u.id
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
      isBanned: Boolean(u.is_banned),
      banReason: String(u.ban_reason ?? ""),
      customTag: String(u.custom_tag ?? ""),
      bio: String(u.bio ?? ""),
      avatarUrl: String(u.avatar_url ?? ""),
      githubHandle: String(u.github_handle ?? ""),
      levelOverride: String(u.level_override ?? ""),
      grantedAchievements: parseIdList(u.granted_achievements_json),
      revokedAchievements: parseIdList(u.revoked_achievements_json),
      testCount: Number(u.test_count ?? 0),
      bestWpm: Number(u.best_wpm ?? 0),
      activeSessions: Number(u.active_sessions ?? 0),
      hasTroll: Boolean(parseTroll(typeof u.troll_json === "string" ? u.troll_json : null)),
      createdAt: String(u.created_at),
      lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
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
  const customTag = typeof body.customTag === "string" ? body.customTag.trim().slice(0, 24) : "";

  const nameCheck = validateUsername(username);
  if (!nameCheck.ok) {
    return NextResponse.json({ error: nameCheck.error }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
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
    `INSERT INTO users (id, username, email, password_hash, role, custom_tag, preferences_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, username, email, passwordHash, role, customTag, JSON.stringify(DEFAULT_PREFERENCES), now]
  );

  await logAdminAction(auth.user.id, "user.create", "user", id, { username, role, customTag });
  return NextResponse.json({ ok: true, id, username, email, role }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    id?: string;
    ids?: string[];
    bulkAction?: "ban" | "unban" | "kick_sessions" | "clear_trolls";
    role?: "user" | "admin";
    isBanned?: boolean;
    banReason?: string;
    customTag?: string;
    bio?: string;
    githubHandle?: string;
    avatarUrl?: string;
    newUsername?: string;
    newPassword?: string;
    levelOverride?: string;
    achievementId?: string;
    action?:
      | "kick_sessions"
      | "clear_profile"
      | "wipe_scores"
      | "grant_achievement"
      | "revoke_achievement"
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
      "SELECT COALESCE(MAX(wpm), 0) as best_wpm FROM test_results WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')",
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

  const nextRole =
    body.role === "admin" || body.role === "user" ? body.role : String(target.role);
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

  await db.run(
    `UPDATE users
     SET username = ?, role = ?, is_banned = ?, ban_reason = ?, custom_tag = ?,
         bio = ?, github_handle = ?, avatar_url = ?, level_override = ?
     WHERE id = ?`,
    [
      nextUsername,
      nextRole,
      nextBanned,
      nextBanReason,
      nextCustomTag,
      nextBio,
      nextGithub,
      nextAvatar,
      nextLevelOverride,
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

  if (nextRole !== target.role || nextBanned !== Number(target.is_banned ?? 0)) {
    invalidateChampionCache();
    await Promise.race([
      syncUserDiscordRoles(targetId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  }

  await logAdminAction(auth.user.id, "user.update", "user", targetId, {
    previousUsername: targetName,
    username: nextUsername,
    role: nextRole,
    isBanned: Boolean(nextBanned),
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
      role: nextRole,
      isBanned: Boolean(nextBanned),
      banReason: nextBanReason,
      customTag: nextCustomTag,
      bio: nextBio,
      githubHandle: nextGithub,
      avatarUrl: nextAvatar,
      levelOverride: nextLevelOverride,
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
