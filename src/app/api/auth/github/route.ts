import { NextResponse } from "next/server";
import { generateToken } from "@/lib/auth/crypto";

export async function GET(req: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  const baseUrl = process.env.APP_URL?.trim() || new URL(req.url).origin;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=github_unconfigured", baseUrl));
  }

  const state = generateToken(16);
  const redirectUri = `${baseUrl.replace(/\/$/, "")}/api/auth/github/callback`;
  const ghUrl = new URL("https://github.com/login/oauth/authorize");
  ghUrl.searchParams.set("client_id", clientId);
  ghUrl.searchParams.set("redirect_uri", redirectUri);
  ghUrl.searchParams.set("scope", "read:user user:email");
  ghUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(ghUrl);
  res.cookies.set("tc_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
