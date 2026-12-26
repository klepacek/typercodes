import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { newId } from "@/lib/auth/crypto";
import { isValidLanguage } from "@/lib/languages";
import { createRaceRoom, serializeRoom } from "@/lib/race";

export async function POST(req: Request) {
  let body: { language?: string; lines?: number; username?: string } = {};
  try {
    body = (await req.json()) as { language?: string; lines?: number; username?: string };
  } catch {
    // allow empty body defaults
  }

  const user = await getCurrentUser();
  const language = isValidLanguage(body.language) ? body.language : "typescript";
  const hostId = user?.id || `guest_${newId().slice(0, 8)}`;
  const rawName = (body.username || user?.username || "host").trim().slice(0, 20);
  const hostUsername = rawName || "host";

  const room = await createRaceRoom({
    hostId,
    hostUsername,
    language,
    lines: Number(body.lines || 10),
  });

  return NextResponse.json(
    {
      room: serializeRoom(room),
      playerId: hostId,
      username: hostUsername,
    },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
