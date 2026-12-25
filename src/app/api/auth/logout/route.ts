import { NextResponse } from "next/server";
import { clearSessionCookie, destroySession, extractTokenFromRequest, verifyCsrfOrigin } from "@/lib/auth/session";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const token = extractTokenFromRequest(req);
  await destroySession(token);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
