import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { generateToken } from "@/lib/auth/crypto";
import { getDiscordConfig } from "@/lib/discord";

const STATE_COOKIE = "tc_discord_state";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;

  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/profile", origin));
  }

  const cfg = await getDiscordConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    return NextResponse.redirect(new URL("/profile?discord=unconfigured", origin));
  }

  const state = generateToken(24);
  const redirectUri = `${origin}/api/auth/discord/callback`;
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify guilds.join",
    state,
    prompt: "consent",
  });

  const res = NextResponse.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
