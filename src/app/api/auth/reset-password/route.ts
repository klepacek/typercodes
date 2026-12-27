import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, sha256 } from "@/lib/auth/crypto";
import { invalidateSessionCache, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = await checkPersistentRateLimit(`reset_ip:${ip}`, 8, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${ipRl.retryAfterSec}s before retrying.` },
      { status: 429 }
    );
  }

  let body: { token?: string; newPassword?: string };
  try {
    body = (await req.json()) as { token?: string; newPassword?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (!token || token.length < 20) {
    return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const tokenHash = await sha256(token);
  const now = new Date().toISOString();

  const row = await db.first<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM password_reset_tokens
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
     LIMIT 1`,
    [tokenHash, now]
  );

  if (!row) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, row.user_id]);
  await db.run("UPDATE password_reset_tokens SET used_at = ? WHERE id = ?", [now, row.id]);
  await db.run("DELETE FROM sessions WHERE user_id = ?", [row.user_id]);
  invalidateSessionCache(row.user_id);

  return NextResponse.json({ ok: true });
}
