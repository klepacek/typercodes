import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { requireUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = (await req.json()) as { currentPassword?: string; newPassword?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
    return NextResponse.json(
      { error: "Enter your current password and a new password (at least 8 characters)." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const row = await db.first<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [auth.user.id]);
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }

  const nextHash = await hashPassword(newPassword);
  await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [nextHash, auth.user.id]);
  return NextResponse.json({ ok: true });
}
