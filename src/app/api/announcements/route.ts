import { NextResponse } from "next/server";
import { getActiveAnnouncements, getSiteSettings } from "@/lib/db";

export async function GET() {
  const settings = getSiteSettings();
  const announcements = getActiveAnnouncements();
  return NextResponse.json({
    bannerEnabled: settings.bannerEnabled,
    announcements,
  });
}
