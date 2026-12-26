import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getGlobalTroll, getSiteSettings } from "@/lib/db";

export async function GET() {
  const [user, settings, globalTroll] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    getGlobalTroll(),
  ]);
  return NextResponse.json({ user, settings, globalTroll });
}
