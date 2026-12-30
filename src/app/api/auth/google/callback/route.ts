import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, getSiteSettings } from "@/lib/db";
import { generateToken, hashPassword, newId, timingSafeEqualStr } from "@/lib/auth/crypto";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { getEnvVar } from "@/lib/env";
import { validateUsername } from "@/lib/moderation/contentFilter";
import { isWithinOgAutoGrantWindow } from "@/lib/gamification";
import { DEFAULT_PREFERENCES } from "@/lib/types";

const STATE_COOKIE = "tc_google_oauth_state";

function clearStateCookie(res: NextResponse, secure: boolean): void {
  res.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure,
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const [clientId, clientSecret, appUrl] = await Promise.all([
    getEnvVar("GOOGLE_CLIENT_ID"),
    getEnvVar("GOOGLE_CLIENT_SECRET"),
    getEnvVar("APP_URL"),
  ]);
  const baseUrl = (appUrl || url.origin).replace(/\/$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_unconfigured", baseUrl));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(STATE_COOKIE)?.value;
  if (!code || !state || !expectedState || !timingSafeEqualStr(state, expectedState)) {
    const res = NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
    clearStateCookie(res, baseUrl.startsWith("https://"));
    return res;
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
    }
    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
    }

    const email = profile.email.trim().toLowerCase();
    const providerUserId = String(profile.sub);
    const db = await getDb();

    const linked = await db.first<{ user_id: string }>(
      "SELECT user_id FROM oauth_accounts WHERE provider = 'google' AND provider_user_id = ? LIMIT 1",
      [providerUserId]
    );

    let userId = linked?.user_id;
    if (userId) {
      const existingLinked = await db.first<{ is_banned: number }>(
        "SELECT is_banned FROM users WHERE id = ? LIMIT 1",
        [userId]
      );
      if (existingLinked?.is_banned) {
        return NextResponse.redirect(new URL("/login?error=account_banned", baseUrl));
      }
    } else {
      const byEmail = await db.first<{ id: string; role: string; is_banned: number }>(
        "SELECT id, role, is_banned FROM users WHERE lower(email) = lower(?) LIMIT 1",
        [email]
      );
      if (byEmail) {
        if (byEmail.is_banned) {
          return NextResponse.redirect(new URL("/login?error=account_banned", baseUrl));
        }
        // Never auto-link an unlinked OAuth account onto an existing admin account by email
        if (byEmail.role === "admin") {
          return NextResponse.redirect(new URL("/login?error=admin_oauth_disabled", baseUrl));
        }
        userId = byEmail.id;
      } else {
        const settings = await getSiteSettings();
        if (!settings.registrationOpen) {
          const res = NextResponse.redirect(new URL("/login?error=registration_closed", baseUrl));
          clearStateCookie(res, baseUrl.startsWith("https://"));
          return res;
        }
        userId = newId();
        const rawBase = (email.split("@")[0] || profile.name || "dev")
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 18);
        let candidate = rawBase.length >= 3 ? rawBase : `dev_${Math.floor(Math.random() * 9000 + 1000)}`;
        if (!validateUsername(candidate).ok) {
          candidate = `dev_${Math.floor(Math.random() * 9000 + 1000)}`;
        }
        const exists = await db.first<{ id: string }>(
          "SELECT id FROM users WHERE username = ? LIMIT 1",
          [candidate]
        );
        if (exists) {
          candidate = `${candidate.slice(0, 14)}_${Math.floor(Math.random() * 900 + 100)}`;
        }
        const avatarUrl =
          typeof profile.picture === "string" && profile.picture.startsWith("https://")
            ? profile.picture.slice(0, 400)
            : "";
        const now = new Date().toISOString();
        const isOg = isWithinOgAutoGrantWindow() ? 1 : 0;
        await db.run(
          `INSERT INTO users (id, username, email, password_hash, role, is_og, bio, github_handle, avatar_url, preferences_json, created_at)
           VALUES (?, ?, ?, ?, 'user', ?, '', '', ?, ?, ?)`,
          [
            userId,
            candidate,
            email,
            await hashPassword(generateToken(24)),
            isOg,
            avatarUrl,
            JSON.stringify(DEFAULT_PREFERENCES),
            now,
          ]
        );
      }

      await db.run(
        `INSERT OR IGNORE INTO oauth_accounts (id, user_id, provider, provider_user_id, created_at)
         VALUES (?, ?, 'google', ?, ?)`,
        [newId(), userId, providerUserId, new Date().toISOString()]
      );
    }

    const { token, expiresAt } = await createSession(userId, true, req.headers.get("user-agent") ?? "");
    const res = NextResponse.redirect(new URL("/", baseUrl));
    attachSessionCookie(res, token, expiresAt);
    clearStateCookie(res, baseUrl.startsWith("https://"));
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
  }
}
