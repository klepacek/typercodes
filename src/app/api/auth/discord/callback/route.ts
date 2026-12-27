import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { timingSafeEqualStr } from "@/lib/auth/crypto";
import { getCurrentUser, invalidateSessionCache } from "@/lib/auth/session";
import { DISCORD_API, getDiscordConfig, syncUserDiscordRoles } from "@/lib/discord";

const STATE_COOKIE = "tc_discord_state";

function redirectWith(origin: string, status: string) {
  const res = NextResponse.redirect(new URL(`/profile?discord=${encodeURIComponent(status)}`, origin));
  res.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";

  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/profile", origin));
  }

  const jar = await cookies();
  const expectedState = jar.get(STATE_COOKIE)?.value || "";
  if (!code || !state || !expectedState || !timingSafeEqualStr(state, expectedState)) {
    return redirectWith(origin, "error");
  }

  const cfg = await getDiscordConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    return redirectWith(origin, "unconfigured");
  }

  try {
    const redirectUri = `${origin}/api/auth/discord/callback`;
    const tokenRes = await fetch(`${DISCORD_API}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });
    if (!tokenRes.ok) {
      console.error("[discord/callback] token exchange failed:", tokenRes.status);
      return redirectWith(origin, "error");
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenData.access_token || "";
    if (!accessToken) {
      return redirectWith(origin, "error");
    }

    const meRes = await fetch(`${DISCORD_API}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!meRes.ok) {
      return redirectWith(origin, "error");
    }
    const discordUser = (await meRes.json()) as {
      id?: string;
      username?: string;
      global_name?: string | null;
    };
    const discordId = String(discordUser.id || "");
    const discordUsername = String(discordUser.username || discordUser.global_name || "").slice(0, 64);
    if (!discordId) {
      return redirectWith(origin, "error");
    }

    const db = await getDb();
    const conflict = await db.first<{ id: string }>(
      "SELECT id FROM users WHERE discord_id = ? AND id != ? LIMIT 1",
      [discordId, user.id]
    );
    if (conflict) {
      return redirectWith(origin, "already_linked");
    }

    const now = new Date().toISOString();
    await db.run(
      `UPDATE users
       SET discord_id = ?, discord_username = ?, discord_linked_at = ?
       WHERE id = ?`,
      [discordId, discordUsername, now, user.id]
    );
    invalidateSessionCache(user.id);

    const syncRes = await syncUserDiscordRoles(user.id, { accessToken });
    if (syncRes.inGuild || syncRes.synced) {
      return redirectWith(origin, "connected");
    }
    if (syncRes.reason === "unconfigured") {
      return redirectWith(origin, "connected");
    }
    return redirectWith(origin, "not_in_guild");
  } catch (err) {
    console.error("[discord/callback] failed:", err);
    return redirectWith(origin, "error");
  }
}
