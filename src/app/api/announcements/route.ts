import { NextResponse } from "next/server";
import { getActiveAnnouncements, getSiteSettings } from "@/lib/db";

export async function GET() {
  const [settings, announcements] = await Promise.all([
    getSiteSettings(),
    getActiveAnnouncements(),
  ]);
  return NextResponse.json({
    bannerEnabled: settings.bannerEnabled,
    announcements,
  });
}
