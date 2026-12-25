import { NextResponse } from "next/server";
import { getRaceRoom, notifyRoom, serializeRoom } from "@/lib/race";
import { generateProceduralSnippet } from "@/lib/generator";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const room = getRaceRoom(code);
  if (!room) {
    return NextResponse.json({ error: "Race room not found or expired." }, { status: 404 });
  }
  return NextResponse.json({ room: serializeRoom(room) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const room = getRaceRoom(code);
  if (!room) {
    return NextResponse.json({ error: "Race room not found or expired." }, { status: 404 });
  }

  let body: {
    action?: "join" | "start" | "progress" | "rematch";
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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const playerId = (body.playerId || "").trim().slice(0, 64);
  if (!playerId) {
    return NextResponse.json({ error: "playerId is required" }, { status: 400 });
  }

  const now = Date.now();

  if (body.action === "join") {
    const cleanName = (body.username || "racer").trim().slice(0, 20) || "racer";
    if (!room.participants[playerId]) {
      room.participants[playerId] = {
        id: playerId,
        username: cleanName,
        progressPct: 0,
        wpm: 0,
        accuracy: 100,
        finishedAt: null,
        place: null,
        lastSeenAt: now,
      };
    } else {
      room.participants[playerId]!.username = cleanName;
      room.participants[playerId]!.lastSeenAt = now;
    }
    notifyRoom(room.code);
    return NextResponse.json({ room: serializeRoom(room) });
  }

  if (body.action === "start") {
    if (playerId !== room.hostId) {
      return NextResponse.json({ error: "Only the room host can start the race." }, { status: 403 });
    }
    room.status = "countdown";
    room.countdownEndsAt = now + 3000;
    room.startedAt = null;
    for (const p of Object.values(room.participants)) {
      p.progressPct = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.finishedAt = null;
      p.place = null;
    }
    notifyRoom(room.code);
    return NextResponse.json({ room: serializeRoom(room) });
  }

  if (body.action === "progress") {
    const p = room.participants[playerId];
    if (!p) {
      return NextResponse.json({ error: "Player is not in this room." }, { status: 404 });
    }
    if (room.status === "countdown" && room.countdownEndsAt && now >= room.countdownEndsAt) {
      room.status = "racing";
      room.startedAt = room.countdownEndsAt;
    }
    p.progressPct = Math.max(0, Math.min(100, Number(body.progressPct || 0)));
    p.wpm = Math.max(0, Math.min(300, Math.round(Number(body.wpm || 0))));
    p.accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy || 100))));
    p.lastSeenAt = now;

    if (body.finished && !p.finishedAt) {
      p.finishedAt = now;
      p.progressPct = 100;
      const finishedCount = Object.values(room.participants).filter((x) => x.finishedAt !== null).length;
      p.place = finishedCount;
      const allDone = Object.values(room.participants).every((x) => x.finishedAt !== null);
      if (allDone) room.status = "finished";
    }

    notifyRoom(room.code);
    return NextResponse.json({ room: serializeRoom(room) });
  }

  if (body.action === "rematch") {
    if (playerId !== room.hostId) {
      return NextResponse.json({ error: "Only the room host can start a rematch." }, { status: 403 });
    }
    const seed = Math.floor(Math.random() * 0xffffffff);
    const next = generateProceduralSnippet({
      language: room.language,
      targetLines: room.lines,
      includeComments: false,
      includeTypes: true,
      seed,
    });
    room.seed = seed;
    room.snippet = next.code;
    room.status = "waiting";
    room.countdownEndsAt = null;
    room.startedAt = null;
    for (const p of Object.values(room.participants)) {
      p.progressPct = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.finishedAt = null;
      p.place = null;
    }
    notifyRoom(room.code);
    return NextResponse.json({ room: serializeRoom(room) });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
