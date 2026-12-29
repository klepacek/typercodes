import { NextResponse } from "next/server";
import { getDb, getSiteSettings } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { APP_VERSION } from "@/lib/changelog";

const VALID_SCOPES = new Set(["config", "users", "results", "audit"]);

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const scope = new URL(req.url).searchParams.get("scope") || "config";
  if (!VALID_SCOPES.has(scope)) {
    return NextResponse.json({ error: "Invalid export scope." }, { status: 400 });
  }

  try {
    const db = await getDb();
    const exportedAt = new Date().toISOString();
    const dateStamp = exportedAt.slice(0, 10);
    let payload: Record<string, unknown>;

    if (scope === "config") {
      const [settings, githubSources, announcements] = await Promise.all([
        getSiteSettings(),
        db.all("SELECT * FROM github_sources ORDER BY language ASC, repo ASC"),
        db.all("SELECT * FROM announcements ORDER BY priority DESC, created_at DESC"),
      ]);
      payload = { version: APP_VERSION, exportedAt, scope, settings, githubSources, announcements };
    } else if (scope === "users") {
      // Explicit safe column list — NEVER export password_hash
      const users = await db.all(
        `SELECT id, username, email, role, is_og, is_banned, ban_reason, custom_tag, bio,
                github_handle, level_override, granted_achievements_json, revoked_achievements_json,
                created_at, last_login_at
         FROM users
         ORDER BY created_at DESC`
      );
      payload = { version: APP_VERSION, exportedAt, scope, count: users.length, users };
    } else if (scope === "results") {
      const results = await db.all(
        `SELECT r.id, r.user_id, u.username, r.language, r.mode, r.sub_mode, r.source,
                r.wpm, r.raw_wpm, r.cpm, r.accuracy, r.consistency,
                r.chars_correct, r.chars_incorrect, r.chars_extra, r.chars_missed,
                r.duration_sec, r.is_flagged, r.flag_reason, r.daily_date, r.created_at
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         ORDER BY r.created_at DESC
         LIMIT 2000`
      );
      payload = { version: APP_VERSION, exportedAt, scope, count: results.length, results };
    } else {
      const auditLogs = await db.all(
        `SELECT a.id, u.username as admin_username, a.action, a.target_type, a.target_id,
                a.details_json, a.created_at
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC
         LIMIT 1000`
      );
      payload = { version: APP_VERSION, exportedAt, scope, count: auditLogs.length, auditLogs };
    }

    await logAdminAction(auth.user.id, "export_data", scope, null, {});

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="typercodes-${scope}-${dateStamp}.json"`,
        "Cache-Control": "no-store, private",
      },
    });
  } catch (err) {
    console.error("[api/admin/export] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
