import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, getSiteSettings } from "@/lib/db";
import { generateToken, hashPassword, newId, timingSafeEqualStr } from "@/lib/auth/crypto";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { getEnvVar } from "@/lib/env";
import { validateUsername } from "@/lib/moderation/contentFilter";
import { isWithinOgAutoGrantWindow } from "@/lib/gamification";
import { DEFAULT_PREFERENCES } from "@/lib/types";

function clearStateCookie(res: NextResponse, secure: boolean): void {
  res.cookies.set("tc_oauth_state", "", {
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
    getEnvVar("GITHUB_CLIENT_ID"),
    getEnvVar("GITHUB_CLIENT_SECRET"),
    getEnvVar("APP_URL"),
  ]);
  const baseUrl = appUrl || url.origin;
  const redirectUri = `${baseUrl.replace(/\/$/, "")}/api/auth/github/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=github_unconfigured", baseUrl));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("tc_oauth_state")?.value;
  if (!code || !state || !expectedState || !timingSafeEqualStr(state, expectedState)) {
    const res = NextResponse.redirect(new URL("/login?error=oauth_state", baseUrl));
    clearStateCookie(res, baseUrl.startsWith("https://"));
    return res;
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", baseUrl));
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      "User-Agent": "typer.codes/1.0",
      Accept: "application/vnd.github+json",
    };

    const profileRes = await fetch("https://api.github.com/user", { headers: ghHeaders });
    const profile = (await profileRes.json()) as { id?: number; login?: string; bio?: string; email?: string | null };
    if (!profile.id || !profile.login) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", baseUrl));
    }

    let verifiedEmail = "";
    const emailsRes = await fetch("https://api.github.com/user/emails", { headers: ghHeaders });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{ email: string; primary?: boolean; verified?: boolean }>;
      if (Array.isArray(emails)) {
        const picked = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
        verifiedEmail = picked?.email?.toLowerCase() || "";
      }
    }
    const email = verifiedEmail || `${profile.id}@users.noreply.github.com`;

    const db = await getDb();
    const providerUserId = String(profile.id);
    const linked = await db.first<{ user_id: string }>(
      "SELECT user_id FROM oauth_accounts WHERE provider = 'github' AND provider_user_id = ? LIMIT 1",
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
      const byEmail = verifiedEmail
        ? await db.first<{ id: string; role: string; is_banned: number }>(
            "SELECT id, role, is_banned FROM users WHERE email = ? LIMIT 1",
            [verifiedEmail]
          )
        : null;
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
        let candidate = profile.login.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 18) || "dev";
        if (!validateUsername(candidate).ok) {
          candidate = `dev_${Math.floor(Math.random() * 9000 + 1000)}`;
        }
        const exists = await db.first<{ id: string }>("SELECT id FROM users WHERE username = ? LIMIT 1", [candidate]);
        if (exists) candidate = `${candidate.slice(0, 14)}_${Math.floor(Math.random() * 900 + 100)}`;
        const now = new Date().toISOString();
        const isOg = isWithinOgAutoGrantWindow() ? 1 : 0;
        await db.run(
          `INSERT INTO users (id, username, email, password_hash, role, is_og, bio, github_handle, preferences_json, created_at)
           VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?)`,
          [
            userId,
            candidate,
            email,
            await hashPassword(generateToken(24)),
            isOg,
            (profile.bio || "").slice(0, 200),
            profile.login,
            JSON.stringify(DEFAULT_PREFERENCES),
            now,
          ]
        );
      }
      await db.run(
        `INSERT OR IGNORE INTO oauth_accounts (id, user_id, provider, provider_user_id, created_at)
         VALUES (?, ?, 'github', ?, ?)`,
        [newId(), userId, providerUserId, new Date().toISOString()]
      );
    }

    const { token, expiresAt } = await createSession(userId, true, req.headers.get("user-agent") ?? "");
    const res = NextResponse.redirect(new URL("/", baseUrl));
    attachSessionCookie(res, token, expiresAt);
    clearStateCookie(res, baseUrl.startsWith("https://"));
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login?error=oauth_failed", baseUrl));
  }
}
