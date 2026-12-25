import { NextResponse } from "next/server";
import { getDb, parsePreferences } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { DEFAULT_PREFERENCES, type UserPreferences } from "@/lib/types";

export async function GET(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;
  return NextResponse.json({ preferences: auth.user.preferences });
}

export async function PUT(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const incoming = (body.preferences ?? body) as Partial<UserPreferences>;
  const merged = parsePreferences(JSON.stringify({ ...DEFAULT_PREFERENCES, ...auth.user.preferences, ...incoming }));

  const db = getDb();
  db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(JSON.stringify(merged), auth.user.id);

  return NextResponse.json({ preferences: merged });
}
