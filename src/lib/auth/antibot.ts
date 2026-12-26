import { getDb } from "../db";
import { getEnvVar } from "../env";
import { sha256 } from "./crypto";

const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MIN_DWELL_MS = 2000; // Reject instant automated submissions
const POW_DIFFICULTY = 16; // 4 leading hex zeros (~65k hashes, ~80-250ms in browser Web Crypto)
const POW_HEX_PREFIX = "0000";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "10minutemail.com",
  "10minutemail.net",
  "yopmail.com",
  "yopmail.fr",
  "sharklasers.com",
  "trashmail.com",
  "trashmail.net",
  "dispostable.com",
  "getnada.com",
  "maildrop.cc",
  "mohmal.com",
  "fakeinbox.com",
  "throwawaymail.com",
  "tempail.com",
  "emailondeck.com",
  "mintemail.com",
  "mailnesia.com",
]);

export function isDisposableEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  if (!domain) return false;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  for (const d of DISPOSABLE_DOMAINS) {
    if (domain.endsWith(`.${d}`)) return true;
  }
  return false;
}

async function getSigningKey(): Promise<CryptoKey> {
  const secret =
    (await getEnvVar("SESSION_SECRET")) ||
    "typercodes-dev-antibot-secret-change-in-production";
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(`antibot:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function randomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createBotChallenge(): Promise<{
  token: string;
  noncePrefix: string;
  difficulty: number;
  issuedAt: number;
  turnstileSiteKey: string | null;
}> {
  const id = randomHex(8);
  const noncePrefix = randomHex(8);
  const issuedAt = Date.now();
  const payload = `${id}.${noncePrefix}.${issuedAt}`;
  const key = await getSigningKey();
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const sig = toHex(sigBuf);
  const turnstileSiteKey = (await getEnvVar("TURNSTILE_SITE_KEY")) || null;

  return {
    token: `${payload}.${sig}`,
    noncePrefix,
    difficulty: POW_DIFFICULTY,
    issuedAt,
    turnstileSiteKey,
  };
}

export async function verifyBotChallenge(params: {
  token: string;
  powNonce: string;
  honeypot?: string;
  turnstileToken?: string;
  clientIp?: string;
}): Promise<{ ok: true } | { ok: false; error: string; status?: number }> {
  // 1. Silent honeypot trap
  if (params.honeypot && params.honeypot.trim().length > 0) {
    return { ok: false, error: "Verification failed. Please refresh and try again.", status: 403 };
  }

  const rawToken = typeof params.token === "string" ? params.token.trim() : "";
  const powNonce = typeof params.powNonce === "string" ? params.powNonce.trim() : "";
  if (!rawToken || !powNonce || rawToken.length > 256 || powNonce.length > 64) {
    return {
      ok: false,
      error: "Please complete the human verification check before continuing.",
      status: 400,
    };
  }

  const parts = rawToken.split(".");
  if (parts.length !== 4) {
    return { ok: false, error: "Invalid verification token. Refresh and try again.", status: 400 };
  }
  const [id, noncePrefix, issuedStr, sig] = parts as [string, string, string, string];
  if (!/^[a-f0-9]{16}$/.test(id) || !/^[a-f0-9]{16}$/.test(noncePrefix) || !/^\d+$/.test(issuedStr)) {
    return { ok: false, error: "Invalid verification token.", status: 400 };
  }

  // 2. Verify HMAC signature
  const payload = `${id}.${noncePrefix}.${issuedStr}`;
  const key = await getSigningKey();
  const expectedSigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const expectedSig = toHex(expectedSigBuf);
  if (!constantTimeEqual(sig, expectedSig)) {
    return { ok: false, error: "Invalid verification signature. Refresh and try again.", status: 403 };
  }

  // 3. Verify freshness & minimum dwell time
  const issuedAt = Number(issuedStr);
  const ageMs = Date.now() - issuedAt;
  if (ageMs < MIN_DWELL_MS) {
    return {
      ok: false,
      error: "Verification submitted too quickly. Wait a second and try again.",
      status: 400,
    };
  }
  if (ageMs > CHALLENGE_TTL_MS) {
    return {
      ok: false,
      error: "Verification challenge expired. Click verify again.",
      status: 400,
    };
  }

  // 4. Verify SHA-256 Proof-of-Work
  const powHash = await sha256(`${noncePrefix}:${powNonce}`);
  if (!powHash.startsWith(POW_HEX_PREFIX)) {
    return {
      ok: false,
      error: "Human verification proof failed. Please retry.",
      status: 403,
    };
  }

  // 5. Reject replay of the same challenge ID
  const db = await getDb();
  const replayKey = `bot_used:${id}`;
  const now = Date.now();
  const existing = await db.first<{ key: string }>(
    "SELECT key FROM rate_limits WHERE key = ? AND reset_at > ?",
    [replayKey, now]
  );
  if (existing) {
    return {
      ok: false,
      error: "This verification check was already used. Please verify again.",
      status: 403,
    };
  }
  await db.run(
    "INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)",
    [replayKey, now + CHALLENGE_TTL_MS]
  );

  // 6. Optional Cloudflare Turnstile verification (when TURNSTILE_SECRET is configured)
  const turnstileSecret = await getEnvVar("TURNSTILE_SECRET");
  if (turnstileSecret) {
    const tsToken = typeof params.turnstileToken === "string" ? params.turnstileToken.trim() : "";
    if (!tsToken || tsToken.length > 2048) {
      return {
        ok: false,
        error: "Complete the Cloudflare verification check to continue.",
        status: 403,
      };
    }

    const allowedHostnamesRaw = await getEnvVar("TURNSTILE_HOSTNAMES");
    const allowedHostnames = new Set(
      allowedHostnamesRaw
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean)
    );

    try {
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: tsToken,
          ...(params.clientIp ? { remoteip: params.clientIp } : {}),
        }),
      });
      if (!r.ok) throw new Error(`siteverify ${r.status}`);
      const result = (await r.json()) as {
        success?: boolean;
        action?: string;
        hostname?: string;
      };
      if (
        !result.success ||
        (result.action && result.action !== "signup") ||
        (allowedHostnames.size > 0 && (!result.hostname || !allowedHostnames.has(result.hostname)))
      ) {
        return {
          ok: false,
          error: "Bot verification check failed. Please retry.",
          status: 403,
        };
      }
    } catch {
      return {
        ok: false,
        error: "Could not reach verification service. Please try again.",
        status: 403,
      };
    }
  }

  return { ok: true };
}
