import { NextResponse } from "next/server";
import { getDb, plain, plainAll } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";

export async function GET(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const db = getDb();
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const totalUsers = plain<{ c: number }>(db.prepare("SELECT COUNT(*) as c FROM users").get())?.c ?? 0;
  const totalTests = plain<{ c: number }>(db.prepare("SELECT COUNT(*) as c FROM test_results").get())?.c ?? 0;
  const tests24h =
    plain<{ c: number }>(
      db.prepare("SELECT COUNT(*) as c FROM test_results WHERE created_at >= ?").get(since24h)
    )?.c ?? 0;
  const activeAnnouncements =
    plain<{ c: number }>(
      db.prepare("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1").get()
    )?.c ?? 0;
  const flaggedCount =
    plain<{ c: number }>(
      db.prepare("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1").get()
    )?.c ?? 0;
  const cachedSnippets =
    plain<{ c: number }>(db.prepare("SELECT COUNT(*) as c FROM snippet_cache").get())?.c ?? 0;

  const byLanguage = plainAll<{ language: string; count: number; avg_wpm: number }>(
    db
      .prepare(
        `SELECT language, COUNT(*) as count, ROUND(AVG(wpm), 1) as avg_wpm
         FROM test_results
         WHERE is_flagged = 0
         GROUP BY language
         ORDER BY count DESC
         LIMIT 14`
      )
      .all()
  );

  const flaggedResults = plainAll<Record<string, unknown>>(
    db
      .prepare(
        `SELECT r.id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm, r.accuracy,
                r.duration_sec, r.flag_reason, r.created_at, u.username
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.is_flagged = 1
         ORDER BY r.created_at DESC
         LIMIT 50`
      )
      .all()
  );

  const auditLogs = plainAll<Record<string, unknown>>(
    db
      .prepare(
        `SELECT a.id, a.action, a.target_type, a.target_id, a.details_json, a.created_at, u.username as admin_username
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC
         LIMIT 50`
      )
      .all()
  );

  // Build 14-day trend series
  const testCounts = new Map<string, number>();
  const userCounts = new Map<string, number>();
  const since14d = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
  const tRows = plainAll<{ day: string; c: number }>(
    db
      .prepare(
        `SELECT substr(created_at, 1, 10) as day, COUNT(*) as c
         FROM test_results WHERE substr(created_at, 1, 10) >= ?
         GROUP BY day`
      )
      .all(since14d)
  );
  for (const r of tRows) testCounts.set(r.day, Number(r.c));
  const uRows = plainAll<{ day: string; c: number }>(
    db
      .prepare(
        `SELECT substr(created_at, 1, 10) as day, COUNT(*) as c
         FROM users WHERE substr(created_at, 1, 10) >= ?
         GROUP BY day`
      )
      .all(since14d)
  );
  for (const r of uRows) userCounts.set(r.day, Number(r.c));

  const dailyTrend: Array<{ date: string; tests: number; users: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const iso = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyTrend.push({
      date: iso,
      tests: testCounts.get(iso) ?? 0,
      users: userCounts.get(iso) ?? 0,
    });
  }

  return NextResponse.json({
    metrics: {
      totalUsers,
      totalTests,
      tests24h,
      activeAnnouncements,
      flaggedCount,
      cachedSnippets,
    },
    dailyTrend,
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
