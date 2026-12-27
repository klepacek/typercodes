import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "@/lib/db";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/auth/crypto";
import { signMfaChallenge } from "@/lib/auth/totp";
import {
  attachSessionCookie,
  createSession,
  logAdminAction,
  verifyCsrfOrigin,
} from "@/lib/auth/session";
import {
  checkPersistentRateLimit,
  clearPersistentRateLimit,
  getClientIp,
  isPersistentRateLimited,
} from "@/lib/auth/rateLimit";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = await checkPersistentRateLimit(`login_ip:${ip}`, 12, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Wait ${ipRl.retryAfterSec}s before retrying.` },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const identifier = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const rememberMe = body.rememberMe !== false;

  if (!identifier || !password) {
    return NextResponse.json({ error: "Email/username and password are required." }, { status: 400 });
  }

  const acctKey = `login_acct:${identifier}`;
  const acctCheck = await isPersistentRateLimited(acctKey, 6);
  if (acctCheck.limited) {
    return NextResponse.json(
      { error: `Too many failed attempts for this account. Try again in ${acctCheck.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1",
    [identifier, identifier]
  );

  const valid = row
    ? await verifyPassword(password, String(row.password_hash ?? ""))
    : (await verifyPassword(password, DUMMY_PASSWORD_HASH), false);
  if (!row || !valid) {
    await checkPersistentRateLimit(acctKey, 6, 15 * 60 * 1000);
    if (row && row.role === "admin") {
      await logAdminAction(null, "security.admin_login_failed", "user", String(row.id), {
        username: String(row.username),
        ip,
      }).catch(() => undefined);
    }
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  if (row.is_banned) {
    const reason = typeof row.ban_reason === "string" ? row.ban_reason.trim() : "";
    return NextResponse.json(
      {
        error: reason
          ? `This account has been suspended: ${reason}`
          : "This account has been suspended.",
      },
      { status: 403 }
    );
  }

  await clearPersistentRateLimit(acctKey);
  const user = rowToPublicUser(row);

  if (Number(row.totp_enabled) === 1) {
    const mfaToken = await signMfaChallenge(user.id, rememberMe);
    return NextResponse.json(
      { mfaRequired: true, mfaToken },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  }

  const { token, expiresAt } = await createSession(user.id, rememberMe, req.headers.get("user-agent") ?? "", false);
  const res = NextResponse.json({ user });
  attachSessionCookie(res, token, expiresAt);
  return res;
}
