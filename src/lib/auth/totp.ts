import { getEnvVar } from "../env";
import { sha256, timingSafeEqualStr } from "./crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]!;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]!;
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31]!;
  }
  return out;
}

export function base32Decode(input: string): Uint8Array | null {
  const cleaned = input.toUpperCase().replace(/[\s=-]+/g, "");
  if (!cleaned) return null;
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]!);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

export function buildOtpAuthUri(username: string, secret: string): string {
  const label = `typer.codes:${encodeURIComponent(username)}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=typer.codes&algorithm=SHA1&digits=6&period=30`;
}

async function getTotpEncryptionKey(): Promise<CryptoKey> {
  const secret =
    (await getEnvVar("SESSION_SECRET")) ||
    "typercodes-dev-totp-secret-change-in-production";
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(`totp-enc:${secret}`));
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptTotpSecret(plaintext: string): Promise<string> {
  const key = await getTotpEncryptionKey();
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  return `v1:${bytesToHex(iv)}:${bytesToHex(new Uint8Array(ct))}`;
}

export async function decryptTotpSecret(stored: string): Promise<string> {
  if (!stored) return "";
  if (!stored.startsWith("v1:")) {
    return stored;
  }
  const parts = stored.split(":");
  if (parts.length !== 3) return "";
  const iv = hexToBytes(parts[1] ?? "");
  const ct = hexToBytes(parts[2] ?? "");
  if (!iv || !ct || iv.length !== 12) return "";
  try {
    const key = await getTotpEncryptionKey();
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ct as BufferSource
    );
    return decoder.decode(pt);
  } catch {
    return "";
  }
}

async function hotpCode(secretBytes: Uint8Array, counter: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes as BufferSource,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  view.setUint32(0, high, false);
  view.setUint32(4, low, false);

  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counterBuf));
  const offset = mac[mac.length - 1]! & 0x0f;
  const binary =
    ((mac[offset]! & 0x7f) << 24) |
    ((mac[offset + 1]! & 0xff) << 16) |
    ((mac[offset + 2]! & 0xff) << 8) |
    (mac[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export async function verifyTotpCode(
  secret: string,
  code: string,
  window = 1
): Promise<{ valid: boolean; timeStep?: number }> {
  const cleanCode = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanCode)) return { valid: false };
  const secretBytes = base32Decode(secret);
  if (!secretBytes || secretBytes.length === 0) return { valid: false };

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -window; delta <= window; delta++) {
    const step = currentStep + delta;
    const expected = await hotpCode(secretBytes, step);
    if (timingSafeEqualStr(cleanCode, expected)) {
      return { valid: true, timeStep: step };
    }
  }
  return { valid: false };
}

function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function generateRecoveryCodes(
  userId: string,
  count = 8
): Promise<{ plaintext: string[]; hashes: string[] }> {
  const plaintext: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let chars = "";
    for (let j = 0; j < 8; j++) {
      chars += RECOVERY_ALPHABET[bytes[j]! % RECOVERY_ALPHABET.length]!;
    }
    plaintext.push(`${chars.slice(0, 4)}-${chars.slice(4, 8)}`);
    hashes.push(await sha256(`recovery:${userId}:${chars}`));
  }
  return { plaintext, hashes };
}

export async function verifyAndConsumeRecoveryCode(
  userId: string,
  rawCode: string,
  storedHashes: string[]
): Promise<{ valid: boolean; remainingHashes: string[] }> {
  const normalized = normalizeRecoveryCode(rawCode);
  if (normalized.length !== 8 || storedHashes.length === 0) {
    return { valid: false, remainingHashes: storedHashes };
  }
  const candidateHash = await sha256(`recovery:${userId}:${normalized}`);
  let matchIndex = -1;
  for (let i = 0; i < storedHashes.length; i++) {
    if (timingSafeEqualStr(candidateHash, storedHashes[i] ?? "") && matchIndex === -1) {
      matchIndex = i;
    }
  }
  if (matchIndex === -1) {
    return { valid: false, remainingHashes: storedHashes };
  }
  const remainingHashes = storedHashes.filter((_, idx) => idx !== matchIndex);
  return { valid: true, remainingHashes };
}

async function getMfaChallengeKey(): Promise<CryptoKey> {
  const secret =
    (await getEnvVar("SESSION_SECRET")) ||
    "typercodes-dev-mfa-secret-change-in-production";
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`mfa-challenge:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

export async function signMfaChallenge(
  userId: string,
  rememberMe: boolean
): Promise<string> {
  const exp = Date.now() + MFA_CHALLENGE_TTL_MS;
  const nonceBytes = new Uint8Array(8);
  crypto.getRandomValues(nonceBytes);
  const payload = `${userId}.${rememberMe ? "1" : "0"}.${exp}.${bytesToHex(nonceBytes)}`;
  const key = await getMfaChallengeKey();
  const sig = bytesToHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
  return `${payload}.${sig}`;
}

export async function verifyMfaChallenge(
  token: string
): Promise<{ userId: string; rememberMe: boolean } | null> {
  if (!token || token.length > 256) return null;
  const parts = token.split(".");
  if (parts.length !== 5) return null;
  const [userId, rememberFlag, expStr, nonce, sig] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  if (
    !userId ||
    (rememberFlag !== "0" && rememberFlag !== "1") ||
    !/^\d+$/.test(expStr) ||
    !/^[a-f0-9]{16}$/.test(nonce) ||
    !/^[a-f0-9]{64}$/.test(sig)
  ) {
    return null;
  }
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;

  const payload = `${userId}.${rememberFlag}.${expStr}.${nonce}`;
  const key = await getMfaChallengeKey();
  const expectedSig = bytesToHex(
    new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)))
  );
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  return { userId, rememberMe: rememberFlag === "1" };
}
