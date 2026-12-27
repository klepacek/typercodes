import { NextResponse } from "next/server";
import { getEnvVar } from "@/lib/env";
import { requireAdmin } from "@/lib/auth/session";
import { syncAllLinkedDiscordRoles } from "@/lib/discord";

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

  const result = await syncAllLinkedDiscordRoles();
  if (!result.ok) {
    return NextResponse.json(result, { status: result.reason === "unconfigured" ? 503 : 502 });
  }
  return NextResponse.json(result);
}
