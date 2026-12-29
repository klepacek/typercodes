import { NextResponse } from "next/server";
import { getDb, getSiteSettings, rowToPublicUser } from "@/lib/db";
import { hashPassword, newId, sha256, timingSafeEqualStr } from "@/lib/auth/crypto";
import { attachSessionCookie, createSession, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidEmail, validateUsername } from "@/lib/moderation/contentFilter";
import { isWithinOgAutoGrantWindow } from "@/lib/gamification";
import { DEFAULT_PREFERENCES } from "@/lib/types";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const settings = await getSiteSettings();
  if (settings.maintenanceMode) {
    return NextResponse.json(
      { error: "Registration is unavailable during maintenance." },
      { status: 503 }
    );
  }
  if (!settings.registrationOpen) {
    return NextResponse.json(
      { error: "New registrations are currently closed." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";

  const usernameCheck = validateUsername(username);
  if (!usernameCheck.ok) {
    return NextResponse.json({ error: usernameCheck.error }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 }
    );
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the 6-digit verification code sent to your email." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const codeRow = await db.first<{
    id: string;
    code_hash: string;
    attempts: number;
    expires_at: string;
  }>(
    `SELECT id, code_hash, attempts, expires_at
     FROM email_verification_codes
     WHERE email = ?
     ORDER BY created_at DESC
     LIMIT 1`,
    [email]
  );

  if (!codeRow || new Date(codeRow.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "Verification code expired. Request a new one." },
      { status: 400 }
    );
  }
  if (Number(codeRow.attempts) >= 5) {
    return NextResponse.json(
      { error: "Too many incorrect attempts. Request a new verification code." },
      { status: 429 }
    );
  }

  const expectedHash = await sha256(`${email}:${code}`);
  if (!timingSafeEqualStr(expectedHash, codeRow.code_hash)) {
    await db.run(
      "UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = ?",
      [codeRow.id]
    );
    return NextResponse.json(
      { error: "Incorrect verification code." },
      { status: 400 }
    );
  }

  const existing = await db.first<{ id: string }>(
    "SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1",
    [username, email]
  );
  if (existing) {
    return NextResponse.json(
      { error: "That username or email is already taken." },
      { status: 409 }
    );
  }

  await db.run("DELETE FROM email_verification_codes WHERE email = ?", [email]);

  const id = newId();
  const now = new Date().toISOString();
  const isOg = isWithinOgAutoGrantWindow() ? 1 : 0;
  const passwordHash = await hashPassword(password);
  await db.run(
    `INSERT INTO users (id, username, email, password_hash, role, is_og, preferences_json, created_at)
     VALUES (?, ?, ?, ?, 'user', ?, ?, ?)`,
    [id, username, email, passwordHash, isOg, JSON.stringify(DEFAULT_PREFERENCES), now]
  );

  const row = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [id]);
  const user = rowToPublicUser(row!);

  const { token, expiresAt } = await createSession(id, true, req.headers.get("user-agent") ?? "");
  const res = NextResponse.json({ user }, { status: 201 });
  attachSessionCookie(res, token, expiresAt);
  return res;
}
