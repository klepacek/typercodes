import { NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidLanguage } from "@/lib/languages";
import {
  createRaceRoom,
  RACE_GUEST_COOKIE_NAME,
  sanitizeRaceUsername,
  serializeRoom,
  signRaceGuestId,
} from "@/lib/race";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkPersistentRateLimit(`race_create:${ip}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many rooms created. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let body: { language?: string; lines?: number; username?: string } = {};
  try {
    body = (await req.json()) as { language?: string; lines?: number; username?: string };
  } catch {
    // allow empty body defaults
  }

  const user = await getCurrentUser();
  if ((await getSiteSettings()).maintenanceMode && user?.role !== "admin") {
    return NextResponse.json({ error: "Site is currently under maintenance." }, { status: 503 });
  }
  const language = isValidLanguage(body.language) ? body.language : "typescript";
  const isGuest = !user;
  const hostId = user ? user.id : `guest_${newId().replace(/-/g, "").slice(0, 12)}`;
  const hostUsername = sanitizeRaceUsername(body.username || user?.username || "host", "host");

  const room = await createRaceRoom({
    hostId,
    hostUsername,
    language,
    lines: Number(body.lines || 10),
  });

  const res = NextResponse.json(
    {
      room: serializeRoom(room),
      playerId: hostId,
      username: hostUsername,
    },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );

  if (isGuest) {
    const signed = await signRaceGuestId(hostId);
    res.cookies.set(RACE_GUEST_COOKIE_NAME, signed, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7200,
      secure: process.env.NODE_ENV === "production",
    });
  }

  return res;
}
