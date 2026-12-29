import { timingSafeEqualStr } from "./auth/crypto";
import { getEnvVar } from "./env";

const DEFAULT_TTL_SECONDS = 30 * 86400; // 30 days
const DOMAIN_PREFIX = "streak-unsub:";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) return null;
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const bin = atob(padded + "=".repeat(padLen));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function hmacSignBase64Url(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function getUnsubscribeSecret(): Promise<string> {
  return (await getEnvVar("SESSION_SECRET")) || (await getEnvVar("CRON_SECRET")) || "";
}

export async function createStreakUnsubscribeToken(
  userId: string,
  secret: string,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): Promise<string> {
  if (!userId || !secret) {
    throw new Error("userId and secret are required to sign an unsubscribe token");
  }
  const expSec = Math.floor(Date.now() / 1000) + Math.max(60, Math.floor(ttlSeconds));
  const payload = bytesToBase64Url(encoder.encode(`${userId}.${expSec}`));
  const sig = await hmacSignBase64Url(secret, `${DOMAIN_PREFIX}${payload}`);
  return `${payload}.${sig}`;
}

export async function verifyStreakUnsubscribeToken(
  token: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<{ valid: true; userId: string } | { valid: false; reason: string }> {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "Missing unsubscribe token." };
  }
  if (!secret) {
    return { valid: false, reason: "Unsubscribe verification is unavailable." };
  }

  const parts = token.trim().split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Invalid unsubscribe link." };
  }
  const [payload, sig] = parts;
  if (!payload || !sig) {
    return { valid: false, reason: "Invalid unsubscribe link." };
  }

  const expectedSig = await hmacSignBase64Url(secret, `${DOMAIN_PREFIX}${payload}`);
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return { valid: false, reason: "Invalid or tampered unsubscribe link." };
  }

  const decodedBytes = base64UrlToBytes(payload);
  if (!decodedBytes) {
    return { valid: false, reason: "Invalid unsubscribe link." };
  }
  const decoded = decoder.decode(decodedBytes);
  const dotIdx = decoded.lastIndexOf(".");
  if (dotIdx <= 0) {
    return { valid: false, reason: "Invalid unsubscribe link." };
  }
  const userId = decoded.slice(0, dotIdx);
  const expSec = Number(decoded.slice(dotIdx + 1));
  if (!userId || !Number.isFinite(expSec)) {
    return { valid: false, reason: "Invalid unsubscribe link." };
  }
  if (nowSec > expSec) {
    return { valid: false, reason: "This unsubscribe link has expired." };
  }

  return { valid: true, userId };
}

export function buildStreakUnsubscribeUrl(siteUrl: string, token: string): string {
  const base = (siteUrl || "https://typer.codes").replace(/\/+$/, "");
  return `${base}/unsubscribe/streak?token=${encodeURIComponent(token)}`;
}

export function buildStreakOneClickUnsubscribeUrl(siteUrl: string, token: string): string {
  const base = (siteUrl || "https://typer.codes").replace(/\/+$/, "");
  return `${base}/api/unsubscribe/streak?token=${encodeURIComponent(token)}`;
}
