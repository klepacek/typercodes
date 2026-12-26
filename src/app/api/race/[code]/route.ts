import { NextResponse } from "next/server";
import {
  getRaceRoom,
  joinRaceRoom,
  leaveRaceRoom,
  rematchRaceRoom,
  serializeRoom,
  startRaceRoom,
  updateRaceProgress,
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
  const { code } = await context.params;

  let body: {
    action?: "join" | "start" | "progress" | "rematch" | "leave";
    playerId?: string;
    username?: string;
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

  const playerId = (body.playerId || "").trim().slice(0, 64);
  if (!playerId) {
    return NextResponse.json({ error: "playerId is required" }, { status: 400, headers: NO_STORE });
  }

  if (body.action === "join") {
    const cleanName = (body.username || "racer").trim().slice(0, 20) || "racer";
    const room = await joinRaceRoom(code, playerId, cleanName);
    if (!room) {
      return NextResponse.json(
        { error: "Race room not found or expired." },
        { status: 404, headers: NO_STORE }
      );
    }
    return NextResponse.json({ room: serializeRoom(room) }, { headers: NO_STORE });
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
