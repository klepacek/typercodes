import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { syncUserDiscordRoles } from "@/lib/discord";
import { LANGUAGE_MAP } from "@/lib/languages";
import { createUserNotification } from "@/lib/notifications";
import { pruneReplayAfterModeration } from "@/lib/replayDb";
import type { ReplayFrame } from "@/lib/replay";
import type { LanguageId, SyntaxDnaEntry } from "@/lib/types";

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
         WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen')`,
        [userId]
      ),
      db.first<{ c: number }>(
        "SELECT COUNT(*) AS c FROM test_results WHERE user_id = ? AND is_flagged = 1",
        [userId]
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, language, mode, sub_mode, wpm, accuracy, consistency, duration_sec, created_at
         FROM test_results
         WHERE user_id = ? AND is_flagged = 0 AND mode NOT IN ('custom', 'zen') AND id != ?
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
  let body: { isFlagged?: boolean; flagReason?: string | null; notifyUser?: boolean };
  try {
    body = (await req.json()) as {
      isFlagged?: boolean;
      flagReason?: string | null;
      notifyUser?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.first<{
    id: string;
    user_id: string | null;
    is_flagged: number;
    language: string;
    wpm: number;
  }>(
    "SELECT id, user_id, is_flagged, language, wpm FROM test_results WHERE id = ?",
    [id]
  );
  if (!existing) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  const isFlagged = body.isFlagged ? 1 : 0;
  let flagReason: string | null = null;
  if (isFlagged) {
    const rawReason = body.flagReason?.trim().slice(0, 200) || "flagged by admin";
    flagReason = rawReason.startsWith("[") ? rawReason : `[admin] ${rawReason}`;
  }

  await db.run("UPDATE test_results SET is_flagged = ?, flag_reason = ? WHERE id = ?", [
    isFlagged,
    flagReason,
    id,
  ]);
  if (!isFlagged) {
    await pruneReplayAfterModeration(id).catch(() => undefined);
  }
  invalidateChampionCache();

  const wasFlagged = Boolean(existing.is_flagged);
  if (wasFlagged && !isFlagged && existing.user_id) {
    const langName = LANGUAGE_MAP[existing.language as LanguageId]?.name || existing.language;
    const tasks: Promise<unknown>[] = [
      syncUserDiscordRoles(existing.user_id).catch(() => {}),
    ];
    if (body.notifyUser !== false) {
      tasks.push(
        createUserNotification({
          userId: existing.user_id,
          category: "inbox",
          tag: "review",
          title: "Result approved",
          message: `Your ${Math.round(Number(existing.wpm))} wpm run in ${langName} passed moderation review.`,
          linkText: "view profile",
          linkUrl: "/profile",
        }).catch(() => {})
      );
    }
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  }

  const action =
    wasFlagged && isFlagged
      ? "result.update_flag"
      : isFlagged
      ? "result.flag"
      : "result.approve";

  await logAdminAction(auth.user.id, action, "test_result", id, {
    flagReason,
  });
  return NextResponse.json({ ok: true, id, isFlagged: Boolean(isFlagged), flagReason });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = await getDb();
  const res = await db.run("DELETE FROM test_results WHERE id = ?", [id]);
  if (res.changes === 0) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  invalidateChampionCache();
  await logAdminAction(auth.user.id, "result.delete", "test_result", id, {});
  return NextResponse.json({ ok: true });
}
