import { NextResponse } from "next/server";
import { getDb, plainAll } from "@/lib/db";
import { isValidLanguage } from "@/lib/languages";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const langParam = url.searchParams.get("lang") || "all";
  const modeParam = url.searchParams.get("mode") || "all";
  const periodParam = url.searchParams.get("period") || "all";

  const where: string[] = ["r.is_flagged = 0", "r.user_id IS NOT NULL", "u.is_banned = 0"];
  const params: Array<string | number> = [];

  if (langParam !== "all" && isValidLanguage(langParam)) {
    where.push("r.language = ?");
    params.push(langParam);
  }
  if (modeParam !== "all" && ["time", "lines", "snippet", "github", "daily"].includes(modeParam)) {
    where.push("r.mode = ?");
    params.push(modeParam);
  }
  if (periodParam === "daily") {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    where.push("r.created_at >= ?");
    params.push(cutoff);
  } else if (periodParam === "weekly") {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    where.push("r.created_at >= ?");
    params.push(cutoff);
  }

  const db = getDb();
  const rows = plainAll<Record<string, unknown>>(
    db
      .prepare(
        `SELECT r.id, r.language, r.mode, r.sub_mode, r.source, r.wpm, r.raw_wpm, r.accuracy,
                r.consistency, r.duration_sec, r.created_at, u.username
         FROM test_results r
         JOIN users u ON u.id = r.user_id
         WHERE ${where.join(" AND ")}
         ORDER BY r.wpm DESC, r.accuracy DESC
         LIMIT 50`
      )
      .all(...params)
  );

  return NextResponse.json({
    entries: rows.map((r, idx) => ({
      rank: idx + 1,
      id: String(r.id),
      username: String(r.username),
      language: String(r.language),
      mode: String(r.mode),
      subMode: String(r.sub_mode),
      source: String(r.source),
      wpm: Number(r.wpm),
      rawWpm: Number(r.raw_wpm),
      accuracy: Number(r.accuracy),
      consistency: Number(r.consistency),
      durationSec: Number(r.duration_sec),
      createdAt: String(r.created_at),
    })),
  });
}
