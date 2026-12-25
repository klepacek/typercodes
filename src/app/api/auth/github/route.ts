import { NextResponse } from "next/server";
import { generateToken } from "@/lib/auth/crypto";
import { getEnvVar } from "@/lib/env";

export async function GET(req: Request) {
  const [clientId, clientSecret, appUrl] = await Promise.all([
    getEnvVar("GITHUB_CLIENT_ID"),
    getEnvVar("GITHUB_CLIENT_SECRET"),
    getEnvVar("APP_URL"),
  ]);
  const baseUrl = appUrl || new URL(req.url).origin;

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
    secure: baseUrl.startsWith("https://"),
  });
  return res;
}
