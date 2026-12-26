import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import type { RecordingEvent } from "@/lib/recording";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await ctx.params;
  try {
    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT rec.result_id, rec.target_code, rec.events_json, rec.keystroke_count,
              rec.byte_size, rec.created_at,
              r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm,
              r.accuracy, r.consistency, r.duration_sec, r.is_flagged, r.flag_reason,
              u.username
       FROM test_recordings rec
       INNER JOIN test_results r ON r.id = rec.result_id
       LEFT JOIN users u ON u.id = r.user_id
       WHERE rec.result_id = ?`,
      [id]
    );

    if (!row) {
      return NextResponse.json({ error: "Recording not found" }, { status: 404 });
    }

    let events: RecordingEvent[] = [];
    try {
      const parsed = JSON.parse(String(row.events_json || "[]"));
      if (Array.isArray(parsed)) events = parsed as RecordingEvent[];
    } catch {
      events = [];
    }

    return NextResponse.json({
      resultId: String(row.result_id),
      username: row.username ? String(row.username) : "guest",
      isGuest: !row.user_id,
      language: String(row.language),
      mode: String(row.mode),
      subMode: String(row.sub_mode),
      source: String(row.source),
      wpm: Number(row.wpm),
      rawWpm: Number(row.raw_wpm),
      accuracy: Number(row.accuracy),
      consistency: Number(row.consistency),
      durationSec: Number(row.duration_sec),
      isFlagged: Boolean(row.is_flagged),
      flagReason: row.flag_reason ? String(row.flag_reason) : null,
      keystrokeCount: Number(row.keystroke_count ?? events.length),
      byteSize: Number(row.byte_size ?? 0),
      targetCode: String(row.target_code),
      events,
      createdAt: String(row.created_at),
    });
  } catch (err) {
    console.error("[api/admin/recordings/[id]] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await ctx.params;
  try {
    const db = await getDb();
    await db.run("DELETE FROM test_recordings WHERE result_id = ?", [id]);
    await logAdminAction(auth.user.id, "delete_recording", "test_recordings", id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/admin/recordings/[id]] DELETE failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
