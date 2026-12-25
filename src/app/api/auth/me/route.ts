import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/db";

export async function GET() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSiteSettings()]);
  return NextResponse.json({ user, settings });
}
