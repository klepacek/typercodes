import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";

const VALID_STATUS = new Set(["open", "resolved", "dismissed", "all"]);
const VALID_TYPES = new Set(["user", "result", "snippet", "all"]);

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const sp = new URL(req.url).searchParams;
  const rawStatus = sp.get("status") || "open";
  const rawType = sp.get("targetType") || "all";
  const status = VALID_STATUS.has(rawStatus) ? rawStatus : "open";
  const targetType = VALID_TYPES.has(rawType) ? rawType : "all";
  const limit = Math.max(1, Math.min(100, Number(sp.get("limit") || 50)));

  const where: string[] = [];
  const params: unknown[] = [];
  if (status !== "all") {
    where.push("r.status = ?");
    params.push(status);
  }
  if (targetType !== "all") {
    where.push("r.target_type = ?");
    params.push(targetType);
  }

  const db = await getDb();
  const [rows, countsRow] = await Promise.all([
    db.all<Record<string, unknown>>(
      `SELECT r.id, r.reporter_user_id, r.target_type, r.target_id, r.target_username,
              r.reason, r.details, r.metadata_json, r.status, r.reviewed_by, r.reviewed_at,
              r.resolution_note, r.created_at,
              rep.username AS reporter_username,
              rev.username AS reviewer_username
       FROM reports r
       LEFT JOIN users rep ON rep.id = r.reporter_user_id
       LEFT JOIN users rev ON rev.id = r.reviewed_by
       ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [...params, limit]
    ),
    db.first<{ open_count: number; resolved_count: number; dismissed_count: number }>(
      `SELECT SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
              SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved_count,
              SUM(CASE WHEN status = 'dismissed' THEN 1 ELSE 0 END) AS dismissed_count
       FROM reports`
    ),
  ]);

  return NextResponse.json({
    counts: {
      open: Number(countsRow?.open_count ?? 0),
      resolved: Number(countsRow?.resolved_count ?? 0),
      dismissed: Number(countsRow?.dismissed_count ?? 0),
    },
    reports: rows.map((r) => {
      let metadata: Record<string, unknown> = {};
      try {
        metadata = JSON.parse(String(r.metadata_json || "{}"));
      } catch {
        metadata = {};
      }
      return {
        id: String(r.id),
        reporterUserId: r.reporter_user_id ? String(r.reporter_user_id) : null,
        reporterUsername: r.reporter_username ? String(r.reporter_username) : "guest",
        targetType: String(r.target_type) as "user" | "result" | "snippet",
        targetId: String(r.target_id || ""),
        targetUsername: String(r.target_username || ""),
        reason: String(r.reason),
        details: String(r.details || ""),
        metadata,
        status: String(r.status) as "open" | "resolved" | "dismissed",
        reviewerUsername: r.reviewer_username ? String(r.reviewer_username) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        resolutionNote: String(r.resolution_note || ""),
        createdAt: String(r.created_at),
      };
    }),
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { id?: string; status?: "open" | "resolved" | "dismissed"; resolutionNote?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id || (body.status !== "open" && body.status !== "resolved" && body.status !== "dismissed")) {
    return NextResponse.json({ error: "Provide valid report id and status." }, { status: 400 });
  }

  const note = typeof body.resolutionNote === "string" ? body.resolutionNote.trim().slice(0, 300) : "";
  const now = new Date().toISOString();
  const db = await getDb();

  const res = await db.run(
    `UPDATE reports
     SET status = ?, reviewed_by = ?, reviewed_at = ?, resolution_note = ?
     WHERE id = ?`,
    [body.status, auth.user.id, body.status === "open" ? null : now, note, id]
  );

  if (res.changes === 0) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  await logAdminAction(auth.user.id, `report.${body.status}`, "report", id, { note });
  return NextResponse.json({ ok: true });
}
