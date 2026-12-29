import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEnvVar } from "@/lib/env";
import { requireAdmin } from "@/lib/auth/session";
import { sendStreakReminderEmail } from "@/lib/email";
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
  const bearerOk = await hasValidCronBearer(req);
  if (!bearerOk) {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
  }

  const today = utcDayString();
  const yesterday = previousUtcDay(today);
  const siteUrl = (await getEnvVar("SITE_URL")) || "https://typer.codes";
  const unsubSecret = await getUnsubscribeSecret();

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
