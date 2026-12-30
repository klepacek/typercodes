import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "../db";
import { getEnvVar } from "../env";
import { generateToken, newId, sha256 } from "./crypto";
import { checkPersistentRateLimit, getClientIp, isPersistentRateLimited } from "./rateLimit";
import type { PublicUser } from "../types";

export const SESSION_COOKIE_NAME = "tc_session";

const SHORT_TTL_MS = 1000 * 60 * 60 * 24 * 3; // 3 days
const LONG_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const ADMIN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days max for admin sessions
const SESSION_CACHE_TTL_MS = 15_000;
const SESSION_CACHE_MAX = 200;

const globalForSession = globalThis as typeof globalThis & {
  __typercodesSessionCache?: Map<
    string,
    { user: PublicUser | null; mfaVerified: boolean; expiresAt: number }
  >;
};

function getSessionCache() {
  if (!globalForSession.__typercodesSessionCache) {
    globalForSession.__typercodesSessionCache = new Map();
  }
  return globalForSession.__typercodesSessionCache;
}

export function invalidateSessionCache(userId?: string, tokenHash?: string): void {
  const cache = getSessionCache();
  if (tokenHash) {
    cache.delete(tokenHash);
    return;
  }
  if (userId) {
    for (const [k, v] of cache.entries()) {
      if (v.user?.id === userId) {
        cache.delete(k);
      }
    }
    return;
  }
  cache.clear();
}

export async function createSession(
  userId: string,
  rememberMe: boolean,
  userAgent: string,
  mfaVerified = false
): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const userRow = await db.first<{ role: string }>("SELECT role FROM users WHERE id = ?", [userId]);
  const isAdmin = userRow?.role === "admin";
  const ttlMs = isAdmin
    ? Math.min(rememberMe ? LONG_TTL_MS : SHORT_TTL_MS, ADMIN_TTL_MS)
    : rememberMe
    ? LONG_TTL_MS
    : SHORT_TTL_MS;

  const token = generateToken(32);
  const tokenHash = await sha256(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  await db.run(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, user_agent, mfa_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      newId(),
      userId,
      tokenHash,
      expiresAt.toISOString(),
      now.toISOString(),
      userAgent.slice(0, 240),
      mfaVerified ? 1 : 0,
    ]
  );

  await db.run("UPDATE users SET last_login_at = ? WHERE id = ?", [now.toISOString(), userId]);
  await db.run("DELETE FROM sessions WHERE expires_at < ?", [now.toISOString()]);
  invalidateSessionCache(userId);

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
  invalidateSessionCache(undefined, tokenHash);
  await db.run("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
}

export async function getSessionAuthByToken(
  token: string | undefined
): Promise<{ user: PublicUser; mfaVerified: boolean } | null> {
  if (!token) return null;
  const tokenHash = await sha256(token);
  const cache = getSessionCache();
  const nowMs = Date.now();
  const cached = cache.get(tokenHash);
  if (cached && cached.expiresAt > nowMs) {
    return cached.user ? { user: cached.user, mfaVerified: cached.mfaVerified } : null;
  }

  const db = await getDb();
  const now = new Date(nowMs).toISOString();
  const row = await db.first<Record<string, unknown>>(
    `SELECT u.*, s.mfa_verified AS session_mfa_verified
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.expires_at > ?
       AND u.is_banned = 0
     LIMIT 1`,
    [tokenHash, now]
  );
  const user = row ? rowToPublicUser(row) : null;
  const mfaVerified = row ? Boolean(row.session_mfa_verified) : false;
  if (cache.size >= SESSION_CACHE_MAX) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(tokenHash, { user, mfaVerified, expiresAt: nowMs + SESSION_CACHE_TTL_MS });
  return user ? { user, mfaVerified } : null;
}

export async function getUserBySessionToken(token: string | undefined): Promise<PublicUser | null> {
  const auth = await getSessionAuthByToken(token);
  return auth?.user ?? null;
}

export const getCurrentSessionAuth = cache(
  async (): Promise<{ user: PublicUser; mfaVerified: boolean } | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return getSessionAuthByToken(token);
  }
);

export async function getCurrentUser(): Promise<PublicUser | null> {
  const auth = await getCurrentSessionAuth();
  return auth?.user ?? null;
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

  const secFetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") return false;

  let host: string | null = null;
  try {
    host = new URL(req.url).host;
  } catch {
    host = req.headers.get("host");
  }
  if (!host) return false;

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const parsed = new URL(referer);
      return parsed.host === host;
    } catch {
      return false;
    }
  }

  return secFetchSite === "same-origin";
}

export async function isAuthorizedAdmin(user: PublicUser | null): Promise<boolean> {
  if (!user || user.role !== "admin") return false;
  const rawAllowed = await getEnvVar("ADMIN_ALLOWED_USERNAMES");
  if (!rawAllowed) return true;
  const allowed = rawAllowed
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return allowed.includes(user.username.toLowerCase());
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
  const ip = getClientIp(req);
  const probeKey = `admin_probe:${ip}`;
  const probeStatus = await isPersistentRateLimited(probeKey, 10);
  if (probeStatus.limited) {
    return {
      error: NextResponse.json(
        { error: `Too many requests. Retry in ${probeStatus.retryAfterSec}s.` },
        { status: 429 }
      ),
    };
  }

  const pathname = (() => {
    try {
      return new URL(req.url).pathname;
    } catch {
      return "/api/admin";
    }
  })();

  if (!verifyCsrfOrigin(req)) {
    await checkPersistentRateLimit(probeKey, 10, 15 * 60 * 1000);
    await logAdminAction("system", "security.admin_denied", "endpoint", pathname, {
      reason: "csrf_origin",
      ip,
      method: req.method,
    }).catch(() => undefined);
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  const token = extractTokenFromRequest(req);
  const sessionAuth = await getSessionAuthByToken(token);
  if (!sessionAuth) {
    await checkPersistentRateLimit(probeKey, 10, 15 * 60 * 1000);
    await logAdminAction("system", "security.admin_denied", "endpoint", pathname, {
      reason: "unauthenticated",
      ip,
      method: req.method,
    }).catch(() => undefined);
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  const { user, mfaVerified } = sessionAuth;
  if (!(await isAuthorizedAdmin(user))) {
    await checkPersistentRateLimit(probeKey, 10, 15 * 60 * 1000);
    await logAdminAction(user.id, "security.admin_denied", "endpoint", pathname, {
      reason: "unauthorized_role",
      username: user.username,
      ip,
      method: req.method,
    }).catch(() => undefined);
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  if (user.totpEnabled && !mfaVerified) {
    await checkPersistentRateLimit(probeKey, 10, 15 * 60 * 1000);
    await logAdminAction(user.id, "security.admin_denied", "endpoint", pathname, {
      reason: "mfa_required",
      username: user.username,
      ip,
      method: req.method,
    }).catch(() => undefined);
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  return { user };
}

export async function logAdminAction(
  adminId: string | null,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  const db = await getDb();
  const safeAdminId = !adminId || adminId === "system" ? null : adminId;
  await db.run(
    `INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [newId(), safeAdminId, action, targetType, targetId, JSON.stringify(details), new Date().toISOString()]
  );
}
