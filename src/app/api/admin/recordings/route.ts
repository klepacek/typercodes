import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { isValidLanguage } from "@/lib/languages";
import {
  MAX_RECORDING_BYTES,
  MAX_STORED_RECORDINGS,
  RECORDING_RETENTION_DAYS,
} from "@/lib/recording";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const db = await getDb();
    const sp = new URL(req.url).searchParams;
    const q = (sp.get("q") || "").trim().slice(0, 64);
    const rawLang = (sp.get("language") || "all").toLowerCase();
    const language = rawLang !== "all" && isValidLanguage(rawLang) ? rawLang : "all";
    const playerType = sp.get("playerType") || "all";
    const flaggedOnly = sp.get("flaggedOnly") === "1";
    const excludeAdmin = sp.get("excludeAdmin") !== "0";
    const limit = Math.max(1, Math.min(100, Number(sp.get("limit") || 50)));

    const conds: string[] = [];
    const params: unknown[] = [];

    if (q) {
      conds.push("LOWER(COALESCE(u.username, 'guest')) LIKE ?");
      params.push(`%${q.toLowerCase()}%`);
    }
    if (language !== "all") {
      conds.push("r.language = ?");
      params.push(language);
    }
    if (playerType === "users") {
      conds.push("r.user_id IS NOT NULL");
    } else if (playerType === "guests") {
      conds.push("r.user_id IS NULL");
    }
    if (flaggedOnly) {
      conds.push("r.is_flagged = 1");
    }
    if (excludeAdmin) {
      conds.push("(u.role IS NULL OR u.role != 'admin')");
    }

    const where = conds.length > 0 ? conds.join(" AND ") : "1 = 1";

    const [rows, storageRow, langRows] = await Promise.all([
      db.all<Record<string, unknown>>(
        `SELECT rec.result_id, rec.keystroke_count, rec.byte_size, rec.created_at,
                r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm,
                r.accuracy, r.duration_sec, r.is_flagged, r.flag_reason,
                u.username
         FROM test_recordings rec
         INNER JOIN test_results r ON r.id = rec.result_id
         LEFT JOIN users u ON u.id = r.user_id
         WHERE ${where}
         ORDER BY rec.created_at DESC
         LIMIT ?`,
        [...params, limit]
      ),
      db.first<{ count: number; total_bytes: number }>(
        "SELECT COUNT(*) as count, COALESCE(SUM(byte_size), 0) as total_bytes FROM test_recordings"
      ),
      db.all<{ language: string }>(
        `SELECT DISTINCT r.language
         FROM test_recordings rec
         INNER JOIN test_results r ON r.id = rec.result_id
         WHERE r.language != ''
         ORDER BY r.language ASC`
      ),
    ]);

    return NextResponse.json({
      recordings: rows.map((r) => ({
        resultId: String(r.result_id),
        username: r.username ? String(r.username) : "guest",
        isGuest: !r.user_id,
        language: String(r.language),
        mode: String(r.mode),
        subMode: String(r.sub_mode),
        source: String(r.source),
        wpm: Number(r.wpm),
        rawWpm: Number(r.raw_wpm),
        accuracy: Number(r.accuracy),
        durationSec: Number(r.duration_sec),
        isFlagged: Boolean(r.is_flagged),
        flagReason: r.flag_reason ? String(r.flag_reason) : null,
        keystrokeCount: Number(r.keystroke_count ?? 0),
        byteSize: Number(r.byte_size ?? 0),
        createdAt: String(r.created_at),
      })),
      languages: langRows.map((l) => l.language),
      storage: {
        count: Number(storageRow?.count ?? 0),
        maxCount: MAX_STORED_RECORDINGS,
        retentionDays: RECORDING_RETENTION_DAYS,
        totalBytes: Number(storageRow?.total_bytes ?? 0),
        maxRowBytes: MAX_RECORDING_BYTES,
      },
    });
  } catch (err) {
    console.error("[api/admin/recordings] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const action = new URL(req.url).searchParams.get("action");
  if (action !== "prune") {
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }

  let keepLatest = MAX_STORED_RECORDINGS;
  try {
    const body = (await req.json()) as { keepLatest?: unknown };
    if (body.keepLatest !== undefined) {
      const parsed = Math.floor(Number(body.keepLatest));
      if (Number.isFinite(parsed)) {
        keepLatest = Math.max(0, Math.min(MAX_STORED_RECORDINGS, parsed));
      }
    }
  } catch {
    // optional body
  }

  try {
    const db = await getDb();
    const cutoffIso = new Date(
      Date.now() - RECORDING_RETENTION_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    const expired = await db.run(
      `DELETE FROM test_recordings
       WHERE created_at < ?
         AND result_id NOT IN (SELECT id FROM test_results WHERE is_flagged = 1)`,
      [cutoffIso]
    );

    const overflow = await db.run(
      `DELETE FROM test_recordings
       WHERE result_id IN (
         SELECT rec.result_id
         FROM test_recordings rec
         LEFT JOIN test_results r ON r.id = rec.result_id
         WHERE COALESCE(r.is_flagged, 0) = 0
         ORDER BY rec.created_at DESC
         LIMIT -1 OFFSET ?
       )`,
      [keepLatest]
    );

    const deleted = expired.changes + overflow.changes;
    await logAdminAction(auth.user.id, "prune_recordings", "test_recordings", null, {
      deleted,
      keepLatest,
      retentionDays: RECORDING_RETENTION_DAYS,
    });

    return NextResponse.json({ ok: true, deleted });
  } catch (err) {
    console.error("[api/admin/recordings] POST prune failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
