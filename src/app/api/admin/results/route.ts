import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { syncUserDiscordRoles } from "@/lib/discord";
import { isValidLanguage } from "@/lib/languages";

const VALID_MODES = new Set(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const db = await getDb();
    const sp = new URL(req.url).searchParams;

    const q = (sp.get("q") || "").trim().slice(0, 64);
    const userId = (sp.get("userId") || "").trim();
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

    if (userId) {
      conds.push("r.user_id = ?");
      params.push(userId);
    }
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
              u.username
       FROM test_results r
       LEFT JOIN users u ON u.id = r.user_id
       WHERE ${where}
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [...params, limit]
    );

    return NextResponse.json({
      results: rows.map((r) => ({
        id: String(r.id),
        userId: r.user_id ? String(r.user_id) : null,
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
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    console.error("[api/admin/results] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    userId?: string | null;
    language?: string;
    mode?: string;
    subMode?: string;
    wpm?: number;
    rawWpm?: number;
    accuracy?: number;
    consistency?: number;
    durationSec?: number;
    isFlagged?: boolean;
    flagReason?: string | null;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language = typeof body.language === "string" ? body.language.trim().toLowerCase() : "";
  const mode = typeof body.mode === "string" ? body.mode.trim().toLowerCase() : "time";
  if (!isValidLanguage(language)) {
    return NextResponse.json({ error: "Invalid language." }, { status: 400 });
  }
  if (!VALID_MODES.has(mode)) {
    return NextResponse.json({ error: "Invalid test mode." }, { status: 400 });
  }

  const wpm = Number(body.wpm);
  if (!Number.isFinite(wpm) || wpm < 1 || wpm > 500) {
    return NextResponse.json({ error: "WPM must be between 1 and 500." }, { status: 400 });
  }
  const rawWpm =
    body.rawWpm === undefined || body.rawWpm === null ? wpm : Number(body.rawWpm);
  if (!Number.isFinite(rawWpm) || rawWpm < 1 || rawWpm > 500) {
    return NextResponse.json({ error: "Raw WPM must be between 1 and 500." }, { status: 400 });
  }
  const accuracy = Number(body.accuracy);
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    return NextResponse.json({ error: "Accuracy must be between 0 and 100." }, { status: 400 });
  }
  const consistency =
    body.consistency === undefined || body.consistency === null ? 95 : Number(body.consistency);
  if (!Number.isFinite(consistency) || consistency < 0 || consistency > 100) {
    return NextResponse.json({ error: "Consistency must be between 0 and 100." }, { status: 400 });
  }
  const durationSec =
    body.durationSec === undefined || body.durationSec === null ? 30 : Number(body.durationSec);
  if (!Number.isFinite(durationSec) || durationSec < 1 || durationSec > 3600) {
    return NextResponse.json({ error: "Duration must be between 1 and 3600 seconds." }, { status: 400 });
  }

  const subMode =
    typeof body.subMode === "string" && body.subMode.trim()
      ? body.subMode.trim().slice(0, 24)
      : mode === "time"
      ? String(Math.round(durationSec))
      : mode === "lines"
      ? "12"
      : mode;

  const isFlagged = body.isFlagged ? 1 : 0;
  let flagReason: string | null = null;
  if (isFlagged) {
    const raw = typeof body.flagReason === "string" ? body.flagReason.trim().slice(0, 200) : "";
    const text = raw || "flagged by admin";
    flagReason = text.startsWith("[") ? text : `[admin] ${text}`;
  }

  const db = await getDb();
  const userId =
    typeof body.userId === "string" && body.userId.trim() ? body.userId.trim() : null;
  if (userId) {
    const exists = await db.first<{ id: string }>("SELECT id FROM users WHERE id = ? LIMIT 1", [
      userId,
    ]);
    if (!exists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
  }

  const id = newId();
  const cpm = Math.round(wpm * 5);
  const charsCorrect = Math.max(1, Math.round((wpm * 5 * durationSec) / 60));
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO test_results
     (id, user_id, language, mode, sub_mode, source, wpm, raw_wpm, cpm, accuracy, consistency,
      chars_correct, chars_incorrect, chars_extra, chars_missed, duration_sec, syntax_dna_json,
      is_flagged, flag_reason, daily_date, created_at)
     VALUES (?, ?, ?, ?, ?, 'admin', ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, '[]', ?, ?, ?, ?)`,
    [
      id,
      userId,
      language,
      mode,
      subMode,
      wpm,
      rawWpm,
      cpm,
      accuracy,
      consistency,
      charsCorrect,
      durationSec,
      isFlagged,
      flagReason,
      mode === "daily" ? now.slice(0, 10) : null,
      now,
    ]
  );

  invalidateChampionCache();
  if (userId && !isFlagged) {
    await Promise.race([
      syncUserDiscordRoles(userId).catch(() => {}),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  }

  await logAdminAction(auth.user.id, "result.create", "test_result", id, {
    userId,
    language,
    mode,
    subMode,
    wpm,
    accuracy,
    isFlagged: Boolean(isFlagged),
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
