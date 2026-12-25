import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  const settings = getSiteSettings();
  return NextResponse.json({ user, settings });
}
