import { NextResponse } from "next/server";
import { createBotChallenge } from "@/lib/auth/antibot";

export async function GET() {
  const challenge = await createBotChallenge();
  return NextResponse.json(challenge, {
    headers: { "Cache-Control": "no-store" },
  });
}
