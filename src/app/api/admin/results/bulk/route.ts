import { NextResponse } from "next/server";
import { getDb, invalidateChampionCache } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { pruneReplayAfterModeration } from "@/lib/replayDb";

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { action?: "approve" | "flag" | "delete"; ids?: string[]; flagReason?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const ids = Array.isArray(body.ids)
    ? body.ids.filter((id) => typeof id === "string" && id.length > 0).slice(0, 100)
    : [];
  if (
    ids.length === 0 ||
    (body.action !== "approve" && body.action !== "flag" && body.action !== "delete")
  ) {
    return NextResponse.json(
      { error: "Provide valid action and non-empty ids array." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const placeholders = ids.map(() => "?").join(",");

  if (body.action === "approve") {
    const res = await db.run(
      `UPDATE test_results SET is_flagged = 0, flag_reason = NULL WHERE id IN (${placeholders})`,
      ids
    );
    await Promise.all(ids.map((id) => pruneReplayAfterModeration(id).catch(() => undefined)));
    invalidateChampionCache();
    await logAdminAction(auth.user.id, "result.bulk_approve", "test_result", null, {
      count: res.changes,
    });
    return NextResponse.json({ ok: true, count: res.changes });
  }

  if (body.action === "flag") {
    const rawReason = body.flagReason?.trim().slice(0, 200) || "flagged by admin";
    const flagReason = rawReason.startsWith("[") ? rawReason : `[admin] ${rawReason}`;
    const res = await db.run(
      `UPDATE test_results SET is_flagged = 1, flag_reason = ? WHERE id IN (${placeholders})`,
      [flagReason, ...ids]
    );
    invalidateChampionCache();
    await logAdminAction(auth.user.id, "result.bulk_flag", "test_result", null, {
      count: res.changes,
      flagReason,
    });
    return NextResponse.json({ ok: true, count: res.changes });
  }

  await db.run(`DELETE FROM result_replays WHERE result_id IN (${placeholders})`, ids).catch(() => undefined);
  const res = await db.run(`DELETE FROM test_results WHERE id IN (${placeholders})`, ids);
  invalidateChampionCache();
  await logAdminAction(auth.user.id, "result.bulk_delete", "test_result", null, {
    count: res.changes,
  });
  return NextResponse.json({ ok: true, count: res.changes });
}
