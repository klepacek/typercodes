import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEnvVar } from "@/lib/env";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { sendStreakReminderEmail } from "@/lib/email";
import { isValidEmail } from "@/lib/moderation/contentFilter";
import { previousUtcDay, utcDayString } from "@/lib/streaks";
import {
  buildStreakOneClickUnsubscribeUrl,
  buildStreakUnsubscribeUrl,
  createStreakUnsubscribeToken,
  getUnsubscribeSecret,
} from "@/lib/unsubscribe";

async function hasValidCronBearer(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  const cronSecret = (await getEnvVar("CRON_SECRET")) || (await getEnvVar("SESSION_SECRET"));
  if (!cronSecret || cronSecret.length < 16) return false;
  if (token.length !== cronSecret.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) {
    diff |= token.charCodeAt(i) ^ cronSecret.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  let body: { test?: boolean; to?: string; streak?: number } = {};
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === "object") {
        body = parsed as typeof body;
      }
    } catch {
      // Ignore empty/malformed JSON body for non-test cron calls
    }
  }

  const isTest = url.searchParams.get("test") === "1" || body.test === true;
  const siteUrl = (await getEnvVar("SITE_URL")) || "https://typer.codes";
  const unsubSecret = await getUnsubscribeSecret();

  if (isTest) {
    // Test preview sends strictly require an authenticated admin session
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const rawTo = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
    const to = rawTo || auth.user.email;
    if (!isValidEmail(to)) {
      return NextResponse.json({ ok: false, error: "Enter a valid recipient email." }, { status: 400 });
    }

    const rawStreak =
      typeof body.streak === "number" && Number.isFinite(body.streak)
        ? Math.floor(body.streak)
        : Math.max(1, auth.user.streakCurrent ?? 7);
    const streak = Math.max(1, Math.min(9999, rawStreak));

    let unsubscribeUrl: string | undefined;
    let oneClickUnsubscribeUrl: string | undefined;
    if (unsubSecret) {
      const token = await createStreakUnsubscribeToken(auth.user.id, unsubSecret);
      unsubscribeUrl = buildStreakUnsubscribeUrl(siteUrl, token);
      oneClickUnsubscribeUrl = buildStreakOneClickUnsubscribeUrl(siteUrl, token);
    }

    const delivery = await sendStreakReminderEmail({
      to,
      username: auth.user.username,
      streak,
      siteUrl,
      unsubscribeUrl,
      oneClickUnsubscribeUrl,
    });

    await logAdminAction(auth.user.id, "streak_reminder.test_email", "user", auth.user.id, {
      to,
      provider: delivery.provider,
      delivered: delivery.delivered,
    });

    if (delivery.delivered || delivery.provider === "console") {
      return NextResponse.json({
        ok: true,
        test: true,
        to,
        provider: delivery.provider,
        delivered: delivery.delivered,
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Email delivery failed or RESEND_API_KEY is not configured.",
        provider: delivery.provider,
      },
      { status: 502 }
    );
  }

  const bearerOk = await hasValidCronBearer(req);
  if (!bearerOk) {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
  }

  const today = utcDayString();
  const yesterday = previousUtcDay(today);

  const db = await getDb();
  const candidates = await db.all<{
    id: string;
    username: string;
    email: string;
    streak_current: number;
  }>(
    `SELECT id, username, email, streak_current
     FROM users
     WHERE is_banned = 0
       AND streak_reminders = 1
       AND streak_current >= 1
       AND streak_last_day = ?
       AND streak_reminded_day != ?
     LIMIT 50`,
    [yesterday, today]
  );

  let sent = 0;
  for (const user of candidates) {
    let unsubscribeUrl: string | undefined;
    let oneClickUnsubscribeUrl: string | undefined;
    if (unsubSecret) {
      const token = await createStreakUnsubscribeToken(user.id, unsubSecret);
      unsubscribeUrl = buildStreakUnsubscribeUrl(siteUrl, token);
      oneClickUnsubscribeUrl = buildStreakOneClickUnsubscribeUrl(siteUrl, token);
    }
    const delivery = await sendStreakReminderEmail({
      to: user.email,
      username: user.username,
      streak: Number(user.streak_current),
      siteUrl,
      unsubscribeUrl,
      oneClickUnsubscribeUrl,
    });
    if (delivery.delivered || delivery.provider === "console") {
      await db.run("UPDATE users SET streak_reminded_day = ? WHERE id = ?", [today, user.id]);
      if (delivery.delivered) sent += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    checked: candidates.length,
    sent,
    day: today,
  });
}
