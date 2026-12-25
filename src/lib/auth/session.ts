import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "../db";
import { generateToken, newId, sha256 } from "./crypto";
import type { PublicUser } from "../types";

export const SESSION_COOKIE_NAME = "tc_session";

const SHORT_TTL_MS = 1000 * 60 * 60 * 24 * 3; // 3 days
const LONG_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export async function createSession(
  userId: string,
  rememberMe: boolean,
  userAgent: string
): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = generateToken(32);
  const tokenHash = await sha256(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (rememberMe ? LONG_TTL_MS : SHORT_TTL_MS));

  await db.run(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [newId(), userId, tokenHash, expiresAt.toISOString(), now.toISOString(), userAgent.slice(0, 240)]
  );

  await db.run("UPDATE users SET last_login_at = ? WHERE id = ?", [now.toISOString(), userId]);
  await db.run("DELETE FROM sessions WHERE expires_at < ?", [now.toISOString()]);

  return { token, expiresAt };
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: Date): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  const db = await getDb();
  const tokenHash = await sha256(token);
  await db.run("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
}

export async function getUserBySessionToken(token: string | undefined): Promise<PublicUser | null> {
  if (!token) return null;
  const db = await getDb();
  const now = new Date().toISOString();
  const tokenHash = await sha256(token);
  const row = await db.first<Record<string, unknown>>(
    `SELECT u.*
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.expires_at > ?
       AND u.is_banned = 0
     LIMIT 1`,
    [tokenHash, now]
  );
  if (!row) return null;
  return rowToPublicUser(row);
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getUserBySessionToken(token);
}

export function extractTokenFromRequest(req: Request): string | undefined {
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function verifyCsrfOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export async function requireUser(req: Request): Promise<
  | { user: PublicUser; error?: never }
  | { user?: never; error: NextResponse }
> {
  if (!verifyCsrfOrigin(req)) {
    return { error: NextResponse.json({ error: "Invalid request origin" }, { status: 403 }) };
  }
  const token = extractTokenFromRequest(req);
  const user = await getUserBySessionToken(token);
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }
  return { user };
}

export async function requireAdmin(req: Request): Promise<
  | { user: PublicUser; error?: never }
  | { user?: never; error: NextResponse }
> {
  const result = await requireUser(req);
  if (result.error) return result;
  if (result.user.role !== "admin") {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }
  return { user: result.user };
}

export async function logAdminAction(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  const db = await getDb();
  await db.run(
    `INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [newId(), adminId, action, targetType, targetId, JSON.stringify(details), new Date().toISOString()]
  );
}
