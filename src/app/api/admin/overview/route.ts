import { NextResponse } from "next/server";
import { getDb, getDbDriver } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { round1 } from "@/lib/scoring";
import { isValidLanguage } from "@/lib/languages";
import { parseTzOffsetMinutes, toSqliteOffsetModifier } from "@/lib/timezone";

type RangeKey = "24h" | "7d" | "14d" | "30d" | "all";
type DeviceFilter = "all" | "desktop" | "mobile" | "tablet";
type PlayerFilter = "all" | "users" | "guests";

const VALID_RANGES = new Set<RangeKey>(["24h", "7d", "14d", "30d", "all"]);
const VALID_DEVICES = new Set<DeviceFilter>(["all", "desktop", "mobile", "tablet"]);
const VALID_PLAYERS = new Set<PlayerFilter>(["all", "users", "guests"]);

const NORM_REF_SQL = `CASE
  WHEN e.referrer_host = '' THEN 'direct'
  WHEN e.referrer_host IN ('com.reddit.frontpage', 'old.reddit.com', 'out.reddit.com', 'm.reddit.com', 'amp.reddit.com', 'np.reddit.com', 'sh.reddit.com', 'new.reddit.com') THEN 'reddit.com'
  WHEN e.referrer_host IN ('m.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill') THEN 'tiktok.com'
  WHEN e.referrer_host IN ('youtu.be', 'm.youtube.com') THEN 'youtube.com'
  WHEN e.referrer_host IN ('t.co', 'twitter.com', 'mobile.twitter.com') THEN 'x.com'
  WHEN e.referrer_host IN ('l.instagram.com', 'm.instagram.com') THEN 'instagram.com'
  WHEN e.referrer_host IN ('l.facebook.com', 'lm.facebook.com', 'm.facebook.com') THEN 'facebook.com'
  WHEN e.referrer_host LIKE 'google.%' THEN 'google.com'
  ELSE e.referrer_host
END`;

const SESSION_KEY_SQL = `CASE WHEN e.session_id != '' THEN e.session_id ELSE e.visitor_hash || ':' || SUBSTR(e.created_at, 1, 13) END`;

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const [db, driver] = await Promise.all([getDb(), getDbDriver()]);
    const sp = new URL(req.url).searchParams;

    const rawRange = (sp.get("range") || "7d") as RangeKey;
    const range: RangeKey = VALID_RANGES.has(rawRange) ? rawRange : "7d";

    const rawDevice = (sp.get("device") || "all") as DeviceFilter;
    const device: DeviceFilter = VALID_DEVICES.has(rawDevice) ? rawDevice : "all";

    const rawCountry = (sp.get("country") || "all").toUpperCase();
    const country = rawCountry !== "ALL" && /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "all";

    const rawLang = (sp.get("language") || "all").toLowerCase();
    const language = rawLang !== "all" && isValidLanguage(rawLang) ? rawLang : "all";

    const rawPlayer = (sp.get("playerType") || "all") as PlayerFilter;
    const playerType: PlayerFilter = VALID_PLAYERS.has(rawPlayer) ? rawPlayer : "all";

    const excludeAdmin = sp.get("excludeAdmin") !== "0";
    const tzOffset = parseTzOffsetMinutes(sp.get("tzOffset"));
    const sqlMod = toSqliteOffsetModifier(tzOffset);
    const offsetMs = tzOffset * 60_000;

    const now = Date.now();
    const sinceIso =
      range === "24h"
        ? new Date(now - 24 * 60 * 60 * 1000).toISOString()
        : range === "7d"
        ? new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
        : range === "14d"
        ? new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString()
        : range === "30d"
        ? new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    // Build parameterized WHERE clauses for analytics_events (traffic)
    const trafficConds: string[] = [];
    const trafficParams: unknown[] = [];
    if (sinceIso) {
      trafficConds.push("e.created_at >= ?");
      trafficParams.push(sinceIso);
    }
    if (excludeAdmin) {
      trafficConds.push("e.is_admin = 0");
    }
    if (device !== "all") {
      trafficConds.push("e.device = ?");
      trafficParams.push(device);
    }
    if (country !== "all") {
      trafficConds.push("e.country = ?");
      trafficParams.push(country);
    }
    if (playerType === "users") {
      trafficConds.push("e.user_id IS NOT NULL");
    } else if (playerType === "guests") {
      trafficConds.push("e.user_id IS NULL");
    }
    const trafficWhere = trafficConds.length > 0 ? trafficConds.join(" AND ") : "1 = 1";

    // Test event filter (adds language filter when selected)
    const testEventConds = [...trafficConds];
    const testEventParams = [...trafficParams];
    if (language !== "all") {
      testEventConds.push("e.language = ?");
      testEventParams.push(language);
    }
    const testEventWhere = testEventConds.length > 0 ? testEventConds.join(" AND ") : "1 = 1";

    // Build parameterized WHERE clauses for test_results (results)
    const resultConds: string[] = [];
    const resultParams: unknown[] = [];
    if (sinceIso) {
      resultConds.push("r.created_at >= ?");
      resultParams.push(sinceIso);
    }
    if (excludeAdmin) {
      resultConds.push("(u.role IS NULL OR u.role != 'admin')");
    }
    if (language !== "all") {
      resultConds.push("r.language = ?");
      resultParams.push(language);
    }
    if (playerType === "users") {
      resultConds.push("r.user_id IS NOT NULL");
    } else if (playerType === "guests") {
      resultConds.push("r.user_id IS NULL");
    }
    const resultWhere = resultConds.length > 0 ? resultConds.join(" AND ") : "1 = 1";

    // Signups in range
    const signupConds: string[] = [];
    const signupParams: unknown[] = [];
    if (sinceIso) {
      signupConds.push("created_at >= ?");
      signupParams.push(sinceIso);
    }
    if (excludeAdmin) {
      signupConds.push("role != 'admin'");
    }
    const signupWhere = signupConds.length > 0 ? signupConds.join(" AND ") : "1 = 1";

    const trendGranularity: "hour" | "day" = range === "24h" ? "hour" : "day";
    const trendDays = range === "7d" ? 7 : range === "14d" ? 14 : 30;
    const trendStartRawMs =
      trendGranularity === "hour"
        ? now - 23 * 60 * 60 * 1000
        : now - (trendDays - 1) * 24 * 60 * 60 * 1000;
    const trendStartUtcIso = new Date(trendStartRawMs - 24 * 60 * 60 * 1000).toISOString();
    const trendStartShifted = new Date(trendStartRawMs + offsetMs);
    const trendStartBucket =
      trendGranularity === "hour"
        ? trendStartShifted.toISOString().slice(0, 13).replace("T", " ")
        : trendStartShifted.toISOString().slice(0, 10);
    const bucketExpr =
      trendGranularity === "hour"
        ? "SUBSTR(datetime(e.created_at, ?), 1, 13)"
        : "SUBSTR(datetime(e.created_at, ?), 1, 10)";
    const signupBucketExpr =
      trendGranularity === "hour"
        ? "SUBSTR(datetime(created_at, ?), 1, 13)"
        : "SUBSTR(datetime(created_at, ?), 1, 10)";
    const resultBucketExpr =
      trendGranularity === "hour"
        ? "SUBSTR(datetime(r.created_at, ?), 1, 13)"
        : "SUBSTR(datetime(r.created_at, ?), 1, 10)";

    const returningSql = sinceIso
      ? `SELECT COUNT(*) as c FROM (
           SELECT e.visitor_hash
           FROM analytics_events e
           WHERE ${trafficWhere}
           GROUP BY e.visitor_hash
           HAVING COUNT(DISTINCT SUBSTR(e.created_at, 1, 10)) > 1
              OR (CAST(strftime('%s', MAX(e.created_at)) AS INTEGER) - CAST(strftime('%s', MIN(e.created_at)) AS INTEGER)) >= 1800
              OR EXISTS (
                SELECT 1 FROM analytics_events prev
                WHERE prev.visitor_hash = e.visitor_hash AND prev.created_at < ?
              )
         )`
      : `SELECT COUNT(*) as c FROM (
           SELECT e.visitor_hash
           FROM analytics_events e
           WHERE ${trafficWhere}
           GROUP BY e.visitor_hash
           HAVING COUNT(DISTINCT SUBSTR(e.created_at, 1, 10)) > 1
              OR (CAST(strftime('%s', MAX(e.created_at)) AS INTEGER) - CAST(strftime('%s', MIN(e.created_at)) AS INTEGER)) >= 1800
         )`;
    const returningParams = sinceIso ? [...trafficParams, sinceIso] : [...trafficParams];

    const [
      totalUsersRow,
      newUsersRow,
      activeAnnRow,
      flaggedRow,
      cacheRow,
      trafficAggRow,
      returningRow,
      sessionAggRow,
      testEvAggRows,
      resultsAggRow,
      trendEvRows,
      trendSignupRows,
      trendResultRows,
      topPages,
      topReferrers,
      topCountries,
      byDevice,
      byBrowser,
      byLanguage,
      byMode,
      bySource,
      recentTests,
      flaggedResults,
      auditLogs,
      countryOptionsRows,
      languageOptionsRows,
    ] = await Promise.all([
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"),
      db.first<{ c: number }>(`SELECT COUNT(*) as c FROM users WHERE ${signupWhere}`, signupParams),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
      db.first<{ unique_visitors: number; page_views: number }>(
        `SELECT COUNT(DISTINCT e.visitor_hash) as unique_visitors,
                SUM(CASE WHEN e.event_type = 'page_view' THEN 1 ELSE 0 END) as page_views
         FROM analytics_events e
         WHERE ${trafficWhere}`,
        trafficParams
      ),
      db.first<{ c: number }>(returningSql, returningParams),
      db.first<{ sessions: number; bounces: number }>(
        `SELECT COUNT(*) as sessions,
                SUM(CASE WHEN cnt = 1 AND test_ev = 0 THEN 1 ELSE 0 END) as bounces
         FROM (
           SELECT ${SESSION_KEY_SQL} as sid,
                  COUNT(*) as cnt,
                  SUM(CASE WHEN e.event_type IN ('test_start', 'test_complete') THEN 1 ELSE 0 END) as test_ev
           FROM analytics_events e
           WHERE ${trafficWhere}
           GROUP BY sid
         )`,
        trafficParams
      ),
      db.all<{ event_type: string; total: number; unique_visitors: number }>(
        `SELECT e.event_type,
                COUNT(*) as total,
                COUNT(DISTINCT e.visitor_hash) as unique_visitors
         FROM analytics_events e
         WHERE ${testEventWhere} AND e.event_type IN ('test_start', 'test_complete')
         GROUP BY e.event_type`,
        testEventParams
      ),
      db.first<{
        total: number;
        signed_in: number;
        guest: number;
        avg_wpm: number;
        avg_acc: number;
        total_sec: number;
      }>(
        `SELECT COUNT(*) as total,
                SUM(CASE WHEN r.user_id IS NOT NULL THEN 1 ELSE 0 END) as signed_in,
                SUM(CASE WHEN r.user_id IS NULL THEN 1 ELSE 0 END) as guest,
                AVG(CASE WHEN r.is_flagged = 0 THEN r.wpm END) as avg_wpm,
                AVG(CASE WHEN r.is_flagged = 0 THEN r.accuracy END) as avg_acc,
                COALESCE(SUM(CASE WHEN r.is_flagged = 0 THEN r.duration_sec ELSE 0 END), 0) as total_sec
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}`,
        resultParams
      ),
      db.all<{ bucket: string; visitors: number; page_views: number; started: number; completed: number }>(
        `SELECT ${bucketExpr} as bucket,
                COUNT(DISTINCT e.visitor_hash) as visitors,
                SUM(CASE WHEN e.event_type = 'page_view' THEN 1 ELSE 0 END) as page_views,
                SUM(CASE WHEN e.event_type = 'test_start' THEN 1 ELSE 0 END) as started,
                SUM(CASE WHEN e.event_type = 'test_complete' THEN 1 ELSE 0 END) as completed
         FROM analytics_events e
         WHERE ${trafficWhere} AND e.created_at >= ?
         GROUP BY bucket
         HAVING bucket >= ?`,
        [sqlMod, ...trafficParams, trendStartUtcIso, trendStartBucket]
      ),
      db.all<{ bucket: string; cnt: number }>(
        `SELECT ${signupBucketExpr} as bucket, COUNT(*) as cnt
         FROM users
         WHERE ${signupWhere} AND created_at >= ?
         GROUP BY bucket
         HAVING bucket >= ?`,
        [sqlMod, ...signupParams, trendStartUtcIso, trendStartBucket]
      ),
      db.all<{ bucket: string; cnt: number }>(
        `SELECT ${resultBucketExpr} as bucket, COUNT(*) as cnt
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere} AND r.created_at >= ?
         GROUP BY bucket
         HAVING bucket >= ?`,
        [sqlMod, ...resultParams, trendStartUtcIso, trendStartBucket]
      ),
      db.all<{ path: string; views: number; visitors: number }>(
        `SELECT e.path,
                COUNT(*) as views,
                COUNT(DISTINCT e.visitor_hash) as visitors
         FROM analytics_events e
         WHERE ${trafficWhere} AND e.event_type = 'page_view'
         GROUP BY e.path
         ORDER BY views DESC
         LIMIT 10`,
        trafficParams
      ),
      db.all<{ host: string; views: number; visitors: number }>(
        `SELECT ${NORM_REF_SQL} as host,
                COUNT(*) as views,
                COUNT(DISTINCT e.visitor_hash) as visitors
         FROM analytics_events e
         WHERE ${trafficWhere} AND e.event_type = 'page_view'
         GROUP BY host
         ORDER BY visitors DESC, views DESC
         LIMIT 10`,
        trafficParams
      ),
      db.all<{ country: string; visitors: number; views: number }>(
        `SELECT e.country,
                COUNT(DISTINCT e.visitor_hash) as visitors,
                SUM(CASE WHEN e.event_type = 'page_view' THEN 1 ELSE 0 END) as views
         FROM analytics_events e
         WHERE ${trafficWhere} AND e.country != ''
         GROUP BY e.country
         ORDER BY visitors DESC
         LIMIT 12`,
        trafficParams
      ),
      db.all<{ device: string; visitors: number }>(
        `SELECT e.device, COUNT(DISTINCT e.visitor_hash) as visitors
         FROM analytics_events e
         WHERE ${trafficWhere}
         GROUP BY e.device
         ORDER BY visitors DESC`,
        trafficParams
      ),
      db.all<{ browser: string; visitors: number }>(
        `SELECT e.browser, COUNT(DISTINCT e.visitor_hash) as visitors
         FROM analytics_events e
         WHERE ${trafficWhere}
         GROUP BY e.browser
         ORDER BY visitors DESC
         LIMIT 10`,
        trafficParams
      ),
      db.all<{ language: string; count: number; avg_wpm: number; guest_count: number }>(
        `SELECT r.language,
                COUNT(*) as count,
                ROUND(AVG(CASE WHEN r.is_flagged = 0 THEN r.wpm END), 1) as avg_wpm,
                SUM(CASE WHEN r.user_id IS NULL THEN 1 ELSE 0 END) as guest_count
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}
         GROUP BY r.language
         ORDER BY count DESC
         LIMIT 14`,
        resultParams
      ),
      db.all<{ mode: string; count: number }>(
        `SELECT r.mode, COUNT(*) as count
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}
         GROUP BY r.mode
         ORDER BY count DESC`,
        resultParams
      ),
      db.all<{ source: string; count: number }>(
        `SELECT r.source, COUNT(*) as count
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}
         GROUP BY r.source
         ORDER BY count DESC`,
        resultParams
      ),
      db.all<Record<string, unknown>>(
        `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.accuracy,
                r.duration_sec, r.is_flagged, r.created_at, u.username
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}
         ORDER BY r.created_at DESC
         LIMIT 40`,
        resultParams
      ),
      db.all<Record<string, unknown>>(
        `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm, r.accuracy,
                r.consistency, r.chars_correct, r.chars_incorrect, r.chars_extra, r.chars_missed,
                r.duration_sec, r.flag_reason, r.created_at, u.username,
                CASE WHEN r.user_id IS NOT NULL THEN (
                  SELECT ROUND(AVG(tr.wpm), 1)
                  FROM test_results tr
                  WHERE tr.user_id = r.user_id AND tr.is_flagged = 0 AND tr.mode NOT IN ('custom', 'zen')
                ) ELSE NULL END AS clean_avg_wpm,
                CASE WHEN r.user_id IS NOT NULL THEN (
                  SELECT COUNT(*)
                  FROM test_results tr
                  WHERE tr.user_id = r.user_id AND tr.is_flagged = 1
                ) ELSE 0 END AS flagged_count
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.is_flagged = 1
         ORDER BY r.created_at DESC
         LIMIT 100`
      ),
      db.all<Record<string, unknown>>(
        `SELECT a.id, a.action, a.target_type, a.target_id, a.details_json, a.created_at, u.username as admin_username
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC
         LIMIT 50`
      ),
      db.all<{ country: string }>(
        "SELECT DISTINCT country FROM analytics_events WHERE country != '' ORDER BY country ASC"
      ),
      db.all<{ language: string }>(
        "SELECT DISTINCT language FROM test_results WHERE language != '' ORDER BY language ASC"
      ),
    ]);

    const uniqueVisitors = Number(trafficAggRow?.unique_visitors ?? 0);
    const pageViews = Number(trafficAggRow?.page_views ?? 0);
    const returningVisitors = Math.min(uniqueVisitors, Number(returningRow?.c ?? 0));
    const sessions = Number(sessionAggRow?.sessions ?? 0);
    const bounces = Number(sessionAggRow?.bounces ?? 0);
    const bounceRate = sessions > 0 ? round1((bounces / sessions) * 100) : 0;
    const pagesPerSession = sessions > 0 ? round1(pageViews / sessions) : 0;

    const startAgg = testEvAggRows.find((r) => r.event_type === "test_start");
    const completeAgg = testEvAggRows.find((r) => r.event_type === "test_complete");
    const testsStarted = Number(startAgg?.total ?? 0);
    const uniqueStarters = Number(startAgg?.unique_visitors ?? 0);
    const uniqueCompleters = Number(completeAgg?.unique_visitors ?? 0);
    const resultsTotal = Number(resultsAggRow?.total ?? 0);
    const testsCompletedFromEvents = Number(completeAgg?.total ?? 0);
    const testsCompleted =
      device !== "all" || country !== "all"
        ? testsCompletedFromEvents
        : Math.max(testsCompletedFromEvents, resultsTotal);

    const completionRate =
      testsStarted > 0 ? round1(Math.min(100, (testsCompletedFromEvents / testsStarted) * 100)) : 0;
    const engagementRate =
      uniqueVisitors > 0 ? round1(Math.min(100, (uniqueStarters / uniqueVisitors) * 100)) : 0;
    const newUsersInRange = Number(newUsersRow?.c ?? 0);

    // Zero-filled trend buckets (hourly for 24h, daily otherwise)
    const evByBucket = new Map(trendEvRows.map((r) => [r.bucket, r]));
    const signupByBucket = new Map(trendSignupRows.map((r) => [r.bucket, Number(r.cnt ?? 0)]));
    const resultByBucket = new Map(trendResultRows.map((r) => [r.bucket, Number(r.cnt ?? 0)]));

    const trendCount = trendGranularity === "hour" ? 24 : trendDays;
    const trend = Array.from({ length: trendCount }, (_, idx) => {
      const dt =
        trendGranularity === "hour"
          ? new Date(now - (trendCount - 1 - idx) * 60 * 60 * 1000 + offsetMs)
          : new Date(now - (trendCount - 1 - idx) * 24 * 60 * 60 * 1000 + offsetMs);
      const bucket =
        trendGranularity === "hour"
          ? dt.toISOString().slice(0, 13).replace("T", " ")
          : dt.toISOString().slice(0, 10);
      const label =
        trendGranularity === "hour"
          ? `${dt.toISOString().slice(11, 13)}:00`
          : dt.toISOString().slice(5, 10);
      const ev = evByBucket.get(bucket);
      const completedEv = Number(ev?.completed ?? 0);
      const completedRes =
        device !== "all" || country !== "all" ? 0 : resultByBucket.get(bucket) ?? 0;
      return {
        bucket,
        label,
        visitors: Number(ev?.visitors ?? 0),
        pageViews: Number(ev?.page_views ?? 0),
        started: Number(ev?.started ?? 0),
        completed: Math.max(completedEv, completedRes),
        signups: signupByBucket.get(bucket) ?? 0,
      };
    });

    return NextResponse.json({
      driver,
      filters: { range, device, country, language, playerType, excludeAdmin },
      filterOptions: {
        countries: countryOptionsRows.map((r) => r.country),
        languages: languageOptionsRows.map((r) => r.language),
      },
      metrics: {
        uniqueVisitors,
        returningVisitors,
        sessions,
        pageViews,
        pagesPerSession,
        bounceRate,
        engagementRate,
        testsStarted,
        testsCompleted,
        completionRate,
        signedInTests: Number(resultsAggRow?.signed_in ?? 0),
        guestTests: Number(resultsAggRow?.guest ?? 0),
        avgWpm: round1(Number(resultsAggRow?.avg_wpm ?? 0)),
        avgAccuracy: round1(Number(resultsAggRow?.avg_acc ?? 0)),
        totalTypingSec: Math.round(Number(resultsAggRow?.total_sec ?? 0)),
        totalUsers: Number(totalUsersRow?.c ?? 0),
        newUsersInRange,
        activeAnnouncements: Number(activeAnnRow?.c ?? 0),
        flaggedCount: Number(flaggedRow?.c ?? 0),
        cachedSnippets: Number(cacheRow?.c ?? 0),
      },
      funnel: {
        visited: uniqueVisitors,
        started: uniqueStarters,
        completed: uniqueCompleters,
        signedUp: newUsersInRange,
      },
      trendGranularity,
      trend,
      topPages: topPages.map((r) => ({
        path: r.path,
        views: Number(r.views),
        visitors: Number(r.visitors),
      })),
      topReferrers: topReferrers.map((r) => ({
        host: r.host,
        views: Number(r.views),
        visitors: Number(r.visitors),
      })),
      topCountries: topCountries.map((r) => ({
        country: r.country,
        visitors: Number(r.visitors),
        views: Number(r.views),
      })),
      byDevice: byDevice.map((r) => ({
        device: r.device,
        visitors: Number(r.visitors),
      })),
      byBrowser: byBrowser.map((r) => ({
        browser: r.browser,
        visitors: Number(r.visitors),
      })),
      byLanguage: byLanguage.map((r) => ({
        language: r.language,
        count: Number(r.count),
        avgWpm: Number(r.avg_wpm ?? 0),
        guestCount: Number(r.guest_count ?? 0),
      })),
      byMode: byMode.map((r) => ({ mode: r.mode, count: Number(r.count) })),
      bySource: bySource.map((r) => ({ source: r.source, count: Number(r.count) })),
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
        userId: r.user_id ? String(r.user_id) : null,
        username: r.username ? String(r.username) : "guest",
        language: String(r.language),
        mode: String(r.mode),
        subMode: String(r.sub_mode),
        wpm: Number(r.wpm),
        rawWpm: Number(r.raw_wpm),
        accuracy: Number(r.accuracy),
        consistency: Number(r.consistency ?? 0),
        charsCorrect: Number(r.chars_correct ?? 0),
        charsIncorrect: Number(r.chars_incorrect ?? 0),
        charsExtra: Number(r.chars_extra ?? 0),
        charsMissed: Number(r.chars_missed ?? 0),
        durationSec: Number(r.duration_sec),
        flagReason: r.flag_reason ? String(r.flag_reason) : "flagged",
        cleanAvgWpm:
          r.clean_avg_wpm !== null && r.clean_avg_wpm !== undefined
            ? Number(r.clean_avg_wpm)
            : null,
        flaggedCount: Number(r.flagged_count ?? 0),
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
