import { NextResponse } from "next/server";
import { getDb, plain } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: { isFlagged?: boolean; flagReason?: string | null };
  try {
    body = (await req.json()) as { isFlagged?: boolean; flagReason?: string | null };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = getDb();
  const existing = plain<Record<string, unknown>>(
    db.prepare("SELECT id FROM test_results WHERE id = ?").get(id)
  );
  if (!existing) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  const isFlagged = body.isFlagged ? 1 : 0;
  const flagReason = isFlagged ? (body.flagReason?.trim().slice(0, 120) || "flagged by admin") : null;
  db.prepare("UPDATE test_results SET is_flagged = ?, flag_reason = ? WHERE id = ?").run(
    isFlagged,
    flagReason,
    id
  );

  logAdminAction(auth.user.id, isFlagged ? "result.flag" : "result.approve", "test_result", id, {
    flagReason,
  });
  return NextResponse.json({ ok: true, id, isFlagged: Boolean(isFlagged) });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = getDb();
  const res = db.prepare("DELETE FROM test_results WHERE id = ?").run(id);
  if (res.changes === 0) return NextResponse.json({ error: "Result not found." }, { status: 404 });

  logAdminAction(auth.user.id, "result.delete", "test_result", id, {});
  return NextResponse.json({ ok: true });
}
