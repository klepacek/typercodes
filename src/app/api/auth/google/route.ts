import { NextResponse } from "next/server";
import { generateToken } from "@/lib/auth/crypto";
import { getEnvVar } from "@/lib/env";

export async function GET(req: Request) {
  const [clientId, clientSecret, appUrl] = await Promise.all([
    getEnvVar("GOOGLE_CLIENT_ID"),
    getEnvVar("GOOGLE_CLIENT_SECRET"),
    getEnvVar("APP_URL"),
  ]);
  const baseUrl = (appUrl || new URL(req.url).origin).replace(/\/$/, "");

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_unconfigured", baseUrl));
  }

  const state = generateToken(16);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl);
  res.cookies.set("tc_google_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: baseUrl.startsWith("https://"),
  });
  return res;
}
