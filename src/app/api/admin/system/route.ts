import { NextResponse } from "next/server";
import { getDb, getDbCacheStatus, getDbDriver, invalidateAllDbCaches } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { APP_VERSION } from "@/lib/changelog";

const globalForAbout = globalThis as typeof globalThis & {
  __typercodesAboutStatsCache?: unknown;
};

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const [db, driver] = await Promise.all([getDb(), getDbDriver()]);
    const now = new Date().toISOString();
    const nowMs = Date.now();

    const pingStart = performance.now();
    await db.first("SELECT 1 as ok");
    const dbPingMs = Math.round((performance.now() - pingStart) * 10) / 10;

    const [
      usersRow,
      bannedRow,
      sessionsRow,
      activeSessionsRow,
      resultsRow,
      guestResultsRow,
      flaggedRow,
      verifyCodesRow,
      analyticsRow,
      annRow,
      activeAnnRow,
      sourcesRow,
      cacheRow,
      rateLimitsRow,
      expiredRateLimitsRow,
      resetTokensRow,
      expiredResetTokensRow,
      auditRow,
      oauthRow,
    ] = await Promise.all([
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users WHERE is_banned = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM sessions"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM sessions WHERE expires_at > ?", [now]),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE user_id IS NULL"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM email_verification_codes"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM analytics_events"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM github_sources"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM rate_limits"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM rate_limits WHERE reset_at < ?", [nowMs]),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM password_reset_tokens"),
      db.first<{ c: number }>(
        "SELECT COUNT(*) as c FROM password_reset_tokens WHERE expires_at < ? OR used_at IS NOT NULL",
        [now]
      ),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM admin_audit_logs"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM oauth_accounts"),
    ]);

    const totalSessions = Number(sessionsRow?.c ?? 0);
    const activeSessions = Number(activeSessionsRow?.c ?? 0);

    return NextResponse.json({
      version: APP_VERSION,
      driver,
      dbPingMs,
      caches: getDbCacheStatus(),
      counts: {
        users: Number(usersRow?.c ?? 0),
        bannedUsers: Number(bannedRow?.c ?? 0),
        sessions: totalSessions,
        activeSessions,
        expiredSessions: Math.max(0, totalSessions - activeSessions),
        testResults: Number(resultsRow?.c ?? 0),
        guestResults: Number(guestResultsRow?.c ?? 0),
        flaggedResults: Number(flaggedRow?.c ?? 0),
        emailVerificationCodes: Number(verifyCodesRow?.c ?? 0),
        analyticsEvents: Number(analyticsRow?.c ?? 0),
        announcements: Number(annRow?.c ?? 0),
        activeAnnouncements: Number(activeAnnRow?.c ?? 0),
        githubSources: Number(sourcesRow?.c ?? 0),
        snippetCache: Number(cacheRow?.c ?? 0),
        rateLimits: Number(rateLimitsRow?.c ?? 0),
        expiredRateLimits: Number(expiredRateLimitsRow?.c ?? 0),
        passwordResetTokens: Number(resetTokensRow?.c ?? 0),
        expiredResetTokens: Number(expiredResetTokensRow?.c ?? 0),
        auditLogs: Number(auditRow?.c ?? 0),
        oauthAccounts: Number(oauthRow?.c ?? 0),
      },
    });
  } catch (err) {
    console.error("[api/admin/system] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { action?: string; olderThanDays?: number };
  try {
    body = (await req.json()) as { action?: string; olderThanDays?: number };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const olderThanDays = Math.max(7, Math.min(365, Math.floor(Number(body.olderThanDays || 60))));
  const now = new Date().toISOString();
  const cutoffIso = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000).toISOString();

  try {
    const db = await getDb();
    let deleted = 0;
    let message = "";

    switch (action) {
      case "purge_expired_sessions": {
        const res = await db.run("DELETE FROM sessions WHERE expires_at < ?", [now]);
        deleted = res.changes;
        message = `Purged ${deleted} expired sessions.`;
        break;
      }
      case "clear_rate_limits": {
        const res = await db.run("DELETE FROM rate_limits");
        deleted = res.changes;
        message = `Cleared ${deleted} rate-limit entries.`;
        break;
      }
      case "purge_reset_tokens": {
        const res = await db.run(
          "DELETE FROM password_reset_tokens WHERE expires_at < ? OR used_at IS NOT NULL",
          [now]
        );
        deleted = res.changes;
        message = `Purged ${deleted} expired/used reset tokens.`;
        break;
      }
      case "purge_verification_codes": {
        const res = await db.run("DELETE FROM email_verification_codes WHERE expires_at < ?", [now]);
        deleted = res.changes;
        message = `Purged ${deleted} expired verification codes.`;
        break;
      }
      case "prune_analytics": {
        const res = await db.run("DELETE FROM analytics_events WHERE created_at < ?", [cutoffIso]);
        deleted = res.changes;
        message = `Pruned ${deleted} analytics events older than ${olderThanDays}d.`;
        break;
      }
      case "prune_guest_runs": {
        const res = await db.run(
          "DELETE FROM test_results WHERE user_id IS NULL AND is_flagged = 0 AND created_at < ?",
          [cutoffIso]
        );
        deleted = res.changes;
        message = `Pruned ${deleted} unflagged guest runs older than ${olderThanDays}d.`;
        break;
      }
      case "flush_caches": {
        invalidateAllDbCaches();
        globalForAbout.__typercodesAboutStatsCache = undefined;
        message = "Flushed isolate caches (settings, announcements, about stats).";
        break;
      }
      default:
        return NextResponse.json({ error: "Unsupported system action." }, { status: 400 });
    }

    await logAdminAction(auth.user.id, `system.${action}`, "system", null, {
      deleted,
      olderThanDays: action.startsWith("prune_") ? olderThanDays : undefined,
    });

    return NextResponse.json({ ok: true, action, deleted, message });
  } catch (err) {
    console.error("[api/admin/system] POST failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
