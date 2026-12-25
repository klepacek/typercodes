import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/crypto";
import { attachSessionCookie, createSession, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rateLimit";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Wait ${rl.retryAfterSec}s before retrying.` },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const identifier = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const rememberMe = body.rememberMe !== false;

  if (!identifier || !password) {
    return NextResponse.json({ error: "Email/username and password are required." }, { status: 400 });
  }

  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1",
    [identifier, identifier]
  );
  if (!row || !(await verifyPassword(password, String(row.password_hash ?? "")))) {
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }
  if (row.is_banned) {
    const reason = typeof row.ban_reason === "string" ? row.ban_reason.trim() : "";
    return NextResponse.json(
      {
        error: reason
          ? `This account has been suspended: ${reason}`
          : "This account has been suspended.",
      },
      { status: 403 }
    );
  }

  const user = rowToPublicUser(row);
  const { token, expiresAt } = await createSession(user.id, rememberMe, req.headers.get("user-agent") ?? "");
  const res = NextResponse.json({ user });
  attachSessionCookie(res, token, expiresAt);
  return res;
}
