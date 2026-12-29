import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getGlobalTroll, getPublishedPartnerThemes, getSiteSettings, touchUserActivity } from "@/lib/db";

export async function GET() {
  const [user, settings, globalTroll, partnerThemes] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    getGlobalTroll(),
    getPublishedPartnerThemes(),
  ]);
  if (user) {
    touchUserActivity(user.id);
  }
  return NextResponse.json({ user, settings, globalTroll, partnerThemes });
}
