import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { round1 } from "@/lib/scoring";
import { LANGUAGE_MAP } from "@/lib/languages";
import { createUserNotification } from "@/lib/notifications";
import { validateBio } from "@/lib/moderation/contentFilter";
import type { LanguageId } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM challenges WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (!row) {
    return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
  }

  const attempts = await db.all<Record<string, unknown>>(
    `SELECT id, user_id, player_name, wpm, raw_wpm, accuracy, consistency, duration_sec, created_at
     FROM challenge_attempts
     WHERE challenge_id = ?
     ORDER BY wpm DESC, accuracy DESC, created_at ASC
     LIMIT 50`,
    [String(row.id)]
  );

  return NextResponse.json({
    challenge: {
      id: String(row.id),
      slug: String(row.slug),
      creatorName: String(row.creator_name),
      language: String(row.language),
      mode: String(row.mode),
      subMode: String(row.sub_mode ?? ""),
      targetLines: Number(row.target_lines ?? 12),
      seed: row.seed === null || row.seed === undefined ? null : Number(row.seed),
      includeComments: Boolean(row.include_comments),
      includeTypes: Boolean(row.include_types),
      symbolBoost: Boolean(row.symbol_boost),
      customCode: row.custom_code ? String(row.custom_code) : null,
      creatorWpm: Number(row.creator_wpm ?? 0),
      creatorRawWpm: Number(row.creator_raw_wpm ?? 0),
      creatorAccuracy: Number(row.creator_accuracy ?? 0),
      creatorConsistency: Number(row.creator_consistency ?? 0),
      creatorDurationSec: Number(row.creator_duration_sec ?? 0),
      createdAt: String(row.created_at),
    },
    attempts: attempts.map((a, idx) => ({
      rank: idx + 1,
      id: String(a.id),
      playerName: String(a.player_name),
      wpm: Number(a.wpm),
      rawWpm: Number(a.raw_wpm),
      accuracy: Number(a.accuracy),
      consistency: Number(a.consistency),
      durationSec: Number(a.duration_sec),
      createdAt: String(a.created_at),
    })),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`challenge_attempt:${ip}`, 40, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts submitted." }, { status: 429 });
  }

  const { slug } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT id, creator_user_id, creator_name, language, creator_wpm, creator_accuracy FROM challenges WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (!row) {
    return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
  }

  const user = await getCurrentUser().catch(() => null);
  const rawName = user
    ? user.username
    : typeof body.playerName === "string"
    ? body.playerName.trim().slice(0, 24)
    : "Guest";
  const nameCheck = validateBio(rawName);
  const playerName = rawName && nameCheck.ok ? rawName : "Guest";

  const wpm = round1(Math.max(0, Math.min(350, Number(body.wpm || 0))));
  const rawWpm = round1(Math.max(0, Math.min(450, Number(body.rawWpm || wpm))));
  const accuracy = round1(Math.max(0, Math.min(100, Number(body.accuracy || 0))));
  const consistency = round1(Math.max(0, Math.min(100, Number(body.consistency || 0))));
  const durationSec = round1(Math.max(0.5, Math.min(600, Number(body.durationSec || 10))));

  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO challenge_attempts
     (id, challenge_id, user_id, player_name, wpm, raw_wpm, accuracy, consistency, duration_sec, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newId(),
      String(row.id),
      user ? user.id : null,
      playerName,
      wpm,
      rawWpm,
      accuracy,
      consistency,
      durationSec,
      now,
    ]
  );

  const attempts = await db.all<Record<string, unknown>>(
    `SELECT id, player_name, wpm, raw_wpm, accuracy, consistency, duration_sec, created_at
     FROM challenge_attempts
     WHERE challenge_id = ?
     ORDER BY wpm DESC, accuracy DESC, created_at ASC
     LIMIT 50`,
    [String(row.id)]
  );

  const creatorWpm = Number(row.creator_wpm ?? 0);
  const verdict = wpm > creatorWpm ? "won" : wpm < creatorWpm ? "lost" : "tied";
  const creatorUserId = row.creator_user_id ? String(row.creator_user_id) : "";

  if (creatorUserId && (!user || user.id !== creatorUserId)) {
    const langName = LANGUAGE_MAP[String(row.language) as LanguageId]?.name || String(row.language);
    try {
      if (verdict === "won") {
        await createUserNotification({
          userId: creatorUserId,
          category: "inbox",
          tag: "challenge",
          title: `${playerName} beat your ${langName} challenge!`,
          message: `Scored ${Math.round(wpm)} wpm (${accuracy.toFixed(1)}% acc) vs your ${Math.round(creatorWpm)} wpm (+${round1(wpm - creatorWpm)} wpm).`,
          linkText: "rematch",
          linkUrl: `/challenge/${slug}`,
        });
      } else {
        await createUserNotification({
          userId: creatorUserId,
          category: "notification",
          tag: "challenge",
          title:
            verdict === "tied"
              ? `${playerName} tied your ${langName} challenge`
              : `${playerName} tried your ${langName} challenge`,
          message: `Finished at ${Math.round(wpm)} wpm (${accuracy.toFixed(1)}% acc) against your ${Math.round(creatorWpm)} wpm.`,
          linkText: "view challenge",
          linkUrl: `/challenge/${slug}`,
        });
      }
    } catch {
      // ignore notification errors
    }
  }

  return NextResponse.json(
    {
      ok: true,
      verdict,
      deltaWpm: round1(wpm - creatorWpm),
      attempts: attempts.map((a, idx) => ({
        rank: idx + 1,
        id: String(a.id),
        playerName: String(a.player_name),
        wpm: Number(a.wpm),
        rawWpm: Number(a.raw_wpm),
        accuracy: Number(a.accuracy),
        consistency: Number(a.consistency),
        durationSec: Number(a.duration_sec),
        createdAt: String(a.created_at),
      })),
    },
    { status: 201 }
  );
}
