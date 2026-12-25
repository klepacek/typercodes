import { NextResponse } from "next/server";
import { getDb, getDbDriver } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const [db, driver] = await Promise.all([getDb(), getDbDriver()]);
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [
    totalUsersRow,
    totalTestsRow,
    tests24hRow,
    activeAnnRow,
    flaggedRow,
    cacheRow,
    byLanguage,
    flaggedResults,
    auditLogs,
  ] = await Promise.all([
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results"),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE created_at >= ?", [since24h]),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1"),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1"),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
    db.all<{ language: string; count: number; avg_wpm: number }>(
      `SELECT language, COUNT(*) as count, ROUND(AVG(wpm), 1) as avg_wpm
       FROM test_results
       WHERE is_flagged = 0
       GROUP BY language
       ORDER BY count DESC
       LIMIT 14`
    ),
    db.all<Record<string, unknown>>(
      `SELECT r.id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm, r.accuracy,
              r.duration_sec, r.flag_reason, r.created_at, u.username
       FROM test_results r
       LEFT JOIN users u ON u.id = r.user_id
       WHERE r.is_flagged = 1
       ORDER BY r.created_at DESC
       LIMIT 50`
    ),
    db.all<Record<string, unknown>>(
      `SELECT a.id, a.action, a.target_type, a.target_id, a.details_json, a.created_at, u.username as admin_username
       FROM admin_audit_logs a
       LEFT JOIN users u ON u.id = a.admin_id
       ORDER BY a.created_at DESC
       LIMIT 50`
    ),
  ]);

  return NextResponse.json({
    driver,
    metrics: {
      totalUsers: Number(totalUsersRow?.c ?? 0),
      totalTests: Number(totalTestsRow?.c ?? 0),
      tests24h: Number(tests24hRow?.c ?? 0),
      activeAnnouncements: Number(activeAnnRow?.c ?? 0),
      flaggedCount: Number(flaggedRow?.c ?? 0),
      cachedSnippets: Number(cacheRow?.c ?? 0),
    },
    byLanguage: byLanguage.map((r) => ({
      language: r.language,
      count: Number(r.count),
      avgWpm: Number(r.avg_wpm ?? 0),
    })),
    flaggedResults: flaggedResults.map((r) => ({
      id: String(r.id),
      username: r.username ? String(r.username) : "guest",
      language: String(r.language),
      mode: String(r.mode),
      subMode: String(r.sub_mode),
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      accuracy: Number(r.accuracy),
      durationSec: Number(r.duration_sec),
      flagReason: r.flag_reason ? String(r.flag_reason) : "flagged",
      createdAt: String(r.created_at),
    })),
    auditLogs: auditLogs.map((l) => ({
      id: String(l.id),
      adminUsername: l.admin_username ? String(l.admin_username) : "system",
      action: String(l.action),
      targetType: String(l.target_type),
      targetId: l.target_id ? String(l.target_id) : null,
      details: String(l.details_json ?? "{}"),
      createdAt: String(l.created_at),
    })),
  });
}
