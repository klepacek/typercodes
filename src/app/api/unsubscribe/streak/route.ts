import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { invalidateSessionCache } from "@/lib/auth/session";
import { getUnsubscribeSecret, verifyStreakUnsubscribeToken } from "@/lib/unsubscribe";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = (url.searchParams.get("token") || "").trim();
  const secret = await getUnsubscribeSecret();

  const check = await verifyStreakUnsubscribeToken(token, secret);
  if (!check.valid) {
    return NextResponse.json({ ok: false, error: check.reason }, { status: 400 });
  }

  const db = await getDb();
  const row = await db.first<{ id: string; username: string; streak_reminders: number }>(
    "SELECT id, username, streak_reminders FROM users WHERE id = ? LIMIT 1",
    [check.userId]
  );
  if (!row) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    username: String(row.username),
    alreadyDisabled: !Boolean(row.streak_reminders),
  });
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  let token = (url.searchParams.get("token") || "").trim();

  if (!token) {
    const contentType = req.headers.get("content-type") || "";
    try {
      if (contentType.includes("application/json")) {
        const body = (await req.json()) as { token?: unknown };
        if (typeof body.token === "string") token = body.token.trim();
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const formText = await req.text();
        const params = new URLSearchParams(formText);
        token = (params.get("token") || "").trim();
      }
    } catch {
      // Ignore malformed body if token is still empty; verification handles it
    }
  }

  const secret = await getUnsubscribeSecret();
  const check = await verifyStreakUnsubscribeToken(token, secret);
  if (!check.valid) {
    return NextResponse.json({ ok: false, error: check.reason }, { status: 400 });
  }

  const db = await getDb();
  const row = await db.first<{ id: string; username: string }>(
    "SELECT id, username FROM users WHERE id = ? LIMIT 1",
    [check.userId]
  );
  if (!row) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }

  await db.run("UPDATE users SET streak_reminders = 0 WHERE id = ?", [check.userId]);
  invalidateSessionCache(check.userId);

  return NextResponse.json({
    ok: true,
    username: String(row.username),
    unsubscribed: true,
  });
}
