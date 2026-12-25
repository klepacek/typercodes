import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { isCreatorUsername } from "@/lib/gamification";
import { validateUsername } from "@/lib/moderation/contentFilter";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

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
            u.bio, u.avatar_url, u.github_handle, u.created_at, u.last_login_at,
            COUNT(DISTINCT r.id) as test_count,
            COALESCE(MAX(CASE WHEN r.is_flagged = 0 THEN r.wpm ELSE 0 END), 0) as best_wpm,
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
      testCount: Number(u.test_count ?? 0),
      bestWpm: Number(u.best_wpm ?? 0),
      activeSessions: Number(u.active_sessions ?? 0),
      createdAt: String(u.created_at),
      lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
    })),
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    id?: string;
    role?: "user" | "admin";
    isBanned?: boolean;
    banReason?: string;
    customTag?: string;
    newUsername?: string;
    action?: "kick_sessions" | "clear_profile" | "wipe_scores";
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const targetId = body.id ?? "";
  if (!targetId) return NextResponse.json({ error: "User id required." }, { status: 400 });

  const db = await getDb();
  const target = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [targetId]);
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const targetName = String(target.username);
  const isProtected = targetId === auth.user.id || isCreatorUsername(targetName);

  // Instant moderation actions
  if (body.action === "kick_sessions") {
    const res = await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
    await logAdminAction(auth.user.id, "user.kick_sessions", "user", targetId, {
      username: targetName,
      revoked: res.changes,
    });
    return NextResponse.json({ ok: true, revoked: res.changes });
  }

  if (body.action === "clear_profile") {
    await db.run("UPDATE users SET bio = '', avatar_url = '' WHERE id = ?", [targetId]);
    await logAdminAction(auth.user.id, "user.clear_profile", "user", targetId, {
      username: targetName,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "wipe_scores") {
    const res = await db.run("DELETE FROM test_results WHERE user_id = ?", [targetId]);
    await logAdminAction(auth.user.id, "user.wipe_scores", "user", targetId, {
      username: targetName,
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  }

  // Guard self / creator against destructive state edits
  if (isProtected && body.role === "user") {
    return NextResponse.json({ error: "You cannot demote yourself or the creator account." }, { status: 400 });
  }
  if (isProtected && body.isBanned === true) {
    return NextResponse.json({ error: "You cannot ban yourself or the creator account." }, { status: 400 });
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
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    nextUsername = candidate;
  }

  await db.run(
    "UPDATE users SET username = ?, role = ?, is_banned = ?, ban_reason = ?, custom_tag = ? WHERE id = ?",
    [nextUsername, nextRole, nextBanned, nextBanReason, nextCustomTag, targetId]
  );

  if (nextBanned === 1) {
    await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  }

  await logAdminAction(auth.user.id, "user.update", "user", targetId, {
    previousUsername: targetName,
    username: nextUsername,
    role: nextRole,
    isBanned: Boolean(nextBanned),
    banReason: nextBanReason || undefined,
    customTag: nextCustomTag || undefined,
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: targetId,
      username: nextUsername,
      role: nextRole,
      isBanned: Boolean(nextBanned),
      banReason: nextBanReason,
      customTag: nextCustomTag,
    },
  });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const targetId = url.searchParams.get("id") || "";
  if (!targetId) {
    return NextResponse.json({ error: "User id required." }, { status: 400 });
  }

  const db = await getDb();
  const target = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [targetId]);
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const targetName = String(target.username);
  if (targetId === auth.user.id || isCreatorUsername(targetName) || target.role === "admin") {
    return NextResponse.json(
      { error: "Cannot delete your own account, an admin, or the creator." },
      { status: 400 }
    );
  }

  await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  await db.run("DELETE FROM users WHERE id = ?", [targetId]);

  await logAdminAction(auth.user.id, "user.delete", "user", targetId, {
    username: targetName,
    email: String(target.email),
  });

  return NextResponse.json({ ok: true });
}
