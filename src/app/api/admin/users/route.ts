import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const db = await getDb();

  const rows = q
    ? await db.all<Record<string, unknown>>(
        `SELECT u.id, u.username, u.email, u.role, u.is_banned, u.created_at, u.last_login_at,
                COUNT(r.id) as test_count, MAX(r.wpm) as best_wpm
         FROM users u
         LEFT JOIN test_results r ON r.user_id = u.id AND r.is_flagged = 0
         WHERE u.username LIKE ? OR u.email LIKE ?
         GROUP BY u.id
         ORDER BY u.created_at DESC
         LIMIT 100`,
        [`%${q}%`, `%${q}%`]
      )
    : await db.all<Record<string, unknown>>(
        `SELECT u.id, u.username, u.email, u.role, u.is_banned, u.created_at, u.last_login_at,
                COUNT(r.id) as test_count, MAX(r.wpm) as best_wpm
         FROM users u
         LEFT JOIN test_results r ON r.user_id = u.id AND r.is_flagged = 0
         GROUP BY u.id
         ORDER BY u.created_at DESC
         LIMIT 100`
      );

  return NextResponse.json({
    users: rows.map((u) => ({
      id: String(u.id),
      username: String(u.username),
      email: String(u.email),
      role: u.role === "admin" ? "admin" : "user",
      isBanned: Boolean(u.is_banned),
      testCount: Number(u.test_count ?? 0),
      bestWpm: Number(u.best_wpm ?? 0),
      createdAt: String(u.created_at),
      lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
    })),
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { id?: string; role?: "user" | "admin"; isBanned?: boolean };
  try {
    body = (await req.json()) as { id?: string; role?: "user" | "admin"; isBanned?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const targetId = body.id ?? "";
  if (!targetId) return NextResponse.json({ error: "User id required." }, { status: 400 });

  const db = await getDb();
  const target = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [targetId]);
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (targetId === auth.user.id && body.role === "user") {
    return NextResponse.json({ error: "You cannot demote yourself." }, { status: 400 });
  }
  if (targetId === auth.user.id && body.isBanned === true) {
    return NextResponse.json({ error: "You cannot ban your own account." }, { status: 400 });
  }

  const nextRole = body.role === "admin" || body.role === "user" ? body.role : String(target.role);
  const nextBanned = typeof body.isBanned === "boolean" ? (body.isBanned ? 1 : 0) : Number(target.is_banned);

  await db.run("UPDATE users SET role = ?, is_banned = ? WHERE id = ?", [nextRole, nextBanned, targetId]);

  if (nextBanned === 1) {
    await db.run("DELETE FROM sessions WHERE user_id = ?", [targetId]);
  }

  await logAdminAction(auth.user.id, "user.update", "user", targetId, {
    username: String(target.username),
    role: nextRole,
    isBanned: Boolean(nextBanned),
  });

  return NextResponse.json({
    ok: true,
    user: { id: targetId, role: nextRole, isBanned: Boolean(nextBanned) },
  });
}
