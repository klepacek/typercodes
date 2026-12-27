import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEnvVar } from "@/lib/env";
import { generateToken, newId, sha256 } from "@/lib/auth/crypto";
import { verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { sendPasswordResetEmail } from "@/lib/email";
import { isValidEmail } from "@/lib/moderation/contentFilter";

const GENERIC_MSG = "If an account exists for that email, a password reset link has been sent.";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = await checkPersistentRateLimit(`forgot_ip:${ip}`, 5, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${ipRl.retryAfterSec}s before retrying.` },
      { status: 429 }
    );
  }

  let body: { email?: string };
  try {
    body = (await req.json()) as { email?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const emailRl = await checkPersistentRateLimit(`forgot_email:${email}`, 3, 15 * 60 * 1000);
  if (!emailRl.allowed) {
    // Still return generic 200 to prevent account enumeration
    return NextResponse.json({ ok: true, message: GENERIC_MSG });
  }

  const db = await getDb();
  const user = await db.first<{ id: string; username: string; email: string }>(
    "SELECT id, username, email FROM users WHERE email = ? AND is_banned = 0 LIMIT 1",
    [email]
  );

  if (user) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes
    await db.run(
      "DELETE FROM password_reset_tokens WHERE user_id = ? AND (used_at IS NULL OR expires_at < ?)",
      [user.id, now.toISOString()]
    );

    const token = generateToken(32);
    const tokenHash = await sha256(token);
    await db.run(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [newId(), user.id, tokenHash, expiresAt.toISOString(), now.toISOString()]
    );

    const appUrl = (await getEnvVar("APP_URL")) || (await getEnvVar("SITE_URL")) || new URL(req.url).origin;
    const resetUrl = `${appUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    await sendPasswordResetEmail({ to: user.email, username: user.username, resetUrl });
  }

  return NextResponse.json({ ok: true, message: GENERIC_MSG });
}
