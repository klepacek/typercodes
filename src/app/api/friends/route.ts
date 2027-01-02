import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { createUserNotification } from "@/lib/notifications";
import { rankedResultsSql } from "@/lib/scoring";
import { getLevelProgress } from "@/lib/xp";

function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    `SELECT f.status, f.requester_id, f.created_at, f.updated_at,
            u.id AS other_id, u.username, u.avatar_url, u.github_handle,
            COALESCE(u.xp, 0) AS xp, u.streak_current, u.last_active_at,
            (
              SELECT COALESCE(MAX(r.wpm), 0)
              FROM test_results r
              WHERE r.user_id = u.id AND ${rankedResultsSql("r")}
            ) AS best_wpm
     FROM user_friends f
     JOIN users u
       ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
     WHERE (f.user_id = ? OR f.friend_id = ?)
       AND u.is_banned = 0
     ORDER BY f.updated_at DESC`,
    [user.id, user.id, user.id]
  );

  const friends: Array<Record<string, unknown>> = [];
  const incoming: Array<Record<string, unknown>> = [];
  const outgoing: Array<Record<string, unknown>> = [];

  for (const row of rows) {
    const item = {
      userId: String(row.other_id),
      username: String(row.username),
      avatarUrl: String(row.avatar_url ?? ""),
      githubHandle: String(row.github_handle ?? ""),
      level: getLevelProgress(Math.max(0, Number(row.xp ?? 0))).level,
      bestWpm: Math.round(Number(row.best_wpm ?? 0)),
      streakCurrent: Number(row.streak_current ?? 0),
      lastActiveAt: row.last_active_at ? String(row.last_active_at) : null,
      since: String(row.updated_at ?? row.created_at),
    };
    const status = String(row.status);
    if (status === "accepted") {
      friends.push(item);
    } else if (status === "pending") {
      if (String(row.requester_id) === user.id) {
        outgoing.push(item);
      } else {
        incoming.push(item);
      }
    }
  }

  return NextResponse.json(
    { friends, incoming, outgoing },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const action = String(body.action || "").trim();
  const targetUsername = String(body.username || "").trim();
  if (!targetUsername || !["request", "accept", "decline", "remove"].includes(action)) {
    return NextResponse.json({ error: "Invalid friend action or username" }, { status: 400 });
  }

  const db = await getDb();
  const target = await db.first<{ id: string; username: string; is_banned: number }>(
    "SELECT id, username, is_banned FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1",
    [targetUsername]
  );

  if (!target || target.is_banned) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  if (target.id === user.id) {
    return NextResponse.json({ error: "You cannot add yourself as a friend" }, { status: 400 });
  }

  const [u1, u2] = canonicalPair(user.id, target.id);
  const existing = await db.first<{ status: string; requester_id: string }>(
    "SELECT status, requester_id FROM user_friends WHERE user_id = ? AND friend_id = ? LIMIT 1",
    [u1, u2]
  );
  const now = new Date().toISOString();

  if (action === "request") {
    if (existing) {
      if (existing.status === "accepted") {
        return NextResponse.json({ status: "accepted", message: "Already friends" });
      }
      if (existing.status === "pending" && existing.requester_id !== user.id) {
        await db.run(
          "UPDATE user_friends SET status = 'accepted', updated_at = ? WHERE user_id = ? AND friend_id = ?",
          [now, u1, u2]
        );
        return NextResponse.json({ status: "accepted", message: `You and ${target.username} are now friends` });
      }
      return NextResponse.json({ status: "pending", message: "Friend request already sent" });
    }

    await db.run(
      `INSERT INTO user_friends (user_id, friend_id, status, requester_id, created_at, updated_at)
       VALUES (?, ?, 'pending', ?, ?, ?)`,
      [u1, u2, user.id, now, now]
    );

    await createUserNotification({
      userId: target.id,
      category: "inbox",
      tag: "friend",
      title: `Friend request from ${user.username}`,
      message: `${user.username} wants to connect on typer.codes.`,
      linkText: "view friends",
      linkUrl: "/friends",
    }).catch(() => undefined);

    return NextResponse.json({ status: "pending", message: `Request sent to ${target.username}` });
  }

  if (action === "accept") {
    if (!existing || existing.status !== "pending" || existing.requester_id === user.id) {
      return NextResponse.json({ error: "No pending request from this user" }, { status: 400 });
    }
    await db.run(
      "UPDATE user_friends SET status = 'accepted', updated_at = ? WHERE user_id = ? AND friend_id = ?",
      [now, u1, u2]
    );
    await createUserNotification({
      userId: target.id,
      category: "notification",
      tag: "friend",
      title: `${user.username} accepted your request`,
      message: `You are now friends with ${user.username}.`,
      linkText: "view profile",
      linkUrl: `/u/${encodeURIComponent(user.username)}`,
    }).catch(() => undefined);
    return NextResponse.json({ status: "accepted" });
  }

  if (action === "decline" || action === "remove") {
    await db.run("DELETE FROM user_friends WHERE user_id = ? AND friend_id = ?", [u1, u2]);
    return NextResponse.json({ status: "none" });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
