import { NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/db";
import { checkPersistentRateLimit, checkRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import {
  forfeitRaceParticipant,
  getRaceRoom,
  isValidGuestPlayerId,
  joinRaceRoom,
  leaveRaceRoom,
  RACE_GUEST_COOKIE_NAME,
  rematchRaceRoom,
  sanitizeRaceUsername,
  serializeRoom,
  setRaceReady,
  signRaceGuestId,
  startRaceRoom,
  updateRaceProgress,
  verifyRaceGuestCookie,
} from "@/lib/race";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const room = await getRaceRoom(code);
  if (!room) {
    return NextResponse.json(
      { error: "Race room not found or expired." },
      { status: 404, headers: NO_STORE }
    );
  }
  return NextResponse.json({ room: serializeRoom(room) }, { headers: NO_STORE });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403, headers: NO_STORE });
  }

  const { code } = await context.params;

  let body: {
    action?: "join" | "ready" | "start" | "progress" | "forfeit" | "rematch" | "leave";
    playerId?: string;
    username?: string;
    ready?: boolean;
    progressPct?: number;
    wpm?: number;
    accuracy?: number;
    finished?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
  }

  const ip = getClientIp(req);
  if (body.action === "progress") {
    const rl = checkRateLimit(`race_prog:${ip}`, 240, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many updates." }, { status: 429, headers: NO_STORE });
    }
  } else {
    const rl = await checkPersistentRateLimit(`race_act:${ip}`, 60, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many race actions. Retry in ${rl.retryAfterSec}s.` },
        { status: 429, headers: NO_STORE }
      );
    }
  }

  const user = await getCurrentUser();
  if ((await getSiteSettings()).maintenanceMode && user?.role !== "admin") {
    return NextResponse.json(
      { error: "Site is currently under maintenance." },
      { status: 503, headers: NO_STORE }
    );
  }
  const rawPlayerId = typeof body.playerId === "string" ? body.playerId.trim().slice(0, 64) : "";
  const playerId = user ? user.id : rawPlayerId;

  if (!playerId) {
    return NextResponse.json({ error: "playerId is required" }, { status: 400, headers: NO_STORE });
  }

  let cookieOk = false;
  if (!user) {
    if (!isValidGuestPlayerId(playerId)) {
      return NextResponse.json({ error: "Invalid guest player id." }, { status: 403, headers: NO_STORE });
    }
    cookieOk = await verifyRaceGuestCookie(req.headers.get("cookie"), playerId);
    if (body.action !== "join" && !cookieOk) {
      return NextResponse.json({ error: "Invalid player session." }, { status: 403, headers: NO_STORE });
    }
  }

  if (body.action === "join") {
    const cleanName = user
      ? user.username
      : sanitizeRaceUsername(body.username || "racer", "racer");

    if (!user && !cookieOk) {
      const existingRoom = await getRaceRoom(code);
      if (!existingRoom) {
        return NextResponse.json(
          { error: "Race room not found or expired." },
          { status: 404, headers: NO_STORE }
        );
      }
      if (existingRoom.participants[playerId]) {
        return NextResponse.json({ error: "Invalid player session." }, { status: 403, headers: NO_STORE });
      }
    }

    const joined = await joinRaceRoom(code, playerId, cleanName);
    if (!joined.room) {
      return NextResponse.json(
        { error: joined.error || "Race room not found or expired." },
        { status: joined.status || 404, headers: NO_STORE }
      );
    }
    const res = NextResponse.json({ room: serializeRoom(joined.room) }, { headers: NO_STORE });
    if (!user && !cookieOk) {
      const signed = await signRaceGuestId(playerId);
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

  if (body.action === "ready") {
    const res = await setRaceReady(code, playerId, Boolean(body.ready));
    if (!res.room) {
      return NextResponse.json(
        { error: res.error || "Could not update ready state." },
        { status: res.status || 400, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(res.room) }, { headers: NO_STORE });
  }

  if (body.action === "forfeit") {
    const res = await forfeitRaceParticipant({
      code,
      playerId,
      progressPct: Number(body.progressPct || 0),
      wpm: Number(body.wpm || 0),
      accuracy: Number(body.accuracy || 100),
    });
    if (!res.room) {
      return NextResponse.json(
        { error: res.error || "Could not end race early." },
        { status: res.status || 400, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(res.room) }, { headers: NO_STORE });
  }

  if (body.action === "start") {
    const res = await startRaceRoom(code, playerId);
    if (!res.room) {
      return NextResponse.json(
        { error: res.error || "Could not start race." },
        { status: res.status || 400, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(res.room) }, { headers: NO_STORE });
  }

  if (body.action === "progress") {
    const res = await updateRaceProgress({
      code,
      playerId,
      progressPct: Number(body.progressPct || 0),
      wpm: Number(body.wpm || 0),
      accuracy: Number(body.accuracy || 100),
      finished: Boolean(body.finished),
    });
    if (!res.room) {
      return NextResponse.json(
        { error: res.error || "Could not update progress." },
        { status: res.status || 400, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(res.room) }, { headers: NO_STORE });
  }

  if (body.action === "rematch") {
    const res = await rematchRaceRoom(code, playerId);
    if (!res.room) {
      return NextResponse.json(
        { error: res.error || "Could not start rematch." },
        { status: res.status || 400, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(res.room) }, { headers: NO_STORE });
  }

  if (body.action === "leave") {
    await leaveRaceRoom(code, playerId);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400, headers: NO_STORE });
}
