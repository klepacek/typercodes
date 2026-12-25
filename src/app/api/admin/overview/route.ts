import { NextResponse } from "next/server";
import { getDb, getDbDriver } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { round1 } from "@/lib/scoring";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const [db, driver] = await Promise.all([getDb(), getDbDriver()]);
    const now = Date.now();
    const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const since14d = new Date(now - 13 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const since30d = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [
      totalUsersRow,
      newUsers24hRow,
      resultsAggRow,
      tests24hRow,
      activeAnnRow,
      flaggedRow,
      cacheRow,
      visitors24hRow,
      visitors7dRow,
      visitorsAllRow,
      pageViews24hRow,
      pageViews7dRow,
      eventsAggRows,
      dailyEventRows,
      dailySignupRows,
      dailyResultRows,
      byLanguage,
      byMode,
      bySource,
      topReferrers,
      topCountries,
      byDevice,
      byBrowser,
      recentTests,
      flaggedResults,
      auditLogs,
    ] = await Promise.all([
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users WHERE created_at >= ?", [since24h]),
      db.first<{
        total: number;
        signed_in: number;
        guest: number;
        avg_wpm: number;
        avg_acc: number;
        total_sec: number;
      }>(
        `SELECT COUNT(*) as total,
                SUM(CASE WHEN user_id IS NOT NULL THEN 1 ELSE 0 END) as signed_in,
                SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) as guest,
                AVG(CASE WHEN is_flagged = 0 THEN wpm END) as avg_wpm,
                AVG(CASE WHEN is_flagged = 0 THEN accuracy END) as avg_acc,
                COALESCE(SUM(CASE WHEN is_flagged = 0 THEN duration_sec ELSE 0 END), 0) as total_sec
         FROM test_results`
      ),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE created_at >= ?", [since24h]),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
      db.first<{ c: number }>(
        "SELECT COUNT(DISTINCT visitor_hash) as c FROM analytics_events WHERE created_at >= ?",
        [since24h]
      ),
      db.first<{ c: number }>(
        "SELECT COUNT(DISTINCT visitor_hash) as c FROM analytics_events WHERE created_at >= ?",
        [since7d]
      ),
      db.first<{ c: number }>("SELECT COUNT(DISTINCT visitor_hash) as c FROM analytics_events"),
      db.first<{ c: number }>(
        "SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view' AND created_at >= ?",
        [since24h]
      ),
      db.first<{ c: number }>(
        "SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view' AND created_at >= ?",
        [since7d]
      ),
      db.all<{ event_type: string; total: number; last24h: number }>(
        `SELECT event_type,
                COUNT(*) as total,
                SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) as last24h
         FROM analytics_events
         WHERE event_type IN ('test_start', 'test_complete')
         GROUP BY event_type`,
        [since24h]
      ),
      db.all<{ day: string; visitors: number; page_views: number; started: number; completed: number }>(
        `SELECT SUBSTR(created_at, 1, 10) as day,
                COUNT(DISTINCT visitor_hash) as visitors,
                SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) as page_views,
                SUM(CASE WHEN event_type = 'test_start' THEN 1 ELSE 0 END) as started,
                SUM(CASE WHEN event_type = 'test_complete' THEN 1 ELSE 0 END) as completed
         FROM analytics_events
         WHERE SUBSTR(created_at, 1, 10) >= ?
         GROUP BY day`,
        [since14d]
      ),
      db.all<{ day: string; cnt: number }>(
        `SELECT SUBSTR(created_at, 1, 10) as day, COUNT(*) as cnt
         FROM users
         WHERE SUBSTR(created_at, 1, 10) >= ?
         GROUP BY day`,
        [since14d]
      ),
      db.all<{ day: string; cnt: number }>(
        `SELECT SUBSTR(created_at, 1, 10) as day, COUNT(*) as cnt
         FROM test_results
         WHERE SUBSTR(created_at, 1, 10) >= ?
         GROUP BY day`,
        [since14d]
      ),
      db.all<{ language: string; count: number; avg_wpm: number; guest_count: number }>(
        `SELECT language,
                COUNT(*) as count,
                ROUND(AVG(CASE WHEN is_flagged = 0 THEN wpm END), 1) as avg_wpm,
                SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) as guest_count
         FROM test_results
         GROUP BY language
         ORDER BY count DESC
         LIMIT 14`
      ),
      db.all<{ mode: string; count: number }>(
        `SELECT mode, COUNT(*) as count
         FROM test_results
         GROUP BY mode
         ORDER BY count DESC`
      ),
      db.all<{ source: string; count: number }>(
        `SELECT source, COUNT(*) as count
         FROM test_results
         GROUP BY source
         ORDER BY count DESC`
      ),
      db.all<{ host: string; count: number }>(
        `SELECT CASE WHEN referrer_host = '' THEN 'direct' ELSE referrer_host END as host,
                COUNT(*) as count
         FROM analytics_events
         WHERE event_type = 'page_view' AND created_at >= ?
         GROUP BY host
         ORDER BY count DESC
         LIMIT 10`,
        [since30d]
      ),
      db.all<{ country: string; visitors: number }>(
        `SELECT country, COUNT(DISTINCT visitor_hash) as visitors
         FROM analytics_events
         WHERE country != '' AND created_at >= ?
         GROUP BY country
         ORDER BY visitors DESC
         LIMIT 10`,
        [since30d]
      ),
      db.all<{ device: string; count: number }>(
        `SELECT device, COUNT(DISTINCT visitor_hash) as count
         FROM analytics_events
         WHERE created_at >= ?
         GROUP BY device
         ORDER BY count DESC`,
        [since30d]
      ),
      db.all<{ browser: string; count: number }>(
        `SELECT browser, COUNT(DISTINCT visitor_hash) as count
         FROM analytics_events
         WHERE created_at >= ?
         GROUP BY browser
         ORDER BY count DESC
         LIMIT 8`,
        [since30d]
      ),
      db.all<Record<string, unknown>>(
        `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.accuracy,
                r.duration_sec, r.is_flagged, r.created_at, u.username
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         ORDER BY r.created_at DESC
         LIMIT 20`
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

    const startAgg = eventsAggRows.find((r) => r.event_type === "test_start");
    const completeAgg = eventsAggRows.find((r) => r.event_type === "test_complete");
    const testsStartedAll = Number(startAgg?.total ?? 0);
    const testsStarted24h = Number(startAgg?.last24h ?? 0);
    const testsCompletedAll = Math.max(Number(completeAgg?.total ?? 0), Number(resultsAggRow?.total ?? 0));
    const testsCompleted24h = Math.max(Number(completeAgg?.last24h ?? 0), Number(tests24hRow?.c ?? 0));
    const completionRate =
      testsStartedAll > 0 ? round1(Math.min(100, (Number(completeAgg?.total ?? 0) / testsStartedAll) * 100)) : 0;

    // Build zero-filled 14-day trend
    const eventByDay = new Map(dailyEventRows.map((r) => [r.day, r]));
    const signupByDay = new Map(dailySignupRows.map((r) => [r.day, Number(r.cnt ?? 0)]));
    const resultByDay = new Map(dailyResultRows.map((r) => [r.day, Number(r.cnt ?? 0)]));
    const dailyTrend = Array.from({ length: 14 }, (_, idx) => {
      const date = new Date(now - (13 - idx) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const ev = eventByDay.get(date);
      const completedFromEv = Number(ev?.completed ?? 0);
      const completedFromRes = resultByDay.get(date) ?? 0;
      return {
        date,
        visitors: Number(ev?.visitors ?? 0),
        pageViews: Number(ev?.page_views ?? 0),
        started: Number(ev?.started ?? 0),
        completed: Math.max(completedFromEv, completedFromRes),
        signups: signupByDay.get(date) ?? 0,
      };
    });

    return NextResponse.json({
      driver,
      metrics: {
        totalUsers: Number(totalUsersRow?.c ?? 0),
        newUsers24h: Number(newUsers24hRow?.c ?? 0),
        totalTests: Number(resultsAggRow?.total ?? 0),
        signedInTests: Number(resultsAggRow?.signed_in ?? 0),
        guestTests: Number(resultsAggRow?.guest ?? 0),
        tests24h: Number(tests24hRow?.c ?? 0),
        avgWpm: round1(Number(resultsAggRow?.avg_wpm ?? 0)),
        avgAccuracy: round1(Number(resultsAggRow?.avg_acc ?? 0)),
        totalTypingSec: Math.round(Number(resultsAggRow?.total_sec ?? 0)),
        visitors24h: Number(visitors24hRow?.c ?? 0),
        visitors7d: Number(visitors7dRow?.c ?? 0),
        visitorsAll: Number(visitorsAllRow?.c ?? 0),
        pageViews24h: Number(pageViews24hRow?.c ?? 0),
        pageViews7d: Number(pageViews7dRow?.c ?? 0),
        testsStarted24h,
        testsStartedAll,
        testsCompleted24h,
        testsCompletedAll,
        completionRate,
        activeAnnouncements: Number(activeAnnRow?.c ?? 0),
        flaggedCount: Number(flaggedRow?.c ?? 0),
        cachedSnippets: Number(cacheRow?.c ?? 0),
      },
      dailyTrend,
      byLanguage: byLanguage.map((r) => ({
        language: r.language,
        count: Number(r.count),
        avgWpm: Number(r.avg_wpm ?? 0),
        guestCount: Number(r.guest_count ?? 0),
      })),
      byMode: byMode.map((r) => ({ mode: r.mode, count: Number(r.count) })),
      bySource: bySource.map((r) => ({ source: r.source, count: Number(r.count) })),
      topReferrers: topReferrers.map((r) => ({ host: r.host, count: Number(r.count) })),
      topCountries: topCountries.map((r) => ({ country: r.country, visitors: Number(r.visitors) })),
      byDevice: byDevice.map((r) => ({ device: r.device, count: Number(r.count) })),
      byBrowser: byBrowser.map((r) => ({ browser: r.browser, count: Number(r.count) })),
      recentTests: recentTests.map((r) => ({
        id: String(r.id),
        username: r.username ? String(r.username) : "guest",
        isGuest: !r.user_id,
        language: String(r.language),
        mode: String(r.mode),
        subMode: String(r.sub_mode),
        source: String(r.source),
        wpm: Number(r.wpm),
        accuracy: Number(r.accuracy),
        durationSec: Number(r.duration_sec),
        isFlagged: Boolean(r.is_flagged),
        createdAt: String(r.created_at),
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
  } catch (err) {
    console.error("[api/admin/overview] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
