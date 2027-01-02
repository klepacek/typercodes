import { getDb } from "./db";
import { sanitizeReplayPayload } from "./replay";

export async function saveBoundedReplay(params: {
  resultId: string;
  userId: string | null;
  language: string;
  mode: string;
  subMode: string;
  isFlagged: boolean;
  isNewPb: boolean;
  targetCode: unknown;
  frames: unknown;
  createdAt: string;
}): Promise<boolean> {
  const shouldStore =
    params.isFlagged ||
    (Boolean(params.userId) &&
      params.isNewPb &&
      params.mode !== "custom" &&
      params.mode !== "zen");
  if (!shouldStore) return false;

  const clean = sanitizeReplayPayload(params.targetCode, params.frames);
  if (!clean) return false;

  const db = await getDb();
  await db.run(
    `INSERT OR REPLACE INTO result_replays
     (result_id, user_id, language, mode, sub_mode, target_code, frames_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      params.resultId,
      params.userId,
      params.language,
      params.mode,
      params.subMode,
      clean.targetCode,
      JSON.stringify(clean.frames),
      params.createdAt,
    ]
  );

  // Keep the top 3 clean PB replays per (user, language, mode, sub_mode) slot so deleting a #1 run preserves the new #1's replay & ghost links
  if (!params.isFlagged && params.userId && params.isNewPb) {
    await db
      .run(
        `DELETE FROM result_replays
         WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ? AND result_id != ?
           AND result_id IN (SELECT id FROM test_results WHERE is_flagged = 0)
           AND result_id NOT IN (
             SELECT id FROM test_results
             WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ? AND is_flagged = 0
             ORDER BY wpm DESC, accuracy DESC, created_at ASC
             LIMIT 3
           )`,
        [
          params.userId,
          params.language,
          params.mode,
          params.subMode,
          params.resultId,
          params.userId,
          params.language,
          params.mode,
          params.subMode,
        ]
      )
      .catch(() => undefined);
  }

  return true;
}

export async function pruneReplayAfterModeration(resultId: string): Promise<void> {
  const db = await getDb();
  const row = await db.first<{
    id: string;
    user_id: string | null;
    language: string;
    mode: string;
    sub_mode: string;
    is_flagged: number;
  }>(
    "SELECT id, user_id, language, mode, sub_mode, is_flagged FROM test_results WHERE id = ? LIMIT 1",
    [resultId]
  );

  if (!row) {
    await db.run("DELETE FROM result_replays WHERE result_id = ?", [resultId]);
    return;
  }

  // Flagged runs keep their replay until reviewed
  if (Boolean(row.is_flagged)) {
    return;
  }

  if (!row.user_id || row.mode === "custom" || row.mode === "zen") {
    await db.run("DELETE FROM result_replays WHERE result_id = ?", [resultId]);
    return;
  }

  const top3 = await db.all<{ id: string }>(
    `SELECT id FROM test_results
     WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ? AND is_flagged = 0
     ORDER BY wpm DESC, accuracy DESC, created_at ASC
     LIMIT 3`,
    [row.user_id, row.language, row.mode, row.sub_mode]
  );
  const topIds = top3.map((r) => String(r.id));

  if (topIds.includes(resultId)) {
    // Approved run is within top 3 clean PBs — prune older clean replays outside top 3
    const placeholders = topIds.map(() => "?").join(", ");
    await db.run(
      `DELETE FROM result_replays
       WHERE user_id = ? AND language = ? AND mode = ? AND sub_mode = ?
         AND result_id NOT IN (${placeholders})
         AND result_id IN (SELECT id FROM test_results WHERE is_flagged = 0)`,
      [row.user_id, row.language, row.mode, row.sub_mode, ...topIds]
    );
  } else {
    // Approved run is outside top 3 PBs — clear replay blob immediately
    await db.run("DELETE FROM result_replays WHERE result_id = ?", [resultId]);
  }
}
