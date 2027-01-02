import { NextResponse } from "next/server";
import { getDb, getDbDriver } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { rankedResultsSql, round1 } from "@/lib/scoring";
import { isValidLanguage } from "@/lib/languages";
import { parseTzOffsetMinutes, toSqliteOffsetModifier } from "@/lib/timezone";

type RangeKey = "24h" | "7d" | "14d" | "30d" | "all";
type DeviceFilter = "all" | "desktop" | "mobile" | "tablet";
type PlayerFilter = "all" | "users" | "guests";

const VALID_RANGES = new Set<RangeKey>(["24h", "7d", "14d", "30d", "all"]);
const VALID_DEVICES = new Set<DeviceFilter>(["all", "desktop", "mobile", "tablet"]);
const VALID_PLAYERS = new Set<PlayerFilter>(["all", "users", "guests"]);

const OVERVIEW_CACHE_TTL_MS = 60_000;
const OVERVIEW_CACHE_MAX = 20;
const COUNTRY_CACHE_TTL_MS = 5 * 60_000;

const globalForOverview = globalThis as typeof globalThis & {
  __typercodesAdminOverviewCache?: Map<string, { data: unknown; expiresAt: number }>;
  __typercodesAdminCountriesCache?: { data: string[]; expiresAt: number };
};

function getOverviewCache() {
  if (!globalForOverview.__typercodesAdminOverviewCache) {
    globalForOverview.__typercodesAdminOverviewCache = new Map();
  }
  return globalForOverview.__typercodesAdminOverviewCache;
}

const REDDIT_HOSTS = new Set([
  "com.reddit.frontpage",
  "old.reddit.com",
  "out.reddit.com",
  "m.reddit.com",
  "amp.reddit.com",
  "np.reddit.com",
  "sh.reddit.com",
  "new.reddit.com",
]);
const TIKTOK_HOSTS = new Set([
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
  "com.zhiliaoapp.musically",
  "com.ss.android.ugc.trill",
]);
const YOUTUBE_HOSTS = new Set(["youtu.be", "m.youtube.com"]);
const X_HOSTS = new Set(["t.co", "twitter.com", "mobile.twitter.com"]);
const IG_HOSTS = new Set(["l.instagram.com", "m.instagram.com"]);
const FB_HOSTS = new Set(["l.facebook.com", "lm.facebook.com", "m.facebook.com"]);

function normalizeReferrerHost(raw: string): string {
  const h = (raw || "").trim().toLowerCase();
  if (!h) return "direct";
  if (REDDIT_HOSTS.has(h)) return "reddit.com";
  if (TIKTOK_HOSTS.has(h)) return "tiktok.com";
  if (YOUTUBE_HOSTS.has(h)) return "youtube.com";
  if (X_HOSTS.has(h)) return "x.com";
  if (IG_HOSTS.has(h)) return "instagram.com";
  if (FB_HOSTS.has(h)) return "facebook.com";
  if (h.startsWith("google.")) return "google.com";
  return h;
}

interface AnalyticsEventRow {
  event_type: string;
  path: string;
  referrer_host: string;
  language: string;
  device: string;
  browser: string;
  country: string;
  visitor_hash: string;
  session_id: string;
  created_at: string;
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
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
    const bypassCache = sp.get("fresh") === "1";

    const cacheKey = `${range}:${device}:${country}:${language}:${playerType}:${excludeAdmin ? 1 : 0}:${tzOffset}`;
    const cache = getOverviewCache();
    const now = Date.now();
    if (!bypassCache) {
      const hit = cache.get(cacheKey);
      if (hit && hit.expiresAt > now) {
        return NextResponse.json(hit.data);
      }
    }

    const [db, driver] = await Promise.all([getDb(), getDbDriver()]);
    const sqlMod = toSqliteOffsetModifier(tzOffset);
    const offsetMs = tzOffset * 60_000;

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
    const signupBucketExpr =
      trendGranularity === "hour"
        ? "SUBSTR(datetime(created_at, ?), 1, 13)"
        : "SUBSTR(datetime(created_at, ?), 1, 10)";
    const resultBucketExpr =
      trendGranularity === "hour"
        ? "SUBSTR(datetime(r.created_at, ?), 1, 13)"
        : "SUBSTR(datetime(r.created_at, ?), 1, 10)";

    const cachedCountries = globalForOverview.__typercodesAdminCountriesCache;
    const countriesPromise =
      !bypassCache && cachedCountries && cachedCountries.expiresAt > now
        ? Promise.resolve(cachedCountries.data)
        : db
            .all<{ country: string }>(
              "SELECT DISTINCT country FROM analytics_events WHERE country != '' ORDER BY country ASC"
            )
            .then((rows) => {
              const list = rows.map((r) => r.country);
              globalForOverview.__typercodesAdminCountriesCache = {
                data: list,
                expiresAt: now + COUNTRY_CACHE_TTL_MS,
              };
              return list;
            });

    const since24hIso = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const since7dIso = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const since30dIso = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

    // Single scan of analytics_events replaces 11 separate full-table scans
    const [
      totalUsersRow,
      newUsersRow,
      activeAnnRow,
      flaggedRow,
      openReportsRow,
      cacheRow,
      analyticsRows,
      resultsAggRow,
      trendSignupRows,
      trendResultRows,
      byLanguage,
      byMode,
      bySource,
      recentTests,
      flaggedResults,
      auditLogs,
      countryOptions,
      languageOptionsRows,
      activeUserWindowRow,
      wpmBucketRow,
      accBucketRow,
      peakHourRows,
      cohortUserRows,
    ] = await Promise.all([
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"),
      db.first<{ c: number }>(`SELECT COUNT(*) as c FROM users WHERE ${signupWhere}`, signupParams),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements WHERE is_active = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM test_results WHERE is_flagged = 1"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM reports WHERE status = 'open'"),
      db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
      db.all<AnalyticsEventRow>(
        `SELECT e.event_type, e.path, e.referrer_host, e.language, e.device, e.browser,
                e.country, e.visitor_hash, e.session_id, e.created_at
         FROM analytics_events e
         WHERE ${trafficWhere}`,
        trafficParams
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
                  WHERE tr.user_id = r.user_id AND ${rankedResultsSql("tr")}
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
      countriesPromise,
      db.all<{ language: string }>(
        "SELECT DISTINCT language FROM test_results WHERE language != '' ORDER BY language ASC"
      ),
      db.first<{ dau: number; wau: number; mau: number }>(
        `SELECT COUNT(DISTINCT CASE WHEN created_at >= ? THEN user_id END) AS dau,
                COUNT(DISTINCT CASE WHEN created_at >= ? THEN user_id END) AS wau,
                COUNT(DISTINCT CASE WHEN created_at >= ? THEN user_id END) AS mau
         FROM test_results
         WHERE user_id IS NOT NULL AND created_at >= ?`,
        [since24hIso, since7dIso, since30dIso, since30dIso]
      ),
      db.first<Record<string, number>>(
        `SELECT SUM(CASE WHEN r.wpm < 40 THEN 1 ELSE 0 END) AS b0,
                SUM(CASE WHEN r.wpm >= 40 AND r.wpm < 60 THEN 1 ELSE 0 END) AS b1,
                SUM(CASE WHEN r.wpm >= 60 AND r.wpm < 80 THEN 1 ELSE 0 END) AS b2,
                SUM(CASE WHEN r.wpm >= 80 AND r.wpm < 100 THEN 1 ELSE 0 END) AS b3,
                SUM(CASE WHEN r.wpm >= 100 AND r.wpm < 120 THEN 1 ELSE 0 END) AS b4,
                SUM(CASE WHEN r.wpm >= 120 AND r.wpm < 150 THEN 1 ELSE 0 END) AS b5,
                SUM(CASE WHEN r.wpm >= 150 THEN 1 ELSE 0 END) AS b6
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere} AND r.is_flagged = 0`,
        resultParams
      ),
      db.first<Record<string, number>>(
        `SELECT SUM(CASE WHEN r.accuracy < 80 THEN 1 ELSE 0 END) AS a0,
                SUM(CASE WHEN r.accuracy >= 80 AND r.accuracy < 90 THEN 1 ELSE 0 END) AS a1,
                SUM(CASE WHEN r.accuracy >= 90 AND r.accuracy < 95 THEN 1 ELSE 0 END) AS a2,
                SUM(CASE WHEN r.accuracy >= 95 AND r.accuracy < 98 THEN 1 ELSE 0 END) AS a3,
                SUM(CASE WHEN r.accuracy >= 98 AND r.accuracy < 100 THEN 1 ELSE 0 END) AS a4,
                SUM(CASE WHEN r.accuracy >= 100 THEN 1 ELSE 0 END) AS a5
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere} AND r.is_flagged = 0`,
        resultParams
      ),
      db.all<{ hr: number; cnt: number }>(
        `SELECT CAST(SUBSTR(datetime(r.created_at, ?), 12, 2) AS INTEGER) AS hr, COUNT(*) AS cnt
         FROM test_results r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${resultWhere}
         GROUP BY hr
         ORDER BY hr ASC`,
        [sqlMod, ...resultParams]
      ),
      db.all<{ created_at: string; last_active_at: string | null }>(
        `SELECT created_at, last_active_at FROM users WHERE created_at >= ?`,
        [since30dIso]
      ),
    ]);

    // Single-pass in-memory aggregation of all analytics_events metrics
    const uniqueVisitorSet = new Set<string>();
    const starterSet = new Set<string>();
    const completerSet = new Set<string>();
    let pageViews = 0;
    let testsStarted = 0;
    let testsCompletedFromEvents = 0;

    const visitorStats = new Map<string, { firstDay: string; multiDay: boolean; minTs: number; maxTs: number }>();
    const sessionStats = new Map<string, { count: number; hasTestEvent: boolean }>();
    const evTrendMap = new Map<string, { visitors: Set<string>; pageViews: number; started: number; completed: number }>();
    const pageMap = new Map<string, { views: number; visitors: Set<string> }>();
    const refMap = new Map<string, { views: number; visitors: Set<string> }>();
    const countryMap = new Map<string, { views: number; visitors: Set<string> }>();
    const deviceMap = new Map<string, Set<string>>();
    const browserMap = new Map<string, Set<string>>();

    for (const e of analyticsRows) {
      const vh = e.visitor_hash || "";
      const et = e.event_type;
      const createdAt = e.created_at || "";
      const day = createdAt.slice(0, 10);
      const ts = Date.parse(createdAt);

      if (vh) {
        uniqueVisitorSet.add(vh);
        let vs = visitorStats.get(vh);
        if (!vs) {
          vs = {
            firstDay: day,
            multiDay: false,
            minTs: Number.isFinite(ts) ? ts : 0,
            maxTs: Number.isFinite(ts) ? ts : 0,
          };
          visitorStats.set(vh, vs);
        } else {
          if (day && vs.firstDay && day !== vs.firstDay) vs.multiDay = true;
          if (Number.isFinite(ts)) {
            if (ts < vs.minTs) vs.minTs = ts;
            if (ts > vs.maxTs) vs.maxTs = ts;
          }
        }
      }

      const sid = e.session_id ? e.session_id : `${vh}:${createdAt.slice(0, 13)}`;
      let ss = sessionStats.get(sid);
      if (!ss) {
        ss = { count: 1, hasTestEvent: et === "test_start" || et === "test_complete" };
        sessionStats.set(sid, ss);
      } else {
        ss.count += 1;
        if (et === "test_start" || et === "test_complete") ss.hasTestEvent = true;
      }

      if (et === "page_view") {
        pageViews += 1;
        const p = e.path || "/";
        let pe = pageMap.get(p);
        if (!pe) {
          pe = { views: 0, visitors: new Set<string>() };
          pageMap.set(p, pe);
        }
        pe.views += 1;
        if (vh) pe.visitors.add(vh);

        const host = normalizeReferrerHost(e.referrer_host);
        let re = refMap.get(host);
        if (!re) {
          re = { views: 0, visitors: new Set<string>() };
          refMap.set(host, re);
        }
        re.views += 1;
        if (vh) re.visitors.add(vh);
      }

      const matchesLang = language === "all" || e.language === language;
      if (matchesLang) {
        if (et === "test_start") {
          testsStarted += 1;
          if (vh) starterSet.add(vh);
        } else if (et === "test_complete") {
          testsCompletedFromEvents += 1;
          if (vh) completerSet.add(vh);
        }
      }

      if (e.country) {
        let ce = countryMap.get(e.country);
        if (!ce) {
          ce = { views: 0, visitors: new Set<string>() };
          countryMap.set(e.country, ce);
        }
        if (et === "page_view") ce.views += 1;
        if (vh) ce.visitors.add(vh);
      }

      const dev = e.device || "desktop";
      let ds = deviceMap.get(dev);
      if (!ds) {
        ds = new Set<string>();
        deviceMap.set(dev, ds);
      }
      if (vh) ds.add(vh);

      const br = e.browser || "other";
      let bs = browserMap.get(br);
      if (!bs) {
        bs = new Set<string>();
        browserMap.set(br, bs);
      }
      if (vh) bs.add(vh);

      if (createdAt >= trendStartUtcIso && Number.isFinite(ts)) {
        const shiftedIso = new Date(ts + offsetMs).toISOString();
        const bucket =
          trendGranularity === "hour"
            ? shiftedIso.slice(0, 13).replace("T", " ")
            : shiftedIso.slice(0, 10);
        if (bucket >= trendStartBucket) {
          let te = evTrendMap.get(bucket);
          if (!te) {
            te = { visitors: new Set<string>(), pageViews: 0, started: 0, completed: 0 };
            evTrendMap.set(bucket, te);
          }
          if (vh) te.visitors.add(vh);
          if (et === "page_view") te.pageViews += 1;
          if (et === "test_start") te.started += 1;
          if (et === "test_complete") te.completed += 1;
        }
      }
    }

    const uniqueVisitors = uniqueVisitorSet.size;
    let returningVisitors = 0;
    for (const vs of visitorStats.values()) {
      if (vs.multiDay || vs.maxTs - vs.minTs >= 1800_000) returningVisitors += 1;
    }
    returningVisitors = Math.min(uniqueVisitors, returningVisitors);

    const sessions = sessionStats.size;
    let bounces = 0;
    for (const ss of sessionStats.values()) {
      if (ss.count === 1 && !ss.hasTestEvent) bounces += 1;
    }
    const bounceRate = sessions > 0 ? round1((bounces / sessions) * 100) : 0;
    const pagesPerSession = sessions > 0 ? round1(pageViews / sessions) : 0;

    const uniqueStarters = starterSet.size;
    const uniqueCompleters = completerSet.size;
    const resultsTotal = Number(resultsAggRow?.total ?? 0);
    const testsCompleted =
      device !== "all" || country !== "all"
        ? testsCompletedFromEvents
        : Math.max(testsCompletedFromEvents, resultsTotal);

    const completionRate =
      testsStarted > 0 ? round1(Math.min(100, (testsCompletedFromEvents / testsStarted) * 100)) : 0;
    const engagementRate =
      uniqueVisitors > 0 ? round1(Math.min(100, (uniqueStarters / uniqueVisitors) * 100)) : 0;
    const newUsersInRange = Number(newUsersRow?.c ?? 0);

    const topPages = Array.from(pageMap.entries())
      .map(([path, v]) => ({ path, views: v.views, visitors: v.visitors.size }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    const topReferrers = Array.from(refMap.entries())
      .map(([host, v]) => ({ host, views: v.views, visitors: v.visitors.size }))
      .sort((a, b) => (b.visitors !== a.visitors ? b.visitors - a.visitors : b.views - a.views))
      .slice(0, 10);

    const topCountries = Array.from(countryMap.entries())
      .map(([c, v]) => ({ country: c, visitors: v.visitors.size, views: v.views }))
      .sort((a, b) => b.visitors - a.visitors)
      .slice(0, 12);

    const byDevice = Array.from(deviceMap.entries())
      .map(([d, set]) => ({ device: d, visitors: set.size }))
      .sort((a, b) => b.visitors - a.visitors);

    const byBrowser = Array.from(browserMap.entries())
      .map(([b, set]) => ({ browser: b, visitors: set.size }))
      .sort((a, b) => b.visitors - a.visitors)
      .slice(0, 10);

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
      const ev = evTrendMap.get(bucket);
      const completedEv = ev ? ev.completed : 0;
      const completedRes =
        device !== "all" || country !== "all" ? 0 : resultByBucket.get(bucket) ?? 0;
      return {
        bucket,
        label,
        visitors: ev ? ev.visitors.size : 0,
        pageViews: ev ? ev.pageViews : 0,
        started: ev ? ev.started : 0,
        completed: Math.max(completedEv, completedRes),
        signups: signupByBucket.get(bucket) ?? 0,
      };
    });

    const dau = Number(activeUserWindowRow?.dau ?? 0);
    const wau = Number(activeUserWindowRow?.wau ?? 0);
    const mau = Number(activeUserWindowRow?.mau ?? 0);
    const dauMauRatio = mau > 0 ? round1((dau / mau) * 100) : 0;
    const signupConversionPct =
      uniqueVisitors > 0 ? round1((newUsersInRange / uniqueVisitors) * 100) : 0;

    const cohortDefs = [
      { label: "Last 7d", cutoff: now - 7 * 24 * 60 * 60 * 1000 },
      { label: "Last 14d", cutoff: now - 14 * 24 * 60 * 60 * 1000 },
      { label: "Last 30d", cutoff: now - 30 * 24 * 60 * 60 * 1000 },
    ];
    const retentionCohorts = cohortDefs.map((cd) => {
      let signups = 0;
      let retainedD1 = 0;
      let retainedD7 = 0;
      for (const u of cohortUserRows) {
        const createdMs = Date.parse(u.created_at || "");
        if (!Number.isFinite(createdMs) || createdMs < cd.cutoff) continue;
        signups += 1;
        const activeMs = Date.parse(u.last_active_at || "");
        if (Number.isFinite(activeMs)) {
          if (activeMs - createdMs >= 24 * 60 * 60 * 1000) retainedD1 += 1;
          if (activeMs - createdMs >= 7 * 24 * 60 * 60 * 1000) retainedD7 += 1;
        }
      }
      return { label: cd.label, signups, retainedD1, retainedD7 };
    });

    const wpmBuckets = [
      { label: "0–39", count: Number(wpmBucketRow?.b0 ?? 0) },
      { label: "40–59", count: Number(wpmBucketRow?.b1 ?? 0) },
      { label: "60–79", count: Number(wpmBucketRow?.b2 ?? 0) },
      { label: "80–99", count: Number(wpmBucketRow?.b3 ?? 0) },
      { label: "100–119", count: Number(wpmBucketRow?.b4 ?? 0) },
      { label: "120–149", count: Number(wpmBucketRow?.b5 ?? 0) },
      { label: "150+", count: Number(wpmBucketRow?.b6 ?? 0) },
    ];
    const accBuckets = [
      { label: "<80%", count: Number(accBucketRow?.a0 ?? 0) },
      { label: "80–89%", count: Number(accBucketRow?.a1 ?? 0) },
      { label: "90–94%", count: Number(accBucketRow?.a2 ?? 0) },
      { label: "95–97%", count: Number(accBucketRow?.a3 ?? 0) },
      { label: "98–99%", count: Number(accBucketRow?.a4 ?? 0) },
      { label: "100%", count: Number(accBucketRow?.a5 ?? 0) },
    ];
    const peakHourMap = new Map(peakHourRows.map((r) => [Number(r.hr), Number(r.cnt ?? 0)]));
    const peakHours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      count: peakHourMap.get(hour) ?? 0,
    }));

    const payload = {
      driver,
      filters: { range, device, country, language, playerType, excludeAdmin },
      filterOptions: {
        countries: countryOptions,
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
        openReportsCount: Number(openReportsRow?.c ?? 0),
        cachedSnippets: Number(cacheRow?.c ?? 0),
      },
      insights: {
        dau,
        wau,
        mau,
        dauMauRatio,
        signupConversionPct,
        retentionCohorts,
        wpmBuckets,
        accBuckets,
        peakHours,
      },
      funnel: {
        visited: uniqueVisitors,
        started: uniqueStarters,
        completed: uniqueCompleters,
        signedUp: newUsersInRange,
      },
      trendGranularity,
      trend,
      topPages,
      topReferrers,
      topCountries,
      byDevice,
      byBrowser,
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
    };

    if (cache.size >= OVERVIEW_CACHE_MAX) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(cacheKey, { data: payload, expiresAt: now + OVERVIEW_CACHE_TTL_MS });

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[api/admin/overview] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
