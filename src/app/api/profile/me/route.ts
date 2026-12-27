import { NextResponse } from "next/server";
import {
  getDb,
  invalidateChampionCache,
  parsePrivacy,
  parseProfileStyle,
  rowToPublicUser,
} from "@/lib/db";
import { verifyPassword } from "@/lib/auth/crypto";
import { checkPersistentRateLimit } from "@/lib/auth/rateLimit";
import { clearSessionCookie, invalidateSessionCache, requireUser } from "@/lib/auth/session";
import {
  validateAvatarDataUrl,
  validateBannerDataUrl,
  validateBio,
} from "@/lib/moderation/contentFilter";
import { ALL_ACHIEVEMENT_DEFS } from "@/lib/gamification";
import { isValidLanguage } from "@/lib/languages";
import type { ProfileCustomization, ProfilePrivacy } from "@/lib/types";

const VALID_ACHIEVEMENT_IDS = new Set(ALL_ACHIEVEMENT_DEFS.map((a) => a.id));

export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  let body: {
    bio?: string;
    githubHandle?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    privacy?: Partial<ProfilePrivacy>;
    profileStyle?: Partial<ProfileCustomization>;
    streakReminders?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const bio = typeof body.bio === "string" ? body.bio.trim().slice(0, 220) : auth.user.bio;
  const bioCheck = validateBio(bio);
  if (!bioCheck.ok) {
    return NextResponse.json({ error: bioCheck.error }, { status: 400 });
  }

  const rawGh =
    typeof body.githubHandle === "string"
      ? body.githubHandle.trim().replace(/^@/, "")
      : auth.user.githubHandle;
  if (rawGh && !/^[a-zA-Z0-9-]{1,39}$/.test(rawGh)) {
    return NextResponse.json({ error: "Invalid GitHub username format." }, { status: 400 });
  }

  let nextAvatar = auth.user.avatarUrl;
  if (typeof body.avatarUrl === "string") {
    if (!validateAvatarDataUrl(body.avatarUrl)) {
      return NextResponse.json(
        { error: "Invalid avatar image. Upload a smaller PNG, JPEG, or WebP." },
        { status: 400 }
      );
    }
    if (body.avatarUrl.length > 0 && body.avatarUrl !== auth.user.avatarUrl) {
      const rl = await checkPersistentRateLimit(`avatar_upload:${auth.user.id}`, 15, 60 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "Too many avatar uploads. Please wait a bit and try again." },
          { status: 429 }
        );
      }
    }
    nextAvatar = body.avatarUrl;
  }

  let nextPrivacy = auth.user.privacy;
  let privacyChanged = false;
  if (body.privacy && typeof body.privacy === "object") {
    nextPrivacy = parsePrivacy(JSON.stringify({ ...auth.user.privacy, ...body.privacy }));
    privacyChanged =
      nextPrivacy.showOnLeaderboard !== auth.user.privacy.showOnLeaderboard ||
      nextPrivacy.isPrivate !== auth.user.privacy.isPrivate;
  }

  let nextStyle = auth.user.profileStyle;
  if (body.profileStyle && typeof body.profileStyle === "object") {
    const incoming = body.profileStyle;

    if (typeof incoming.keyboard === "string" && incoming.keyboard.trim()) {
      const kbCheck = validateBio(incoming.keyboard.trim().slice(0, 60));
      if (!kbCheck.ok) {
        return NextResponse.json({ error: "Keyboard field contains disallowed content." }, { status: 400 });
      }
    }

    if (typeof incoming.pinnedQuote === "string" && incoming.pinnedQuote.trim()) {
      const qCheck = validateBio(incoming.pinnedQuote.trim().slice(0, 80));
      if (!qCheck.ok) {
        return NextResponse.json({ error: "Status quote contains disallowed content." }, { status: 400 });
      }
    }

    if (typeof incoming.website === "string" && incoming.website.trim()) {
      const w = incoming.website.trim();
      let validUrl = false;
      try {
        const parsed = new URL(w);
        validUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        validUrl = false;
      }
      if (!validUrl) {
        return NextResponse.json(
          { error: "Website URL must start with https:// or http://." },
          { status: 400 }
        );
      }
    }

    if (typeof incoming.twitterHandle === "string" && incoming.twitterHandle.trim()) {
      const cleanTw = incoming.twitterHandle.trim().replace(/^@/, "");
      if (!/^[a-zA-Z0-9_]{1,32}$/.test(cleanTw)) {
        return NextResponse.json({ error: "Invalid X / Twitter handle format." }, { status: 400 });
      }
    }

    if (typeof incoming.accentColor === "string" && incoming.accentColor.trim()) {
      if (!/^#[0-9a-fA-F]{6}$/.test(incoming.accentColor.trim())) {
        return NextResponse.json({ error: "Accent color must be a 6-digit hex code." }, { status: 400 });
      }
    }

    if (typeof incoming.favoriteLang === "string" && incoming.favoriteLang.trim()) {
      if (!isValidLanguage(incoming.favoriteLang.trim())) {
        return NextResponse.json({ error: "Invalid favorite language." }, { status: 400 });
      }
    }

    if (typeof incoming.featuredBadgeId === "string" && incoming.featuredBadgeId.trim()) {
      if (!VALID_ACHIEVEMENT_IDS.has(incoming.featuredBadgeId.trim())) {
        return NextResponse.json({ error: "Invalid featured achievement." }, { status: 400 });
      }
    }

    nextStyle = parseProfileStyle(JSON.stringify({ ...auth.user.profileStyle, ...incoming }));
  }

  if (typeof body.bannerUrl === "string") {
    if (!validateBannerDataUrl(body.bannerUrl)) {
      return NextResponse.json(
        { error: "Invalid banner image. Upload a smaller PNG, JPEG, or WebP." },
        { status: 400 }
      );
    }
    if (body.bannerUrl.length > 0) {
      const rl = await checkPersistentRateLimit(`banner_upload:${auth.user.id}`, 10, 60 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "Too many banner uploads. Please wait a bit and try again." },
          { status: 429 }
        );
      }
    }
  }

  const nextReminders =
    typeof body.streakReminders === "boolean"
      ? body.streakReminders
      : Boolean(auth.user.streakReminders);

  const db = await getDb();
  await db.run(
    "UPDATE users SET bio = ?, github_handle = ?, avatar_url = ?, privacy_json = ?, profile_style_json = ?, streak_reminders = ? WHERE id = ?",
    [
      bio,
      rawGh,
      nextAvatar,
      JSON.stringify(nextPrivacy),
      JSON.stringify(nextStyle),
      nextReminders ? 1 : 0,
      auth.user.id,
    ]
  );

  let savedBannerUrl: string | undefined;
  if (typeof body.bannerUrl === "string") {
    if (body.bannerUrl === "") {
      await db.run("DELETE FROM user_banners WHERE user_id = ?", [auth.user.id]);
      savedBannerUrl = "";
    } else {
      await db.run(
        "INSERT OR REPLACE INTO user_banners (user_id, data_url, updated_at) VALUES (?, ?, ?)",
        [auth.user.id, body.bannerUrl, new Date().toISOString()]
      );
      savedBannerUrl = body.bannerUrl;
    }
  }

  if (privacyChanged) {
    invalidateChampionCache();
  }
  invalidateSessionCache(auth.user.id);

  const updated = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [
    auth.user.id,
  ]);
  return NextResponse.json({
    user: rowToPublicUser(updated!),
    ...(savedBannerUrl !== undefined ? { bannerUrl: savedBannerUrl } : {}),
  });
}

export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const rl = await checkPersistentRateLimit(`acct_delete:${auth.user.id}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many deletion attempts. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let body: { password?: string };
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return NextResponse.json(
      { error: "Confirm your current password to delete your account." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const row = await db.first<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = ?",
    [auth.user.id]
  );
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  await db.run("DELETE FROM user_banners WHERE user_id = ?", [auth.user.id]).catch(() => undefined);
  await db.run("DELETE FROM user_notifications WHERE user_id = ?", [auth.user.id]).catch(() => undefined);
  await db.run("DELETE FROM sessions WHERE user_id = ?", [auth.user.id]);
  await db.run("DELETE FROM users WHERE id = ?", [auth.user.id]);
  invalidateSessionCache(auth.user.id);
  invalidateChampionCache();

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
