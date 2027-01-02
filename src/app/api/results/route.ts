import { NextResponse } from "next/server";
import { getDb, getSiteSettings, invalidateChampionCache, touchUserActivity } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, invalidateSessionCache, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { coreCodeLanguagesSql, isCoreCodeLanguage, isValidLanguage, LANGUAGE_MAP } from "@/lib/languages";
import {
  computeAchievements,
  getTypingTier,
  parseIdList,
  type AchievementIconKind,
  type AchievementRarity,
  type TypingTierIconKind,
} from "@/lib/gamification";
import { createUserNotification } from "@/lib/notifications";
import { saveBoundedReplay } from "@/lib/replayDb";
import { compileReplayTimeline, sanitizeReplayPayload } from "@/lib/replay";
import { syncUserDiscordRoles } from "@/lib/discord";
import { runInBackground } from "@/lib/env";
import {
  evaluateAntiCheat,
  getIncompleteTestReason,
  isLeaderboardEligible,
  isStandardLeaderboardRun,
  mergeSyntaxDna,
  rankedResultsSql,
  round1,
} from "@/lib/scoring";
import { computeStreaksFromDates, nextStreakState } from "@/lib/streaks";
import { dayStringForOffset, parseTzOffsetMinutes, resolveValidatedLocalDate, toSqliteOffsetModifier } from "@/lib/timezone";
import { calculateTestXp, getLevelProgress } from "@/lib/xp";
import type { CodeSource, SyntaxDnaEntry, TestMode, XpGainPayload } from "@/lib/types";

const VALID_MODES = new Set<TestMode>(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);
const VALID_SOURCES = new Set<CodeSource>(["procedural", "github", "custom"]);

function safeParseDna(raw: unknown): SyntaxDnaEntry[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const url = new URL(req.url);
  const db = await getDb();
  if (url.searchParams.get("pbs") === "1") {
    const rows = await db.all<{
      language: string;
      mode: string;
      sub_mode: string;
      best_wpm: number;
    }>(
      `SELECT language, mode, sub_mode, MAX(wpm) AS best_wpm
       FROM test_results
       WHERE user_id = ? AND ${rankedResultsSql()}
       GROUP BY language, mode, sub_mode`,
      [user.id]
    );
    const pbs: Record<string, number> = {};
    for (const r of rows) {
      pbs[`${r.language}:${r.mode}:${r.sub_mode}`] = Number(r.best_wpm);
    }
    return NextResponse.json({ pbs }, { headers: { "Cache-Control": "no-store" } });
  }
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 30)));
  const rows = await db.all<Record<string, unknown>>(
    `SELECT id, user_id, language, mode, sub_mode, source, wpm, raw_wpm, cpm,
            accuracy, consistency, chars_correct, chars_incorrect, chars_extra,
            chars_missed, duration_sec, syntax_dna_json, is_flagged, flag_reason,
            daily_date, created_at
     FROM test_results
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    [user.id, limit]
  );
  return NextResponse.json({
    results: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      language: r.language,
      mode: r.mode,
      subMode: r.sub_mode,
      source: r.source,
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      cpm: Number(r.cpm),
      accuracy: Number(r.accuracy),
      consistency: Number(r.consistency),
      charsCorrect: Number(r.chars_correct),
      charsIncorrect: Number(r.chars_incorrect),
      charsExtra: Number(r.chars_extra),
      charsMissed: Number(r.chars_missed),
      durationSec: Number(r.duration_sec),
      syntaxDna: safeParseDna(r.syntax_dna_json),
      isFlagged: Boolean(r.is_flagged),
      flagReason: r.flag_reason ?? null,
      dailyDate: r.daily_date ?? null,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language = typeof body.language === "string" && isValidLanguage(body.language) ? body.language : null;
  const mode = typeof body.mode === "string" && VALID_MODES.has(body.mode as TestMode) ? (body.mode as TestMode) : null;
  const subMode = typeof body.subMode === "string" ? body.subMode.slice(0, 32) : "";
  const source = typeof body.source === "string" && VALID_SOURCES.has(body.source as CodeSource) ? (body.source as CodeSource) : "procedural";

  if (!language || !mode) {
    return NextResponse.json({ error: "Valid language and mode are required." }, { status: 400 });
  }

  const wpm = round1(Math.max(0, Number(body.wpm || 0)));
  const rawWpm = round1(Math.max(0, Number(body.rawWpm || 0)));
  const cpm = Math.max(0, Math.round(Number(body.cpm || 0)));
  const accuracy = round1(Math.max(0, Math.min(100, Number(body.accuracy || 0))));
  const consistency = round1(Math.max(0, Math.min(100, Number(body.consistency || 0))));
  const charsCorrect = Math.max(0, Math.floor(Number(body.charsCorrect || 0)));
  const charsIncorrect = Math.max(0, Math.floor(Number(body.charsIncorrect || 0)));
  const charsExtra = Math.max(0, Math.floor(Number(body.charsExtra || 0)));
  const charsMissed = Math.max(0, Math.floor(Number(body.charsMissed || 0)));
  const durationSec = round1(Math.max(0, Number(body.durationSec || 0)));
  const tzOffset = parseTzOffsetMinutes(body.tzOffset);
  const dailyDate = mode === "daily" ? resolveValidatedLocalDate(body.dailyDate) : null;
  const syntaxDna = Array.isArray(body.syntaxDna)
    ? mergeSyntaxDna((body.syntaxDna as SyntaxDnaEntry[]).slice(0, 100))
    : [];
  const rawTimeline = Array.isArray(body.timeline) ? body.timeline.slice(0, 180) : [];
  const timeline = rawTimeline
    .map((pt) => {
      const p = pt && typeof pt === "object" ? (pt as Record<string, unknown>) : {};
      return {
        sec: Math.max(0, Number(p.sec || 0)),
        wpm: Math.max(0, Number(p.wpm || 0)),
        raw: Math.max(0, Number(p.raw || 0)),
        errors: Math.max(0, Math.floor(Number(p.errors || 0))),
      };
    })
    .filter((p) => Number.isFinite(p.wpm) && Number.isFinite(p.raw));
  const rawTel =
    body.telemetry && typeof body.telemetry === "object"
      ? (body.telemetry as Record<string, unknown>)
      : null;
  const numOrUndef = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const telemetry = rawTel
    ? {
        untrustedEvents: numOrUndef(rawTel.untrustedEvents),
        pasteAttempts: numOrUndef(rawTel.pasteAttempts),
        maxBurstChars: numOrUndef(rawTel.maxBurstChars),
        intervalSampleCount: numOrUndef(rawTel.intervalSampleCount),
        intervalMeanMs: numOrUndef(rawTel.intervalMeanMs),
        intervalStdDevMs: numOrUndef(rawTel.intervalStdDevMs),
        intervalMinMs: numOrUndef(rawTel.intervalMinMs),
        dwellMeanMs: numOrUndef(rawTel.dwellMeanMs),
        dwellStdDevMs: numOrUndef(rawTel.dwellStdDevMs),
        imeComposed: rawTel.imeComposed === true,
        inputDevice:
          rawTel.inputDevice === "touch" || rawTel.inputDevice === "mixed"
            ? (rawTel.inputDevice as "touch" | "mixed")
            : ("keyboard" as const),
      }
    : undefined;

  const discardReason = getIncompleteTestReason({
    durationSec,
    charsCorrect,
    charsIncorrect,
    charsExtra,
  });
  if (discardReason) {
    return NextResponse.json(
      {
        saved: false,
        discarded: true,
        discardReason,
        isFlagged: false,
        flagReason: null,
        isNewPb: false,
      },
      { status: 200 }
    );
  }

  const user = await getCurrentUser();
  if (user) {
    touchUserActivity(user.id);
  }
  const siteSettings = await getSiteSettings();
  if (siteSettings.maintenanceMode && user?.role !== "admin") {
    return NextResponse.json({ error: "Site is currently under maintenance." }, { status: 503 });
  }
  const db = await getDb();
  const practiceOnly = body.practiceOnly === true;
  const isRankedMode = !practiceOnly && isStandardLeaderboardRun(mode, subMode, source);

  const sanitizedReplay = sanitizeReplayPayload(body.targetCode, body.replayFrames);
  let replaySummary:
    | {
        eventCount: number;
        durationMs: number;
        computedCharsCorrect: number;
        backspaceCount: number;
        maxPasteJump: number;
        nonMonotonicTimestamps: number;
      }
    | null = null;
  if (sanitizedReplay) {
    let maxPasteJump = 0;
    let nonMonotonicTimestamps = 0;
    if (Array.isArray(body.replayFrames)) {
      for (const rawFrame of body.replayFrames) {
        if (!Array.isArray(rawFrame) || rawFrame.length < 2) continue;
        const dt = Number(rawFrame[0]);
        if (Number.isFinite(dt) && dt < 0) nonMonotonicTimestamps += 1;
        if (typeof rawFrame[1] === "string" && !rawFrame[1].startsWith("\n")) {
          if (rawFrame[1].length > maxPasteJump) maxPasteJump = rawFrame[1].length;
        }
      }
    }
    const compiled = compileReplayTimeline(sanitizedReplay.targetCode, sanitizedReplay.frames);
    const lastStep = compiled.steps[compiled.steps.length - 1];
    replaySummary = {
      eventCount: sanitizedReplay.frames.length,
      durationMs: compiled.totalDurationMs,
      computedCharsCorrect: lastStep ? lastStep.correctChars : 0,
      backspaceCount: lastStep ? lastStep.backspaces : 0,
      maxPasteJump,
      nonMonotonicTimestamps,
    };
  }

  let playerBaseline: { cleanTests: number; avgWpm: number; bestWpm: number } | null = null;
  if (user && isRankedMode) {
    const baseRow = await db.first<{ clean_tests: number; avg_wpm: number; best_wpm: number }>(
      `SELECT COUNT(*) AS clean_tests,
              COALESCE(AVG(wpm), 0) AS avg_wpm,
              COALESCE(MAX(wpm), 0) AS best_wpm
       FROM test_results
       WHERE user_id = ? AND ${rankedResultsSql()}`,
      [user.id]
    );
    if (baseRow && Number(baseRow.clean_tests) > 0) {
      playerBaseline = {
        cleanTests: Number(baseRow.clean_tests),
        avgWpm: Number(baseRow.avg_wpm),
        bestWpm: Number(baseRow.best_wpm),
      };
    }
  }

  const isAdminAutoWrite = Boolean(user?.role === "admin" && body.adminAutoWrite === true);
  const check = isAdminAutoWrite
    ? { outcome: "clean" as const, isInvalid: false, isFlagged: false, severity: null, score: 0, reasons: [], signals: [], flagReason: null }
    : evaluateAntiCheat({
        wpm,
        rawWpm,
        cpm,
        accuracy,
        consistency,
        charsCorrect,
        charsIncorrect,
        charsExtra,
        charsMissed,
        durationSec,
        language,
        mode,
        subMode,
        source,
        practiceOnly,
        targetCode: typeof body.targetCode === "string" ? body.targetCode.slice(0, 4000) : undefined,
        timeline,
        telemetry,
        replaySummary,
        playerBaseline,
      });

  if (check.isInvalid) {
    return NextResponse.json(
      {
        saved: false,
        discarded: true,
        discardReason: "invalid low-accuracy / key-spam run (auto-excluded)",
        isInvalid: true,
        isFlagged: false,
        flagReason: null,
        isNewPb: false,
      },
      { status: 200 }
    );
  }

  let isNewPb = false;
  let prevOverallChamp: { user_id: string; wpm: number } | null = null;
  let prevLangChamp: { user_id: string; wpm: number } | null = null;
  let prevAgg: {
    total_tests: number;
    best_wpm: number;
    max_accuracy: number;
    total_time_sec: number;
    distinct_languages: number;
    github_tests: number;
    has_lang: number;
    perfect_runs: number;
    max_consistency: number;
    daily_tests: number;
  } | null = null;
  let userMeta: {
    level_override: string;
    granted_achievements_json: string;
    revoked_achievements_json: string;
    streak_current: number;
    streak_longest: number;
    streak_last_day: string;
    xp: number;
  } | null = null;

  if (!user) {
    const ip = getClientIp(req);
    const rl = await checkPersistentRateLimit(`results_guest:${ip}`, 40, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { saved: false, reason: "rate_limited", isFlagged: check.isFlagged, isNewPb: false },
        { status: 429 }
      );
    }
  } else {
    const rl = await checkPersistentRateLimit(`results_user:${user.id}`, 60, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { saved: false, reason: "rate_limited", isFlagged: check.isFlagged, isNewPb: false },
        { status: 429 }
      );
    }
  }
  if (user && isRankedMode && !check.isFlagged) {
    const [prevBest, overallChampRow, langChampRow, aggRow, metaRow] = await Promise.all([
      db.first<{ best_wpm: number | null }>(
        `SELECT MAX(wpm) as best_wpm
         FROM test_results
         WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ? AND is_flagged = 0`,
        [user.id, language, mode, subMode]
      ),
      db.first<{ user_id: string; wpm: number }>(
        `SELECT r.user_id, r.wpm
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE ${rankedResultsSql("r")}
           AND ${coreCodeLanguagesSql("r")}
           AND r.user_id IS NOT NULL
           AND u.is_banned = 0
           AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
         ORDER BY r.wpm DESC, r.accuracy DESC, r.created_at ASC
         LIMIT 1`
      ),
      db.first<{ user_id: string; wpm: number }>(
        `SELECT r.user_id, r.wpm
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE ${rankedResultsSql("r")}
           AND r.language = ?
           AND r.user_id IS NOT NULL
           AND u.is_banned = 0
           AND u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
         ORDER BY r.wpm DESC, r.accuracy DESC, r.created_at ASC
         LIMIT 1`,
        [language]
      ),
      db.first<{
        total_tests: number;
        best_wpm: number;
        max_accuracy: number;
        total_time_sec: number;
        distinct_languages: number;
        github_tests: number;
        has_lang: number;
        perfect_runs: number;
        max_consistency: number;
        daily_tests: number;
      }>(
        `SELECT COUNT(*) AS total_tests,
                COALESCE(MAX(wpm), 0) AS best_wpm,
                COALESCE(MAX(accuracy), 0) AS max_accuracy,
                COALESCE(SUM(duration_sec), 0) AS total_time_sec,
                COUNT(DISTINCT language) AS distinct_languages,
                SUM(CASE WHEN source = 'github' THEN 1 ELSE 0 END) AS github_tests,
                SUM(CASE WHEN language = ? THEN 1 ELSE 0 END) AS has_lang,
                SUM(CASE WHEN accuracy >= 100 AND duration_sec >= 10 THEN 1 ELSE 0 END) AS perfect_runs,
                COALESCE(MAX(CASE WHEN duration_sec >= 15 THEN consistency ELSE 0 END), 0) AS max_consistency,
                SUM(CASE WHEN mode = 'daily' THEN 1 ELSE 0 END) AS daily_tests
         FROM test_results
         WHERE user_id = ? AND ${rankedResultsSql()}`,
        [language, user.id]
      ),
      db.first<{
        level_override: string;
        granted_achievements_json: string;
        revoked_achievements_json: string;
        streak_current: number;
        streak_longest: number;
        streak_last_day: string;
        xp: number;
      }>(
        `SELECT level_override, granted_achievements_json, revoked_achievements_json,
                streak_current, streak_longest, streak_last_day, COALESCE(xp, 0) AS xp
         FROM users
         WHERE id = ?`,
        [user.id]
      ),
    ]);
    const prev = prevBest?.best_wpm !== null && prevBest?.best_wpm !== undefined ? Number(prevBest.best_wpm) : null;
    isNewPb = prev === null || wpm > prev;
    prevOverallChamp = overallChampRow;
    prevLangChamp = langChampRow;
    prevAgg = aggRow;
    userMeta = metaRow;
  }

  const id = newId();
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO test_results
     (id, user_id, language, mode, sub_mode, source, wpm, raw_wpm, cpm, accuracy, consistency,
      chars_correct, chars_incorrect, chars_extra, chars_missed, duration_sec, syntax_dna_json,
      is_flagged, flag_reason, daily_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      user ? user.id : null,
      language,
      mode,
      subMode,
      source,
      wpm,
      rawWpm,
      cpm,
      accuracy,
      consistency,
      charsCorrect,
      charsIncorrect,
      charsExtra,
      charsMissed,
      durationSec,
      JSON.stringify(syntaxDna),
      check.isFlagged ? 1 : 0,
      check.flagReason,
      dailyDate,
      now,
    ]
  );

  let replaySaved = false;
  if (check.isFlagged || (user && isRankedMode && !check.isFlagged && isNewPb)) {
    const rawTarget = typeof body.targetCode === "string" ? body.targetCode : "";
    const typedLen =
      typeof body.typedCode === "string" ? body.typedCode.length : charsCorrect + charsIncorrect;
    const trimmedTarget = rawTarget.slice(0, Math.min(6000, Math.max(typedLen + 140, 400)));
    replaySaved = await saveBoundedReplay({
      resultId: id,
      userId: user ? user.id : null,
      language,
      mode,
      subMode,
      isFlagged: check.isFlagged,
      isNewPb,
      targetCode: trimmedTarget,
      frames: body.replayFrames,
      createdAt: now,
    }).catch(() => false);
  }

  let streakInfo: { current: number; longest: number } | undefined;
  let notificationsCreated = 0;
  let unlockedAchievements: Array<{
    id: string;
    title: string;
    description: string;
    icon: AchievementIconKind;
    rarity: AchievementRarity;
  }> = [];
  let rankUp: { from: string; to: string; icon: TypingTierIconKind } | null = null;
  let streakMilestone: number | null = null;
  let xpGain: XpGainPayload | null = null;
  let todayTimeSec: number | undefined;
  let dailyRank: number | null = null;
  if (user && isRankedMode && !check.isFlagged) {
    if (isNewPb) {
      invalidateChampionCache();
    }
    const prevLastDay = String(userMeta?.streak_last_day ?? "");
    const localToday = dayStringForOffset(new Date(), tzOffset);
    const isFirstToday = prevLastDay !== localToday;

    let nextStreak: { current: number; longest: number; lastDay: string };
    if (userMeta?.streak_last_day) {
      nextStreak = nextStreakState(
        Number(userMeta.streak_current ?? 0),
        Number(userMeta.streak_longest ?? 0),
        String(userMeta.streak_last_day ?? ""),
        new Date(),
        tzOffset
      );
    } else {
      const dateRows = await db.all<{ created_at: string }>(
        `SELECT created_at FROM test_results WHERE user_id = ? AND ${rankedResultsSql()} ORDER BY created_at DESC LIMIT 365`,
        [user.id]
      );
      const backfilled = computeStreaksFromDates(
        dateRows.map((r) => String(r.created_at)),
        new Date(),
        tzOffset
      );
      nextStreak = {
        current: backfilled.current,
        longest: backfilled.longest,
        lastDay: backfilled.lastDay,
      };
    }

    const prevXp = Math.max(0, Number(userMeta?.xp ?? 0));
    const computedXp = calculateTestXp({
      durationSec,
      accuracy,
      isDaily: mode === "daily",
      isNewPb,
      streakCurrent: nextStreak.current,
      isFirstToday,
    });
    const nextXp = prevXp + computedXp.total;
    xpGain = {
      total: computedXp.total,
      breakdown: computedXp.breakdown,
      prevXp,
      nextXp,
      prevLevel: getLevelProgress(prevXp).level,
      nextLevel: getLevelProgress(nextXp).level,
    };

    await db.run(
      "UPDATE users SET streak_current = ?, streak_longest = ?, streak_last_day = ?, xp = COALESCE(xp, 0) + ? WHERE id = ?",
      [nextStreak.current, nextStreak.longest, nextStreak.lastDay, computedXp.total, user.id]
    );
    invalidateSessionCache(user.id);
    streakInfo = { current: nextStreak.current, longest: nextStreak.longest };

    try {
      const sqlMod = toSqliteOffsetModifier(tzOffset);
      const todayRow = await db.first<{ total_sec: number }>(
        `SELECT COALESCE(SUM(duration_sec), 0) AS total_sec
         FROM test_results
         WHERE user_id = ? AND is_flagged = 0
           AND date(created_at, ?) = ?`,
        [user.id, sqlMod, localToday]
      );
      todayTimeSec = Math.round(Number(todayRow?.total_sec ?? durationSec));
      const eligibleForLb = isLeaderboardEligible(
        Number(prevAgg?.total_time_sec ?? 0) + (isRankedMode ? durationSec : 0)
      );
      if (mode === "daily" && dailyDate && eligibleForLb) {
        const rankRow = await db.first<{ ahead: number }>(
          `SELECT COUNT(*) AS ahead
           FROM (
             SELECT r.user_id, MAX(r.wpm) AS best_wpm
             FROM test_results r
             WHERE ${rankedResultsSql("r")}
               AND r.daily_date = ?
               AND r.user_id IS NOT NULL
               AND r.user_id IN (
                 SELECT er.user_id
                 FROM test_results er
                 WHERE ${rankedResultsSql("er")} AND er.user_id IS NOT NULL
                 GROUP BY er.user_id
                 HAVING SUM(er.duration_sec) >= 600
               )
             GROUP BY r.user_id
           )
           WHERE best_wpm > ?`,
          [dailyDate, wpm]
        );
        dailyRank = Number(rankRow?.ahead ?? 0) + 1;
      }
    } catch {
      // non-fatal display metadata
    }

    // Fire automatic personal Inbox & Notification events without blocking/failing result saves
    try {
      const langName = LANGUAGE_MAP[language]?.name || language;
      const visibleOnLeaderboard =
        !user.privacy.isPrivate &&
        user.privacy.showOnLeaderboard !== false &&
        isLeaderboardEligible(Number(prevAgg?.total_time_sec ?? 0) + (isRankedMode ? durationSec : 0));

      // 1. #1 Leaderboard overtaken (Inbox to previous #1) / claimed (Notification to user)
      if (
        visibleOnLeaderboard &&
        isCoreCodeLanguage(language) &&
        prevOverallChamp &&
        String(prevOverallChamp.user_id) !== user.id &&
        wpm > Number(prevOverallChamp.wpm)
      ) {
        await Promise.all([
          createUserNotification({
            userId: String(prevOverallChamp.user_id),
            category: "inbox",
            tag: "#1 overtaken",
            title: "Your #1 overall spot was overtaken!",
            message: `${user.username} hit ${Math.round(wpm)} wpm in ${langName}, beating your ${Math.round(Number(prevOverallChamp.wpm))} wpm record.`,
            linkText: "view leaderboard",
            linkUrl: "/leaderboard",
          }),
          createUserNotification({
            userId: user.id,
            category: "notification",
            tag: "rank #1",
            title: "You claimed #1 overall!",
            message: `Your ${Math.round(wpm)} wpm run in ${langName} put you at the top of the global leaderboard.`,
            linkText: "view leaderboard",
            linkUrl: "/leaderboard",
          }),
        ]);
        notificationsCreated += 1;
      } else if (
        visibleOnLeaderboard &&
        prevLangChamp &&
        String(prevLangChamp.user_id) !== user.id &&
        wpm > Number(prevLangChamp.wpm)
      ) {
        await createUserNotification({
          userId: String(prevLangChamp.user_id),
          category: "inbox",
          tag: "#1 overtaken",
          title: `Your #1 ${langName} spot was overtaken!`,
          message: `${user.username} scored ${Math.round(wpm)} wpm in ${langName}, passing your ${Math.round(Number(prevLangChamp.wpm))} wpm.`,
          linkText: "view leaderboard",
          linkUrl: "/leaderboard",
        });
      }

      // 2. Rank tier unlocked (Notification)
      const prevBestWpm = Number(prevAgg?.best_wpm ?? 0);
      if (!String(userMeta?.level_override ?? "").trim()) {
        const prevTier = getTypingTier(prevBestWpm);
        const nextTier = getTypingTier(Math.max(prevBestWpm, wpm));
        if (nextTier.id !== prevTier.id) {
          rankUp = { from: prevTier.label, to: nextTier.label, icon: nextTier.icon };
          await createUserNotification({
            userId: user.id,
            category: "notification",
            tag: "rank up",
            title: `Rank up: ${nextTier.label}!`,
            message: `You leveled up from ${prevTier.label} to ${nextTier.label} with a ${Math.round(wpm)} wpm run in ${langName}.`,
            linkText: "view profile",
            linkUrl: "/profile",
          });
          notificationsCreated += 1;
        }
      }

      // 3. New achievements unlocked (Notification)
      const grantedIds = parseIdList(userMeta?.granted_achievements_json);
      const revokedIds = parseIdList(userMeta?.revoked_achievements_json);
      const prevTotalTests = Number(prevAgg?.total_tests ?? 0);
      const prevMaxAccuracy = Number(prevAgg?.max_accuracy ?? 0);
      const prevTotalTimeSec = Number(prevAgg?.total_time_sec ?? 0);
      const prevDistinctLangs = Number(prevAgg?.distinct_languages ?? 0);
      const prevGithubTests = Number(prevAgg?.github_tests ?? 0);
      const hadLang = Number(prevAgg?.has_lang ?? 0) > 0;
      const prevPerfectRuns = Number(prevAgg?.perfect_runs ?? 0);
      const prevMaxConsistency = Number(prevAgg?.max_consistency ?? 0);
      const prevDailyTests = Number(prevAgg?.daily_tests ?? 0);
      const prevLongestStreak = Number(userMeta?.streak_longest ?? 0);

      const prevAch = computeAchievements({
        username: user.username,
        totalTests: prevTotalTests,
        bestWpm: prevBestWpm,
        maxAccuracy: prevMaxAccuracy,
        totalTimeSec: prevTotalTimeSec,
        distinctLanguages: prevDistinctLangs,
        githubTests: prevGithubTests,
        perfectRuns: prevPerfectRuns,
        maxConsistency: prevMaxConsistency,
        longestStreak: prevLongestStreak,
        dailyTests: prevDailyTests,
        grantedIds,
        revokedIds,
      });
      const prevUnlockedIds = new Set(prevAch.filter((a) => a.unlocked).map((a) => a.id));

      const nextAch = computeAchievements({
        username: user.username,
        totalTests: prevTotalTests + 1,
        bestWpm: Math.max(prevBestWpm, wpm),
        maxAccuracy: Math.max(prevMaxAccuracy, accuracy),
        totalTimeSec: prevTotalTimeSec + durationSec,
        distinctLanguages: prevDistinctLangs + (hadLang ? 0 : 1),
        githubTests: prevGithubTests + (source === "github" ? 1 : 0),
        perfectRuns: prevPerfectRuns + (accuracy >= 100 && durationSec >= 10 ? 1 : 0),
        maxConsistency: durationSec >= 15 ? Math.max(prevMaxConsistency, consistency) : prevMaxConsistency,
        longestStreak: nextStreak.longest,
        dailyTests: prevDailyTests + (mode === "daily" ? 1 : 0),
        grantedIds,
        revokedIds,
      });
      const newlyUnlocked = nextAch.filter((a) => a.unlocked && !prevUnlockedIds.has(a.id));

      if (newlyUnlocked.length > 0) {
        unlockedAchievements = newlyUnlocked.map((a) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          icon: a.icon,
          rarity: a.rarity,
        }));
        const direct = newlyUnlocked.length > 3 ? newlyUnlocked.slice(0, 2) : newlyUnlocked;
        for (const ach of direct) {
          await createUserNotification({
            userId: user.id,
            category: "notification",
            tag: "achievement",
            title: `Achievement unlocked: ${ach.title}`,
            message: ach.description,
            linkText: "view profile",
            linkUrl: "/profile",
          });
          notificationsCreated += 1;
        }
        if (newlyUnlocked.length > 3) {
          const rest = newlyUnlocked.length - 2;
          await createUserNotification({
            userId: user.id,
            category: "notification",
            tag: "achievement",
            title: `+${rest} more achievements unlocked`,
            message: newlyUnlocked
              .slice(2)
              .map((a) => a.title)
              .join(", "),
            linkText: "view profile",
            linkUrl: "/profile",
          });
          notificationsCreated += 1;
        }
      }

      // 4. Streak milestone (Notification)
      const prevStreakCurrent = Number(userMeta?.streak_current ?? 0);
      if (
        nextStreak.current > prevStreakCurrent &&
        [7, 14, 30, 60, 100, 365].includes(nextStreak.current)
      ) {
        streakMilestone = nextStreak.current;
        await createUserNotification({
          userId: user.id,
          category: "notification",
          tag: "streak",
          title: `${nextStreak.current}-day coding streak!`,
          message: `You've kept your daily coding streak alive for ${nextStreak.current} days in a row.`,
          linkText: "view profile",
          linkUrl: "/profile",
        });
        notificationsCreated += 1;
      }
    } catch {
      // Never fail saving a test result due to notification errors
    }

    // Best-effort silent automatic Discord role sync on ranked PB or #1 overtake
    const tookOverallFirst = Boolean(
      isCoreCodeLanguage(language) &&
      prevOverallChamp &&
      prevOverallChamp.user_id !== user.id &&
      wpm > Number(prevOverallChamp.wpm)
    );
    const syncTasks: Promise<unknown>[] = [];
    if (isNewPb && user.discordId) {
      syncTasks.push(syncUserDiscordRoles(user.id).catch(() => {}));
    }
    if (tookOverallFirst) {
      if (user.discordId) {
        syncTasks.push(syncUserDiscordRoles(user.id).catch(() => {}));
      }
      if (prevOverallChamp?.user_id) {
        syncTasks.push(syncUserDiscordRoles(prevOverallChamp.user_id).catch(() => {}));
      }
    }
    if (syncTasks.length > 0) {
      await runInBackground(Promise.allSettled(syncTasks));
    }
  }

  return NextResponse.json(
    {
      saved: true,
      guest: !user,
      id,
      isFlagged: check.isFlagged,
      flagReason: check.flagReason,
      isRanked: isRankedMode,
      isNewPb: isRankedMode ? isNewPb : false,
      hasReplay: replaySaved,
      notificationsCreated,
      ...(unlockedAchievements.length > 0 ? { unlockedAchievements } : {}),
      ...(rankUp ? { rankUp } : {}),
      ...(streakMilestone ? { streakMilestone } : {}),
      ...(streakInfo ? { streak: streakInfo } : {}),
      ...(xpGain ? { xpGain } : {}),
      ...(typeof todayTimeSec === "number" ? { todayTimeSec } : {}),
      ...(dailyRank ? { dailyRank } : {}),
    },
    { status: 201 }
  );
}
