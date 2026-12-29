import { getDb, parsePrivacy, parseProfileStyle } from "@/lib/db";
import { LANGUAGE_MAP } from "@/lib/languages";
import { renderResultOgPng } from "@/lib/ogPng";
import type { LanguageId } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT r.id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm, r.accuracy,
              r.consistency, r.duration_sec,
              u.username, u.privacy_json, u.profile_style_json,
              CASE WHEN rp.result_id IS NOT NULL THEN 1 ELSE 0 END AS has_replay
       FROM test_results r
       LEFT JOIN users u ON u.id = r.user_id
       LEFT JOIN result_replays rp ON rp.result_id = r.id
       WHERE r.id = ? AND r.is_flagged = 0
       LIMIT 1`,
      [id]
    );

    if (!row) {
      return new Response("Result not found", { status: 404 });
    }

    const privacy = parsePrivacy(
      typeof row.privacy_json === "string" ? row.privacy_json : null
    );
    if (row.username && (privacy.isPrivate || !privacy.showStats)) {
      return new Response("Result is private", { status: 403 });
    }

    const style = parseProfileStyle(
      typeof row.profile_style_json === "string" ? row.profile_style_json : null
    );
    const lang = String(row.language) as LanguageId;
    const langName = LANGUAGE_MAP[lang]?.name || String(row.language);
    const modeLabel = `${String(row.mode)} ${String(row.sub_mode || "")}`.trim();

    const png = await renderResultOgPng({
      username: row.username ? String(row.username) : "guest",
      languageName: langName,
      modeLabel,
      wpm: Number(row.wpm ?? 0),
      rawWpm: Number(row.raw_wpm ?? 0),
      accuracy: Number(row.accuracy ?? 0),
      consistency: Number(row.consistency ?? 0),
      durationSec: Number(row.duration_sec ?? 0),
      isDaily: String(row.mode) === "daily",
      hasReplay: Boolean(row.has_replay),
      accentHex: style.accentColor,
    });

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    console.error("[api/og/result] failed:", err);
    return new Response("OG render failed", { status: 500 });
  }
}
