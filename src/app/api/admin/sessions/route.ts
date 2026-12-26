import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sha256 } from "@/lib/auth/crypto";
import {
  extractTokenFromRequest,
  invalidateSessionCache,
  logAdminAction,
  requireAdmin,
} from "@/lib/auth/session";

function parseSessionAgent(ua: string): {
  browser: string;
  os: string;
  deviceType: "desktop" | "mobile" | "tablet";
} {
  const s = ua || "";
  const lower = s.toLowerCase();

  let deviceType: "desktop" | "mobile" | "tablet" = "desktop";
  if (/ipad|tablet|kindle|playbook|silk/.test(lower) || (/android/.test(lower) && !/mobile/.test(lower))) {
    deviceType = "tablet";
  } else if (/iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|mobile/.test(lower)) {
    deviceType = "mobile";
  }

  let browser = "Other";
  if (/edg\//.test(lower)) browser = "Edge";
  else if (/opr\/|opera/.test(lower)) browser = "Opera";
  else if (/brave/.test(lower)) browser = "Brave";
  else if (/firefox\/|fxios\//.test(lower)) browser = "Firefox";
  else if (/chrome\/|crios\//.test(lower)) browser = "Chrome";
  else if (/safari\//.test(lower)) browser = "Safari";

  let os = "Other";
  if (/iphone|ipad|ipod/.test(lower)) os = "iOS";
  else if (/android/.test(lower)) os = "Android";
  else if (/cros/.test(lower)) os = "ChromeOS";
  else if (/windows/.test(lower)) os = "Windows";
  else if (/mac os x|macintosh/.test(lower)) os = "macOS";
  else if (/linux/.test(lower)) os = "Linux";

  return { browser, os, deviceType };
}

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
              u.username, u.role, u.avatar_url, u.github_handle
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.expires_at > ?
       ORDER BY s.created_at DESC
       LIMIT 200`,
      [now]
    );

    return NextResponse.json({
      sessions: rows.map((r) => {
        const ua = String(r.user_agent || "unknown").slice(0, 180);
        const parsed = parseSessionAgent(ua);
        return {
          id: String(r.id),
          userId: String(r.user_id),
          username: String(r.username),
          role: r.role === "admin" ? "admin" : "user",
          avatarUrl: String(r.avatar_url ?? ""),
          githubHandle: String(r.github_handle ?? ""),
          userAgent: ua,
          browser: parsed.browser,
          os: parsed.os,
          deviceType: parsed.deviceType,
          createdAt: String(r.created_at),
          expiresAt: String(r.expires_at),
          isCurrent: Boolean(currentHash && String(r.token_hash) === currentHash),
        };
      }),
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
  const userId = sp.get("userId");
  const keepCurrent = sp.get("keepCurrent") === "1";
  const scope = sp.get("scope");

  try {
    const db = await getDb();

    if (scope === "non_admin") {
      const res = await db.run(
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role != 'admin')"
      );
      invalidateSessionCache();
      await logAdminAction(auth.user.id, "sessions.revoke_non_admin", "session", null, {
        deleted: res.changes,
      });
      return NextResponse.json({ ok: true, deleted: res.changes });
    }

    if (userId) {
      let res: { changes: number };
      if (keepCurrent) {
        const currentToken = extractTokenFromRequest(req);
        const currentHash = currentToken ? await sha256(currentToken) : "";
        if (currentHash) {
          res = await db.run(
            "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
            [userId, currentHash]
          );
        } else {
          res = await db.run("DELETE FROM sessions WHERE user_id = ?", [userId]);
        }
      } else {
        res = await db.run("DELETE FROM sessions WHERE user_id = ?", [userId]);
      }
      invalidateSessionCache(userId);
      await logAdminAction(auth.user.id, "sessions.revoke_user", "user", userId, {
        deleted: res.changes,
        keepCurrent,
      });
      return NextResponse.json({ ok: true, deleted: res.changes });
    }

    if (!id) {
      return NextResponse.json({ error: "Session id, userId, or scope is required." }, { status: 400 });
    }

    const existing = await db.first<{ user_id: string }>(
      "SELECT user_id FROM sessions WHERE id = ?",
      [id]
    );
    const res = await db.run("DELETE FROM sessions WHERE id = ?", [id]);
    if (existing?.user_id) {
      invalidateSessionCache(String(existing.user_id));
    } else {
      invalidateSessionCache();
    }
    await logAdminAction(auth.user.id, "sessions.revoke", "session", id, {
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  } catch (err) {
    console.error("[api/admin/sessions] DELETE failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
