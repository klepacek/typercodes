import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sha256 } from "@/lib/auth/crypto";
import { extractTokenFromRequest, logAdminAction, requireAdmin } from "@/lib/auth/session";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const db = await getDb();
    const now = new Date().toISOString();
    const currentToken = extractTokenFromRequest(req);
    const currentHash = currentToken ? await sha256(currentToken) : "";

    const rows = await db.all<Record<string, unknown>>(
      `SELECT s.id, s.user_id, s.token_hash, s.user_agent, s.created_at, s.expires_at,
              u.username, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.expires_at > ?
       ORDER BY s.created_at DESC
       LIMIT 100`,
      [now]
    );

    return NextResponse.json({
      sessions: rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        username: String(r.username),
        role: r.role === "admin" ? "admin" : "user",
        userAgent: String(r.user_agent || "unknown").slice(0, 140),
        createdAt: String(r.created_at),
        expiresAt: String(r.expires_at),
        isCurrent: Boolean(currentHash && String(r.token_hash) === currentHash),
      })),
    });
  } catch (err) {
    console.error("[api/admin/sessions] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const sp = new URL(req.url).searchParams;
  const id = sp.get("id");
  const scope = sp.get("scope");

  try {
    const db = await getDb();

    if (scope === "non_admin") {
      const res = await db.run(
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role != 'admin')"
      );
      await logAdminAction(auth.user.id, "sessions.revoke_non_admin", "session", null, {
        deleted: res.changes,
      });
      return NextResponse.json({ ok: true, deleted: res.changes });
    }

    if (!id) {
      return NextResponse.json({ error: "Session id or scope is required." }, { status: 400 });
    }

    const res = await db.run("DELETE FROM sessions WHERE id = ?", [id]);
    await logAdminAction(auth.user.id, "sessions.revoke", "session", id, {
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  } catch (err) {
    console.error("[api/admin/sessions] DELETE failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
