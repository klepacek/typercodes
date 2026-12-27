import { NextResponse } from "next/server";
import { getDb, getSiteSettings } from "@/lib/db";
import { newId, sha256 } from "@/lib/auth/crypto";
import { verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidEmail, validateUsername } from "@/lib/moderation/contentFilter";
import { sendVerificationCodeEmail } from "@/lib/email";
import { isDisposableEmail, verifyBotChallenge } from "@/lib/auth/antibot";

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0]! % 1_000_000).padStart(6, "0");
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`reg_code:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many code requests. Try again in ${rl.retryAfterSec}s.` },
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

  const botCheck = await verifyBotChallenge({
    token: typeof body.botToken === "string" ? body.botToken : "",
    powNonce: typeof body.botNonce === "string" ? body.botNonce : "",
    honeypot: typeof body.honeypot === "string" ? body.honeypot : "",
    turnstileToken: typeof body.turnstileToken === "string" ? body.turnstileToken : "",
    clientIp: ip,
  });
  if (!botCheck.ok) {
    return NextResponse.json({ error: botCheck.error }, { status: botCheck.status || 403 });
  }

  const usernameCheck = validateUsername(username);
  if (!usernameCheck.ok) {
    return NextResponse.json({ error: usernameCheck.error }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (isDisposableEmail(email)) {
    return NextResponse.json(
      { error: "Temporary or disposable email addresses are not allowed." },
      { status: 400 }
    );
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  const db = await getDb();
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

  // Enforce 45s per-email resend cooldown
  const latest = await db.first<{ created_at: string }>(
    "SELECT created_at FROM email_verification_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1",
    [email]
  );
  if (latest) {
    const elapsedMs = Date.now() - new Date(latest.created_at).getTime();
    if (elapsedMs < 45_000) {
      const waitSec = Math.max(1, Math.ceil((45_000 - elapsedMs) / 1000));
      return NextResponse.json(
        { error: `Please wait ${waitSec}s before requesting another code.` },
        { status: 429 }
      );
    }
  }

  const code = generateSixDigitCode();
  const codeHash = await sha256(`${email}:${code}`);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

  await db.run("DELETE FROM email_verification_codes WHERE email = ?", [email]);
  await db.run(
    `INSERT INTO email_verification_codes (id, email, username, code_hash, attempts, expires_at, created_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    [newId(), email, username, codeHash, expiresAt.toISOString(), now.toISOString()]
  );

  const delivery = await sendVerificationCodeEmail({ to: email, username, code });
  if (!delivery.delivered && delivery.provider !== "console") {
    return NextResponse.json(
      { error: "Could not deliver verification email right now. Try again shortly." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    expiresInSec: 900,
    devMode: delivery.provider === "console",
  });
}
