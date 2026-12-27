import { NextResponse } from "next/server";
import { getDb, parsePrivacy } from "@/lib/db";
import { getCurrentSessionAuth, getCurrentUser, isAuthorizedAdmin } from "@/lib/auth/session";
import type { ReplayDataDTO, ReplayFrame } from "@/lib/replay";
import type { LanguageId, TestMode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || id.length > 80) {
    return NextResponse.json({ error: "Replay not found." }, { status: 404 });
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    `SELECT rp.result_id, rp.target_code, rp.frames_json,
            r.user_id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm,
            r.accuracy, r.consistency, r.duration_sec, r.is_flagged, r.created_at,
            u.username, u.avatar_url, u.github_handle, u.privacy_json, u.is_banned
     FROM result_replays rp
     JOIN test_results r ON r.id = rp.result_id
     LEFT JOIN users u ON u.id = r.user_id
     WHERE rp.result_id = ?
     LIMIT 1`,
    [id]
  );

  if (!row) {
    return NextResponse.json({ error: "Replay not found." }, { status: 404 });
  }

  const isFlagged = Boolean(row.is_flagged);
  if (isFlagged) {
    const sessionAuth = await getCurrentSessionAuth();
    const isAdmin = Boolean(
      sessionAuth &&
        (await isAuthorizedAdmin(sessionAuth.user)) &&
        (!sessionAuth.user.totpEnabled || sessionAuth.mfaVerified)
    );
    if (!isAdmin) {
      return NextResponse.json({ error: "Replay not found." }, { status: 404 });
    }
  } else if (row.user_id) {
    const privacy = parsePrivacy(
      typeof row.privacy_json === "string" ? row.privacy_json : null
    );
    const isBanned = Boolean(row.is_banned);
    const restricted =
      isBanned || privacy.isPrivate || (!privacy.showOnLeaderboard && !privacy.showStats);
    if (restricted) {
      const viewer = await getCurrentUser();
      const isOwner = Boolean(viewer && viewer.id === String(row.user_id));
      const isAdmin = Boolean(viewer && viewer.role === "admin");
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: "Replay not found." }, { status: 404 });
      }
    }
  }

  let frames: ReplayFrame[] = [];
  try {
    const parsed = JSON.parse(String(row.frames_json));
    if (Array.isArray(parsed)) frames = parsed as ReplayFrame[];
  } catch {
    return NextResponse.json({ error: "Replay data is unreadable." }, { status: 500 });
  }

  const replay: ReplayDataDTO = {
    resultId: String(row.result_id),
    username: row.username ? String(row.username) : "guest",
    avatarUrl: row.avatar_url ? String(row.avatar_url) : "",
    githubHandle: row.github_handle ? String(row.github_handle) : "",
    language: String(row.language) as LanguageId,
    mode: String(row.mode) as TestMode,
    subMode: String(row.sub_mode ?? ""),
    wpm: Number(row.wpm ?? 0),
    rawWpm: Number(row.raw_wpm ?? 0),
    accuracy: Number(row.accuracy ?? 100),
    consistency: Number(row.consistency ?? 0),
    durationSec: Number(row.duration_sec ?? 0),
    isFlagged,
    createdAt: String(row.created_at),
    targetCode: String(row.target_code),
    frames,
  };

  return NextResponse.json(
    { replay },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
