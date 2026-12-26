import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidLanguage } from "@/lib/languages";
import { round1 } from "@/lib/scoring";
import { validateBio } from "@/lib/moderation/contentFilter";
import type { TestMode } from "@/lib/types";

const VALID_MODES = new Set<TestMode>(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);

function makeSlug(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`challenge_create:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many challenges created. Try again soon." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language =
    typeof body.language === "string" && isValidLanguage(body.language) ? body.language : null;
  const mode =
    typeof body.mode === "string" && VALID_MODES.has(body.mode as TestMode)
      ? (body.mode as TestMode)
      : "lines";
  if (!language) {
    return NextResponse.json({ error: "Valid language is required." }, { status: 400 });
  }

  const user = await getCurrentUser().catch(() => null);
  const rawName = user
    ? user.username
    : typeof body.creatorName === "string"
    ? body.creatorName.trim().slice(0, 24)
    : "Anonymous";
  const nameCheck = validateBio(rawName);
  const creatorName = rawName && nameCheck.ok ? rawName : "Anonymous";

  const subMode = typeof body.subMode === "string" ? body.subMode.slice(0, 24) : "";
  const targetLines = Math.max(4, Math.min(40, Math.floor(Number(body.targetLines || 12))));
  const seed =
    typeof body.seed === "number" && Number.isFinite(body.seed)
      ? Math.floor(body.seed)
      : null;
  const includeComments = body.includeComments !== false;
  const includeTypes = body.includeTypes !== false;
  const symbolBoost = Boolean(body.symbolBoost);
  const rawCustomCode =
    typeof body.customCode === "string" && body.customCode.trim()
      ? body.customCode.replace(/\r\n/g, "\n").slice(0, 3500)
      : null;

  if (seed === null && !rawCustomCode) {
    return NextResponse.json(
      { error: "Cannot create a challenge without a snippet seed or code." },
      { status: 400 }
    );
  }

  const creatorWpm = round1(Math.max(0, Math.min(350, Number(body.wpm || 0))));
  const creatorRawWpm = round1(Math.max(0, Math.min(450, Number(body.rawWpm || creatorWpm))));
  const creatorAccuracy = round1(Math.max(0, Math.min(100, Number(body.accuracy || 0))));
  const creatorConsistency = round1(Math.max(0, Math.min(100, Number(body.consistency || 0))));
  const creatorDurationSec = round1(Math.max(0.5, Math.min(600, Number(body.durationSec || 10))));

  const db = await getDb();
  const id = newId();
  let slug = makeSlug();
  const existing = await db.first<{ id: string }>("SELECT id FROM challenges WHERE slug = ?", [slug]);
  if (existing) slug = `${slug}${makeSlug().slice(0, 2)}`;

  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO challenges
     (id, slug, creator_user_id, creator_name, language, mode, sub_mode, target_lines, seed,
      include_comments, include_types, symbol_boost, custom_code,
      creator_wpm, creator_raw_wpm, creator_accuracy, creator_consistency, creator_duration_sec, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      slug,
      user ? user.id : null,
      creatorName,
      language,
      mode,
      subMode,
      targetLines,
      seed,
      includeComments ? 1 : 0,
      includeTypes ? 1 : 0,
      symbolBoost ? 1 : 0,
      rawCustomCode,
      creatorWpm,
      creatorRawWpm,
      creatorAccuracy,
      creatorConsistency,
      creatorDurationSec,
      now,
    ]
  );

  return NextResponse.json(
    { slug, url: `/challenge/${slug}` },
    { status: 201 }
  );
}
