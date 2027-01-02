import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { syncUserDiscordRoles } from "@/lib/discord";
import { LANGUAGE_MAP, isValidLanguage } from "@/lib/languages";
import { createUserNotification } from "@/lib/notifications";
import { pruneReplayAfterModeration } from "@/lib/replayDb";
import { rankedResultsSql } from "@/lib/scoring";
import type { ReplayFrame } from "@/lib/replay";
import type { LanguageId, SyntaxDnaEntry } from "@/lib/types";

const VALID_MODES = new Set(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);

function parseSyntaxDna(raw: unknown): SyntaxDnaEntry[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyntaxDnaEntry[]) : [];
  } catch {
    return [];
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = await getDb();

  const row = await db.first<Record<string, unknown>>(
    `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm,
            r.cpm, r.accuracy, r.consistency, r.chars_correct, r.chars_incorrect, r.chars_extra,
            r.chars_missed, r.duration_sec, r.syntax_dna_json, r.is_flagged, r.flag_reason,
            r.daily_date, r.created_at,
            u.username, u.role as user_role, u.is_banned, u.created_at as user_created_at
     FROM test_results r
     LEFT JOIN users u ON u.id = r.user_id
     WHERE r.id = ?
     LIMIT 1`,
    [id]
  );

  if (!row) {
    return NextResponse.json({ error: "Result not found." }, { status: 404 });
  }

  const userId = row.user_id ? String(row.user_id) : null;
  let player: {
    id: string;
    username: string;
    role: string;
    isBanned: boolean;
    createdAt: string;
    cleanTests: number;
    cleanAvgWpm: number;
    cleanBestWpm: number;
    cleanAvgAcc: number;
    flaggedCount: number;
    recentClean: Array<{
      id: string;
      language: string;
      mode: string;
      subMode: string;
      wpm: number;
      accuracy: number;
      consistency: number;
      durationSec: number;
      createdAt: string;
    }>;
  } | null = null;

  if (userId) {
    const [aggRow, flaggedRow, recentRows] = await Promise.all([
      db.first<{
        clean_tests: number;
        avg_wpm: number;
        best_wpm: number;
        avg_acc: number;
      }>(
        `SELECT COUNT(*) AS clean_tests,
                COALESCE(AVG(wpm), 0) AS avg_wpm,
                COALESCE(MAX(wpm), 0) AS best_wpm,
                COALESCE(AVG(accuracy), 0) AS avg_acc
         FROM test_results
         WHERE user_id = ? AND ${rankedResultsSql()}`,
        [userId]
      ),
      db.first<{ c: number }>(
        "SELECT COUNT(*) AS c FROM test_results WHERE user_id = ? AND is_flagged = 1",
        [userId]
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, language, mode, sub_mode, wpm, accuracy, consistency, duration_sec, created_at
         FROM test_results
         WHERE user_id = ? AND ${rankedResultsSql()} AND id != ?
         ORDER BY created_at DESC
         LIMIT 6`,
        [userId, id]
      ),
    ]);

    player = {
      id: userId,
      username: row.username ? String(row.username) : "unknown",
      role: row.user_role ? String(row.user_role) : "user",
      isBanned: Boolean(row.is_banned),
      createdAt: row.user_created_at ? String(row.user_created_at) : "",
      cleanTests: Number(aggRow?.clean_tests ?? 0),
      cleanAvgWpm: Math.round(Number(aggRow?.avg_wpm ?? 0) * 10) / 10,
      cleanBestWpm: Math.round(Number(aggRow?.best_wpm ?? 0) * 10) / 10,
      cleanAvgAcc: Math.round(Number(aggRow?.avg_acc ?? 0) * 10) / 10,
      flaggedCount: Number(flaggedRow?.c ?? 0),
      recentClean: recentRows.map((rr) => ({
        id: String(rr.id),
        language: String(rr.language),
        mode: String(rr.mode),
        subMode: String(rr.sub_mode),
        wpm: Number(rr.wpm),
        accuracy: Number(rr.accuracy),
        consistency: Number(rr.consistency),
        durationSec: Number(rr.duration_sec),
        createdAt: String(rr.created_at),
      })),
    };
  }

  const replayRow = await db.first<{ target_code: string; frames_json: string }>(
    "SELECT target_code, frames_json FROM result_replays WHERE result_id = ? LIMIT 1",
    [id]
  );
  let replay: { targetCode: string; frames: ReplayFrame[] } | null = null;
  if (replayRow) {
    try {
      const parsedFrames = JSON.parse(String(replayRow.frames_json));
      if (Array.isArray(parsedFrames)) {
        replay = {
          targetCode: String(replayRow.target_code),
          frames: parsedFrames as ReplayFrame[],
        };
      }
    } catch {
      replay = null;
    }
  }

  return NextResponse.json({
    result: {
      id: String(row.id),
      userId,
      username: row.username ? String(row.username) : "guest",
      isGuest: !userId,
      language: String(row.language),
      mode: String(row.mode),
      subMode: String(row.sub_mode),
      source: String(row.source),
      wpm: Number(row.wpm),
      rawWpm: Number(row.raw_wpm),
      cpm: Number(row.cpm),
      accuracy: Number(row.accuracy),
      consistency: Number(row.consistency),
      charsCorrect: Number(row.chars_correct),
      charsIncorrect: Number(row.chars_incorrect),
      charsExtra: Number(row.chars_extra),
      charsMissed: Number(row.chars_missed),
      durationSec: Number(row.duration_sec),
      syntaxDna: parseSyntaxDna(row.syntax_dna_json),
      isFlagged: Boolean(row.is_flagged),
      flagReason: row.flag_reason ? String(row.flag_reason) : null,
      dailyDate: row.daily_date ? String(row.daily_date) : null,
      createdAt: String(row.created_at),
    },
    player,
    replay,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: {
    isFlagged?: boolean;
    flagReason?: string | null;
    notifyUser?: boolean;
    wpm?: number;
    rawWpm?: number;
    accuracy?: number;
    consistency?: number;
    durationSec?: number;
    language?: string;
    mode?: string;
    subMode?: string;
    reassignUserId?: string | null;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.first<{
    id: string;
    user_id: string | null;
    is_flagged: number;
    flag_reason: string | null;
    language: string;
    mode: string;
    sub_mode: string;
    wpm: number;
    raw_wpm: number;
    cpm: number;
    accuracy: number;
    consistency: number;
    duration_sec: number;
  }>(
    `SELECT id, user_id, is_flagged, flag_reason, language, mode, sub_mode,
            wpm, raw_wpm, cpm, accuracy, consistency, duration_sec
     FROM test_results WHERE id = ?`,
    [id]
  );
  if (!existing) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  const hasEditField =
    body.wpm !== undefined ||
    body.rawWpm !== undefined ||
    body.accuracy !== undefined ||
    body.consistency !== undefined ||
    body.durationSec !== undefined ||
    body.language !== undefined ||
    body.mode !== undefined ||
    body.subMode !== undefined ||
    body.reassignUserId !== undefined;

  let nextWpm = Number(existing.wpm);
  let nextRawWpm = Number(existing.raw_wpm);
  let nextCpm = Number(existing.cpm);
  let nextAccuracy = Number(existing.accuracy);
  let nextConsistency = Number(existing.consistency);
  let nextDuration = Number(existing.duration_sec);
  let nextLanguage = String(existing.language);
  let nextMode = String(existing.mode);
  let nextSubMode = String(existing.sub_mode);
  let nextUserId: string | null = existing.user_id ? String(existing.user_id) : null;

  if (body.wpm !== undefined) {
    const val = Number(body.wpm);
    if (!Number.isFinite(val) || val < 0 || val > 500) {
      return NextResponse.json({ error: "WPM must be between 0 and 500." }, { status: 400 });
    }
    nextWpm = val;
    nextCpm = Math.round(val * 5);
  }
  if (body.rawWpm !== undefined) {
    const val = Number(body.rawWpm);
    if (!Number.isFinite(val) || val < 0 || val > 500) {
      return NextResponse.json({ error: "Raw WPM must be between 0 and 500." }, { status: 400 });
    }
    nextRawWpm = val;
  }
  if (body.accuracy !== undefined) {
    const val = Number(body.accuracy);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      return NextResponse.json({ error: "Accuracy must be between 0 and 100." }, { status: 400 });
    }
    nextAccuracy = val;
  }
  if (body.consistency !== undefined) {
    const val = Number(body.consistency);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      return NextResponse.json({ error: "Consistency must be between 0 and 100." }, { status: 400 });
    }
    nextConsistency = val;
  }
  if (body.durationSec !== undefined) {
    const val = Number(body.durationSec);
    if (!Number.isFinite(val) || val < 1 || val > 3600) {
      return NextResponse.json({ error: "Duration must be between 1 and 3600." }, { status: 400 });
    }
    nextDuration = val;
  }
  if (body.language !== undefined) {
    const lang = String(body.language).trim().toLowerCase();
    if (!isValidLanguage(lang)) {
      return NextResponse.json({ error: "Invalid language." }, { status: 400 });
    }
    nextLanguage = lang;
  }
  if (body.mode !== undefined) {
    const m = String(body.mode).trim().toLowerCase();
    if (!VALID_MODES.has(m)) {
      return NextResponse.json({ error: "Invalid test mode." }, { status: 400 });
    }
    nextMode = m;
  }
  if (body.subMode !== undefined) {
    nextSubMode = String(body.subMode).trim().slice(0, 24) || nextMode;
  }
  if (body.reassignUserId !== undefined) {
    if (body.reassignUserId === null || body.reassignUserId === "") {
      nextUserId = null;
    } else {
      const targetUserId = String(body.reassignUserId).trim();
      const targetUser = await db.first<{ id: string }>(
        "SELECT id FROM users WHERE id = ? LIMIT 1",
        [targetUserId]
      );
      if (!targetUser) {
        return NextResponse.json({ error: "Target user not found." }, { status: 404 });
      }
      nextUserId = targetUser.id;
    }
  }

  const wasFlagged = Boolean(existing.is_flagged);
  const flagSpecified = typeof body.isFlagged === "boolean";
  const isFlagged = flagSpecified ? (body.isFlagged ? 1 : 0) : Number(existing.is_flagged);
  let flagReason: string | null = existing.flag_reason ? String(existing.flag_reason) : null;
  if (flagSpecified) {
    if (isFlagged) {
      const rawReason = body.flagReason?.trim().slice(0, 200) || "flagged by admin";
      flagReason = rawReason.startsWith("[") ? rawReason : `[admin] ${rawReason}`;
    } else {
      flagReason = null;
    }
  }

  await db.run(
    `UPDATE test_results
     SET user_id = ?, language = ?, mode = ?, sub_mode = ?, wpm = ?, raw_wpm = ?, cpm = ?,
         accuracy = ?, consistency = ?, duration_sec = ?, is_flagged = ?, flag_reason = ?
     WHERE id = ?`,
    [
      nextUserId,
      nextLanguage,
      nextMode,
      nextSubMode,
      nextWpm,
      nextRawWpm,
      nextCpm,
      nextAccuracy,
      nextConsistency,
      nextDuration,
      isFlagged,
      flagReason,
      id,
    ]
  );

  if (flagSpecified && !isFlagged) {
    await pruneReplayAfterModeration(id).catch(() => undefined);
  }
  invalidateChampionCache();

  const tasks: Promise<unknown>[] = [];
  if (wasFlagged && !isFlagged && nextUserId && body.notifyUser !== false) {
    const langName = LANGUAGE_MAP[nextLanguage as LanguageId]?.name || nextLanguage;
    tasks.push(
      createUserNotification({
        userId: nextUserId,
        category: "inbox",
        tag: "review",
        title: "Result approved",
        message: `Your ${Math.round(nextWpm)} wpm run in ${langName} passed moderation review.`,
        linkText: "view profile",
        linkUrl: "/profile",
      }).catch(() => {})
    );
  }
  if (existing.user_id && (hasEditField || wasFlagged !== Boolean(isFlagged))) {
    tasks.push(syncUserDiscordRoles(existing.user_id).catch(() => {}));
  }
  if (nextUserId && nextUserId !== existing.user_id) {
    tasks.push(syncUserDiscordRoles(nextUserId).catch(() => {}));
  }
  if (tasks.length > 0) {
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  }

  const action = hasEditField
    ? "result.edit"
    : wasFlagged && isFlagged
    ? "result.update_flag"
    : isFlagged
    ? "result.flag"
    : "result.approve";

  await logAdminAction(auth.user.id, action, "test_result", id, {
    flagReason,
    ...(hasEditField
      ? {
          wpm: nextWpm,
          rawWpm: nextRawWpm,
          accuracy: nextAccuracy,
          consistency: nextConsistency,
          durationSec: nextDuration,
          language: nextLanguage,
          mode: nextMode,
          subMode: nextSubMode,
          userId: nextUserId,
        }
      : {}),
  });

  return NextResponse.json({
    ok: true,
    id,
    userId: nextUserId,
    language: nextLanguage,
    mode: nextMode,
    subMode: nextSubMode,
    wpm: nextWpm,
    rawWpm: nextRawWpm,
    cpm: nextCpm,
    accuracy: nextAccuracy,
    consistency: nextConsistency,
    durationSec: nextDuration,
    isFlagged: Boolean(isFlagged),
    flagReason,
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = await getDb();
  const existing = await db.first<{
    user_id: string | null;
    language: string;
    mode: string;
    sub_mode: string;
  }>(
    "SELECT user_id, language, mode, sub_mode FROM test_results WHERE id = ? LIMIT 1",
    [id]
  );
  if (!existing) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  await db.run("DELETE FROM result_replays WHERE result_id = ?", [id]);
  await db.run("DELETE FROM test_results WHERE id = ?", [id]);

  let newBest: {
    id: string;
    wpm: number;
    accuracy: number;
    hasReplay: boolean;
  } | null = null;

  if (existing.user_id) {
    const slotBest = await db.first<{
      id: string;
      wpm: number;
      accuracy: number;
      has_replay: number;
    }>(
      `SELECT r.id, r.wpm, r.accuracy,
              CASE WHEN rp.result_id IS NOT NULL THEN 1 ELSE 0 END AS has_replay
       FROM test_results r
       LEFT JOIN result_replays rp ON rp.result_id = r.id
       WHERE r.user_id = ? AND r.language = ? AND r.mode = ? AND r.sub_mode = ? AND ${rankedResultsSql("r")}
       ORDER BY r.wpm DESC, r.accuracy DESC, r.created_at ASC
       LIMIT 1`,
      [existing.user_id, existing.language, existing.mode, existing.sub_mode]
    );
    if (slotBest) {
      newBest = {
        id: String(slotBest.id),
        wpm: Number(slotBest.wpm),
        accuracy: Number(slotBest.accuracy),
        hasReplay: Boolean(slotBest.has_replay),
      };
    }
  }

  invalidateChampionCache();
  if (existing.user_id) {
    await Promise.race([
      syncUserDiscordRoles(existing.user_id).catch(() => {}),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  }
  await logAdminAction(auth.user.id, "result.delete", "test_result", id, {
    recalculatedPb: newBest,
  });
  return NextResponse.json({ ok: true, newBest });
}
