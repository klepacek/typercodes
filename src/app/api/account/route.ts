import { NextResponse } from "next/server";
import { getDb, rowToPublicUser } from "@/lib/db";
import { hashPassword, sha256, verifyPassword } from "@/lib/auth/crypto";
import { extractTokenFromRequest, requireUser } from "@/lib/auth/session";
import { validateAvatarDataUrl, validateBio } from "@/lib/moderation/contentFilter";

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const db = await getDb();

  if (url.searchParams.get("info") === "sessions") {
    const now = new Date().toISOString();
    const row = await db.first<{ c: number }>(
      "SELECT COUNT(*) as c FROM sessions WHERE user_id = ? AND expires_at > ?",
      [auth.user.id, now]
    );
    return NextResponse.json({ activeSessions: Number(row?.c ?? 1) });
  }

  const format = url.searchParams.get("export") || "json";
  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC",
    [auth.user.id]
  );

  if (format === "csv") {
    const header = "id,language,mode,sub_mode,source,wpm,raw_wpm,cpm,accuracy,consistency,duration_sec,is_flagged,created_at";
    const lines = rows.map((r) =>
      [
        r.id, r.language, r.mode, r.sub_mode, r.source,
        r.wpm, r.raw_wpm, r.cpm, r.accuracy, r.consistency,
        r.duration_sec, r.is_flagged, r.created_at,
      ].join(",")
    );
    return new Response([header, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="typercodes-${auth.user.username}.csv"`,
      },
    });
  }

  return new Response(JSON.stringify({ username: auth.user.username, results: rows }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="typercodes-${auth.user.username}.json"`,
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  let body: {
    bio?: string;
    githubHandle?: string;
    avatarUrl?: string;
    currentPassword?: string;
    newPassword?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [auth.user.id]);
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (body.newPassword !== undefined) {
    if (!body.currentPassword || !(await verifyPassword(body.currentPassword, String(existing.password_hash ?? "")))) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    if (body.newPassword.length < 8 || body.newPassword.length > 128) {
      return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
    }
    await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [
      await hashPassword(body.newPassword),
      auth.user.id,
    ]);
  } else {
    const bio = typeof body.bio === "string" ? body.bio.trim().slice(0, 220) : String(existing.bio ?? "");
    const bioCheck = validateBio(bio);
    if (!bioCheck.ok) {
      return NextResponse.json({ error: bioCheck.error }, { status: 400 });
    }
    const githubHandle =
      typeof body.githubHandle === "string"
        ? body.githubHandle.trim().replace(/^@/, "").slice(0, 40)
        : String(existing.github_handle ?? "");
    let avatarUrl = String(existing.avatar_url ?? "");
    if (typeof body.avatarUrl === "string") {
      if (!validateAvatarDataUrl(body.avatarUrl)) {
        return NextResponse.json({ error: "Invalid avatar image." }, { status: 400 });
      }
      avatarUrl = body.avatarUrl;
    }
    await db.run("UPDATE users SET bio = ?, github_handle = ?, avatar_url = ? WHERE id = ?", [
      bio,
      githubHandle,
      avatarUrl,
      auth.user.id,
    ]);
  }

  const updated = await db.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", [auth.user.id]);
  return NextResponse.json({ user: rowToPublicUser(updated!) });
}

export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const scope = url.searchParams.get("scope");
  const db = await getDb();

  if (scope === "other-sessions") {
    const token = extractTokenFromRequest(req);
    const currentHash = token ? await sha256(token) : "";
    const res = await db.run(
      "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
      [auth.user.id, currentHash]
    );
    return NextResponse.json({ ok: true, revoked: res.changes });
  }

  if (scope === "history") {
    const res = await db.run("DELETE FROM test_results WHERE user_id = ?", [auth.user.id]);
    return NextResponse.json({ ok: true, deleted: res.changes });
  }

  return NextResponse.json({ error: "Specify scope=history or scope=other-sessions" }, { status: 400 });
}
