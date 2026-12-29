import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getGlobalTroll, getSiteSettings, touchUserActivity } from "@/lib/db";

export async function GET() {
  const [user, settings, globalTroll] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    getGlobalTroll(),
  ]);
  if (user) {
    touchUserActivity(user.id);
  }
  return NextResponse.json({ user, settings, globalTroll });
}
