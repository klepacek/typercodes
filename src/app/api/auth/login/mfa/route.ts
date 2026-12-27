import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "@/lib/db";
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
import {
  decryptTotpSecret,
  verifyAndConsumeRecoveryCode,
  verifyMfaChallenge,
  verifyTotpCode,
} from "@/lib/auth/totp";

function parseHashes(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = await checkPersistentRateLimit(`mfa_ip:${ip}`, 12, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: `Too many verification attempts. Wait ${ipRl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let body: { mfaToken?: string; code?: string };
  try {
    body = (await req.json()) as { mfaToken?: string; code?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mfaToken = typeof body.mfaToken === "string" ? body.mfaToken.trim() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";

  const challenge = await verifyMfaChallenge(mfaToken);
  if (!challenge) {
    return NextResponse.json(
      { error: "Verification session expired. Sign in again." },
      { status: 401 }
    );
  }
  if (!code) {
    return NextResponse.json({ error: "Enter your 6-digit code or recovery code." }, { status: 400 });
  }

  const userKey = `mfa_user:${challenge.userId}`;
  const userCheck = await isPersistentRateLimited(userKey, 6);
  if (userCheck.limited) {
    return NextResponse.json(
      { error: `Too many failed 2FA attempts. Try again in ${userCheck.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM users WHERE id = ? LIMIT 1",
    [challenge.userId]
  );
  if (!row || Number(row.is_banned) === 1 || Number(row.totp_enabled) !== 1) {
    return NextResponse.json({ error: "Verification failed." }, { status: 401 });
  }

  const secret = await decryptTotpSecret(String(row.totp_secret ?? ""));
  let verified = false;
  let usedRecovery = false;

  // 1. Try 6-digit TOTP with single-use step replay guard
  const totpCheck = await verifyTotpCode(secret, code, 1);
  if (totpCheck.valid && totpCheck.timeStep !== undefined) {
    const replayKey = `totp_used:${challenge.userId}:${totpCheck.timeStep}`;
    const now = Date.now();
    const used = await db.first<{ key: string }>(
      "SELECT key FROM rate_limits WHERE key = ? AND reset_at > ?",
      [replayKey, now]
    );
    if (used) {
      return NextResponse.json(
        { error: "This code was already used. Wait for the next code." },
        { status: 401 }
      );
    }
    await db.run(
      "INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)",
      [replayKey, now + 90_000]
    );
    verified = true;
  } else {
    // 2. Fallback to single-use recovery code
    const storedHashes = parseHashes(row.totp_recovery_hashes_json);
    const recovery = await verifyAndConsumeRecoveryCode(challenge.userId, code, storedHashes);
    if (recovery.valid) {
      await db.run(
        "UPDATE users SET totp_recovery_hashes_json = ? WHERE id = ?",
        [JSON.stringify(recovery.remainingHashes), challenge.userId]
      );
      verified = true;
      usedRecovery = true;
    }
  }

  if (!verified) {
    await checkPersistentRateLimit(userKey, 6, 15 * 60 * 1000);
    if (row.role === "admin") {
      await logAdminAction(null, "security.admin_mfa_failed", "user", challenge.userId, {
        username: String(row.username),
        ip,
      }).catch(() => undefined);
    }
    return NextResponse.json({ error: "Invalid verification code." }, { status: 401 });
  }

  await clearPersistentRateLimit(userKey);
  if (usedRecovery && row.role === "admin") {
    await logAdminAction(challenge.userId, "security.mfa_recovery_used", "user", challenge.userId, {
      username: String(row.username),
      ip,
    }).catch(() => undefined);
  }

  const user = rowToPublicUser(row);
  const { token, expiresAt } = await createSession(
    user.id,
    challenge.rememberMe,
    req.headers.get("user-agent") ?? "",
    true
  );
  const res = NextResponse.json(
    { user, usedRecovery },
    { headers: { "Cache-Control": "no-store, private" } }
  );
  attachSessionCookie(res, token, expiresAt);
  return res;
}
