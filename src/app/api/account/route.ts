import { NextResponse } from "next/server";
import { getDb, plain, plainAll, rowToPublicUser } from "@/lib/db";
import { hashPassword, sha256, verifyPassword } from "@/lib/auth/crypto";
import { extractTokenFromRequest, requireUser } from "@/lib/auth/session";

export async function GET(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const db = getDb();

  if (url.searchParams.get("info") === "sessions") {
    const now = new Date().toISOString();
    const row = plain<{ c: number }>(
      db
        .prepare("SELECT COUNT(*) as c FROM sessions WHERE user_id = ? AND expires_at > ?")
        .get(auth.user.id, now)
    );
    return NextResponse.json({ activeSessions: Number(row?.c ?? 1) });
  }

  const format = url.searchParams.get("export") || "json";
  const rows = plainAll<Record<string, unknown>>(
    db
      .prepare("SELECT * FROM test_results WHERE user_id = ? ORDER BY created_at DESC")
      .all(auth.user.id)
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
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  let body: {
    bio?: string;
    githubHandle?: string;
    currentPassword?: string;
    newPassword?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = getDb();
  const existing = plain<Record<string, unknown>>(
    db.prepare("SELECT * FROM users WHERE id = ?").get(auth.user.id)
  );
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (body.newPassword !== undefined) {
    if (!body.currentPassword || !verifyPassword(body.currentPassword, String(existing.password_hash ?? ""))) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    if (body.newPassword.length < 8 || body.newPassword.length > 128) {
      return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(body.newPassword),
      auth.user.id
    );
  } else {
    const bio = typeof body.bio === "string" ? body.bio.trim().slice(0, 220) : String(existing.bio ?? "");
    const githubHandle =
      typeof body.githubHandle === "string"
        ? body.githubHandle.trim().replace(/^@/, "").slice(0, 40)
        : String(existing.github_handle ?? "");
    db.prepare("UPDATE users SET bio = ?, github_handle = ? WHERE id = ?").run(
      bio,
      githubHandle,
      auth.user.id
    );
  }

  const updated = plain<Record<string, unknown>>(
    db.prepare("SELECT * FROM users WHERE id = ?").get(auth.user.id)
  );
  return NextResponse.json({ user: rowToPublicUser(updated!) });
}

export async function DELETE(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const scope = url.searchParams.get("scope");
  const db = getDb();

  if (scope === "other-sessions") {
    const token = extractTokenFromRequest(req);
    const currentHash = token ? sha256(token) : "";
    const res = db
      .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
      .run(auth.user.id, currentHash);
    return NextResponse.json({ ok: true, revoked: Number(res.changes ?? 0) });
  }

  if (scope === "history") {
    const res = db.prepare("DELETE FROM test_results WHERE user_id = ?").run(auth.user.id);
    return NextResponse.json({ ok: true, deleted: Number(res.changes ?? 0) });
  }

  return NextResponse.json({ error: "Specify scope=history or scope=other-sessions" }, { status: 400 });
}
