import { getDb } from "../db";

interface BucketEntry {
  timestamps: number[];
}

const globalForRate = globalThis as typeof globalThis & {
  __typercodesRateBuckets?: Map<string, BucketEntry>;
};

const buckets = globalForRate.__typercodesRateBuckets ?? new Map<string, BucketEntry>();
globalForRate.__typercodesRateBuckets = buckets;

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = buckets.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);

  if (buckets.size > 4000) {
    for (const [k, v] of buckets.entries()) {
      if (v.timestamps.every((t) => t <= cutoff)) {
        buckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * D1/SQLite-backed sliding-window rate limiter that survives Worker isolate restarts.
 * Falls back gracefully to in-memory checkRateLimit if the DB call fails.
 */
export async function checkPersistentRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  try {
    const db = await getDb();
    const row = await db.first<{ count: number; reset_at: number }>(
      "SELECT count, reset_at FROM rate_limits WHERE key = ?",
      [key]
    );

    if (!row || Number(row.reset_at) <= now) {
      const nextReset = now + windowMs;
      await db.run(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = ?`,
        [key, nextReset, nextReset]
      );
      if (Math.random() < 0.02) {
        await db.run("DELETE FROM rate_limits WHERE reset_at < ?", [now]).catch(() => undefined);
      }
      return { allowed: true, retryAfterSec: 0 };
    }

    const currentCount = Number(row.count);
    const resetAt = Number(row.reset_at);
    if (currentCount >= limit) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }

    await db.run("UPDATE rate_limits SET count = count + 1 WHERE key = ?", [key]);
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}

export async function isPersistentRateLimited(
  key: string,
  limit: number
): Promise<{ limited: boolean; retryAfterSec: number }> {
  const now = Date.now();
  try {
    const db = await getDb();
    const row = await db.first<{ count: number; reset_at: number }>(
      "SELECT count, reset_at FROM rate_limits WHERE key = ?",
      [key]
    );
    if (!row || Number(row.reset_at) <= now) {
      return { limited: false, retryAfterSec: 0 };
    }
    if (Number(row.count) >= limit) {
      return {
        limited: true,
        retryAfterSec: Math.max(1, Math.ceil((Number(row.reset_at) - now) / 1000)),
      };
    }
    return { limited: false, retryAfterSec: 0 };
  } catch {
    return { limited: false, retryAfterSec: 0 };
  }
}

export async function clearPersistentRateLimit(key: string): Promise<void> {
  try {
    const db = await getDb();
    await db.run("DELETE FROM rate_limits WHERE key = ?", [key]);
  } catch {
    buckets.delete(key);
  }
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "local";
}
