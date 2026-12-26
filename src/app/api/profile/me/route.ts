import { NextResponse } from "next/server";
import { getDb, parsePrivacy, rowToPublicUser } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/crypto";
import { clearSessionCookie, requireUser } from "@/lib/auth/session";
import { validateAvatarDataUrl, validateBio } from "@/lib/moderation/contentFilter";
import type { ProfilePrivacy } from "@/lib/types";

export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  let body: {
    bio?: string;
    githubHandle?: string;
    avatarUrl?: string;
    privacy?: Partial<ProfilePrivacy>;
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
    nextAvatar = body.avatarUrl;
  }

  let nextPrivacy = auth.user.privacy;
  if (body.privacy && typeof body.privacy === "object") {
    nextPrivacy = parsePrivacy(JSON.stringify({ ...auth.user.privacy, ...body.privacy }));
  }

  const db = await getDb();
  await db.run(
    "UPDATE users SET bio = ?, github_handle = ?, avatar_url = ?, privacy_json = ? WHERE id = ?",
    [bio, rawGh, nextAvatar, JSON.stringify(nextPrivacy), auth.user.id]
  );
  const updated = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [
    auth.user.id,
  ]);
  return NextResponse.json({ user: rowToPublicUser(updated!) });
}

export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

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

  await db.run("DELETE FROM sessions WHERE user_id = ?", [auth.user.id]);
  await db.run("DELETE FROM users WHERE id = ?", [auth.user.id]);

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
