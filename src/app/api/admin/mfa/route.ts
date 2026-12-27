import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sha256, verifyPassword } from "@/lib/auth/crypto";
import {
  extractTokenFromRequest,
  invalidateSessionCache,
  logAdminAction,
  requireAdmin,
} from "@/lib/auth/session";
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from "@/lib/auth/totp";

const NO_STORE = { "Cache-Control": "no-store, private" };

function parseHashes(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const db = await getDb();
  const row = await db.first<{ totp_enabled: number; totp_recovery_hashes_json: string }>(
    "SELECT totp_enabled, totp_recovery_hashes_json FROM users WHERE id = ?",
    [auth.user.id]
  );
  const hashes = parseHashes(row?.totp_recovery_hashes_json);
  return NextResponse.json(
    {
      enabled: Boolean(row?.totp_enabled),
      recoveryRemaining: hashes.length,
    },
    { headers: NO_STORE }
  );
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { action?: string; code?: string; password?: string };
  try {
    body = (await req.json()) as { action?: string; code?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT password_hash, totp_secret, totp_enabled, totp_recovery_hashes_json FROM users WHERE id = ?",
    [auth.user.id]
  );
  if (!row) {
    return NextResponse.json({ error: "User not found." }, { status: 404, headers: NO_STORE });
  }

  if (body.action === "begin") {
    if (Number(row.totp_enabled) === 1) {
      return NextResponse.json(
        { error: "2FA is already enabled. Disable it first to re-enroll." },
        { status: 400, headers: NO_STORE }
      );
    }
    const secret = generateTotpSecret();
    const encrypted = await encryptTotpSecret(secret);
    await db.run(
      "UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?",
      [encrypted, auth.user.id]
    );
    const otpauthUri = buildOtpAuthUri(auth.user.username, secret);
    return NextResponse.json({ secret, otpauthUri }, { headers: NO_STORE });
  }

  if (body.action === "confirm") {
    if (Number(row.totp_enabled) === 1) {
      return NextResponse.json({ error: "2FA is already enabled." }, { status: 400, headers: NO_STORE });
    }
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const secret = await decryptTotpSecret(String(row.totp_secret ?? ""));
    if (!secret) {
      return NextResponse.json(
        { error: "Start 2FA setup first." },
        { status: 400, headers: NO_STORE }
      );
    }
    const check = await verifyTotpCode(secret, code, 1);
    if (!check.valid) {
      return NextResponse.json(
        { error: "That 6-digit code doesn't match. Check your authenticator clock and try again." },
        { status: 400, headers: NO_STORE }
      );
    }
    const { plaintext, hashes } = await generateRecoveryCodes(auth.user.id, 8);
    await db.run(
      "UPDATE users SET totp_enabled = 1, totp_recovery_hashes_json = ? WHERE id = ?",
      [JSON.stringify(hashes), auth.user.id]
    );

    const currentToken = extractTokenFromRequest(req);
    if (currentToken) {
      const tokenHash = await sha256(currentToken);
      await db.run(
        "UPDATE sessions SET mfa_verified = 1 WHERE user_id = ? AND token_hash = ?",
        [auth.user.id, tokenHash]
      );
    }
    invalidateSessionCache(auth.user.id);
    await logAdminAction(auth.user.id, "security.mfa_enabled", "user", auth.user.id, {
      username: auth.user.username,
    });
    return NextResponse.json({ ok: true, recoveryCodes: plaintext }, { headers: NO_STORE });
  }

  if (body.action === "regenerate_recovery") {
    if (Number(row.totp_enabled) !== 1) {
      return NextResponse.json({ error: "2FA is not enabled." }, { status: 400, headers: NO_STORE });
    }
    const password = typeof body.password === "string" ? body.password : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!password || !(await verifyPassword(password, String(row.password_hash ?? "")))) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401, headers: NO_STORE });
    }
    const secret = await decryptTotpSecret(String(row.totp_secret ?? ""));
    const check = await verifyTotpCode(secret, code, 1);
    if (!check.valid) {
      return NextResponse.json({ error: "Invalid authenticator code." }, { status: 401, headers: NO_STORE });
    }
    const { plaintext, hashes } = await generateRecoveryCodes(auth.user.id, 8);
    await db.run(
      "UPDATE users SET totp_recovery_hashes_json = ? WHERE id = ?",
      [JSON.stringify(hashes), auth.user.id]
    );
    await logAdminAction(auth.user.id, "security.mfa_recovery_regenerated", "user", auth.user.id, {
      username: auth.user.username,
    });
    return NextResponse.json({ ok: true, recoveryCodes: plaintext }, { headers: NO_STORE });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: { password?: string; code?: string };
  try {
    body = (await req.json()) as { password?: string; code?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
  }

  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT password_hash, totp_secret, totp_enabled, totp_recovery_hashes_json FROM users WHERE id = ?",
    [auth.user.id]
  );
  if (!row || Number(row.totp_enabled) !== 1) {
    return NextResponse.json({ error: "2FA is not enabled." }, { status: 400, headers: NO_STORE });
  }
  if (!password || !(await verifyPassword(password, String(row.password_hash ?? "")))) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401, headers: NO_STORE });
  }

  const secret = await decryptTotpSecret(String(row.totp_secret ?? ""));
  const totpCheck = await verifyTotpCode(secret, code, 1);
  let verified = totpCheck.valid;
  if (!verified) {
    const recovery = await verifyAndConsumeRecoveryCode(
      auth.user.id,
      code,
      parseHashes(row.totp_recovery_hashes_json)
    );
    verified = recovery.valid;
  }
  if (!verified) {
    return NextResponse.json(
      { error: "Enter a valid authenticator or recovery code." },
      { status: 401, headers: NO_STORE }
    );
  }

  await db.run(
    "UPDATE users SET totp_secret = '', totp_enabled = 0, totp_recovery_hashes_json = '[]' WHERE id = ?",
    [auth.user.id]
  );
  invalidateSessionCache(auth.user.id);
  await logAdminAction(auth.user.id, "security.mfa_disabled", "user", auth.user.id, {
    username: auth.user.username,
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
