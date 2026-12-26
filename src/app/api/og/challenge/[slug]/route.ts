import { getDb } from "@/lib/db";
import { LANGUAGE_MAP } from "@/lib/languages";
import { renderChallengeOgPng } from "@/lib/ogPng";
import type { LanguageId } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT creator_name, language, mode, sub_mode, creator_wpm, creator_accuracy, creator_duration_sec
       FROM challenges WHERE slug = ? LIMIT 1`,
      [slug]
    );

    if (!row) {
      return new Response("Challenge not found", { status: 404 });
    }

    const lang = String(row.language) as LanguageId;
    const langName = LANGUAGE_MAP[lang]?.name || String(row.language);
    const modeLabel = `${String(row.mode)} ${String(row.sub_mode || "")}`.trim();

    const png = await renderChallengeOgPng({
      creatorName: String(row.creator_name || "Someone"),
      languageName: langName,
      targetWpm: Number(row.creator_wpm ?? 0),
      accuracy: Number(row.creator_accuracy ?? 0),
      durationSec: Number(row.creator_duration_sec ?? 0),
      modeLabel,
    });

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    console.error("[api/og/challenge] failed:", err);
    return new Response("OG render failed", { status: 500 });
  }
}
