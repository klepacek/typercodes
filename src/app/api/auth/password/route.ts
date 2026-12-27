import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, sha256, verifyPassword } from "@/lib/auth/crypto";
import { extractTokenFromRequest, invalidateSessionCache, requireUser } from "@/lib/auth/session";
import { checkPersistentRateLimit } from "@/lib/auth/rateLimit";

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const rl = await checkPersistentRateLimit(`pw_change:${auth.user.id}`, 6, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many password change attempts. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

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

  // Revoke all other active sessions for this user, keeping the current one
  const currentToken = extractTokenFromRequest(req);
  if (currentToken) {
    const currentHash = await sha256(currentToken);
    await db.run("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", [
      auth.user.id,
      currentHash,
    ]);
  } else {
    await db.run("DELETE FROM sessions WHERE user_id = ?", [auth.user.id]);
  }
  invalidateSessionCache(auth.user.id);

  return NextResponse.json({ ok: true });
}
