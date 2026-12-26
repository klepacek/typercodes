import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { isValidLanguage } from "@/lib/languages";

const VALID_MODES = new Set(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const db = await getDb();
    const sp = new URL(req.url).searchParams;

    const q = (sp.get("q") || "").trim().slice(0, 64);
    const rawLang = (sp.get("language") || "all").toLowerCase();
    const language = rawLang !== "all" && isValidLanguage(rawLang) ? rawLang : "all";
    const rawMode = (sp.get("mode") || "all").toLowerCase();
    const mode = rawMode !== "all" && VALID_MODES.has(rawMode) ? rawMode : "all";
    const playerType = sp.get("playerType") || "all";
    const flagged = sp.get("flagged") || "all";
    const minWpmRaw = Number(sp.get("minWpm") || 0);
    const minWpm = Number.isFinite(minWpmRaw) && minWpmRaw > 0 ? minWpmRaw : 0;
    const excludeAdmin = sp.get("excludeAdmin") === "1";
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
    if (mode !== "all") {
      conds.push("r.mode = ?");
      params.push(mode);
    }
    if (playerType === "users") {
      conds.push("r.user_id IS NOT NULL");
    } else if (playerType === "guests") {
      conds.push("r.user_id IS NULL");
    }
    if (flagged === "flagged") {
      conds.push("r.is_flagged = 1");
    } else if (flagged === "clean") {
      conds.push("r.is_flagged = 0");
    }
    if (minWpm > 0) {
      conds.push("r.wpm >= ?");
      params.push(minWpm);
    }
    if (excludeAdmin) {
      conds.push("(u.role IS NULL OR u.role != 'admin')");
    }

    const where = conds.length > 0 ? conds.join(" AND ") : "1 = 1";

    const rows = await db.all<Record<string, unknown>>(
      `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm,
              r.accuracy, r.consistency, r.duration_sec, r.is_flagged, r.flag_reason, r.created_at,
              u.username,
              CASE WHEN rec.result_id IS NOT NULL THEN 1 ELSE 0 END as has_recording
       FROM test_results r
       LEFT JOIN users u ON u.id = r.user_id
       LEFT JOIN test_recordings rec ON rec.result_id = r.id
       WHERE ${where}
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [...params, limit]
    );

    return NextResponse.json({
      results: rows.map((r) => ({
        id: String(r.id),
        username: r.username ? String(r.username) : "guest",
        isGuest: !r.user_id,
        language: String(r.language),
        mode: String(r.mode),
        subMode: String(r.sub_mode),
        source: String(r.source),
        wpm: Number(r.wpm),
        rawWpm: Number(r.raw_wpm),
        accuracy: Number(r.accuracy),
        consistency: Number(r.consistency),
        durationSec: Number(r.duration_sec),
        isFlagged: Boolean(r.is_flagged),
        flagReason: r.flag_reason ? String(r.flag_reason) : null,
        hasRecording: Boolean(r.has_recording),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    console.error("[api/admin/results] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
