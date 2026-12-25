import { NextResponse } from "next/server";
import { getDb, plain, plainAll, rowToGithubSource } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { isValidLanguage } from "@/lib/languages";
import { fetchFromSource } from "@/lib/generator/github";

export async function GET(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const db = getDb();
  const rows = plainAll<Record<string, unknown>>(
    db.prepare("SELECT * FROM github_sources ORDER BY language ASC, repo ASC").all()
  );
  const cacheCount =
    plain<{ c: number }>(db.prepare("SELECT COUNT(*) as c FROM snippet_cache").get())?.c ?? 0;

  return NextResponse.json({
    sources: rows.map(rowToGithubSource),
    cacheCount,
  });
}

export async function POST(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const db = getDb();

  if (action === "clear-cache") {
    const res = db.prepare("DELETE FROM snippet_cache").run();
    logAdminAction(auth.user.id, "sources.clear_cache", "snippet_cache", null, {
      deleted: res.changes,
    });
    return NextResponse.json({ ok: true, deleted: res.changes });
  }

  if (action === "test") {
    let body: { id?: string };
    try {
      body = (await req.json()) as { id?: string };
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const row = plain<Record<string, unknown>>(
      db.prepare("SELECT * FROM github_sources WHERE id = ?").get(body.id ?? "")
    );
    if (!row) return NextResponse.json({ error: "Source not found." }, { status: 404 });
    const source = rowToGithubSource(row);
    const fetched = await fetchFromSource(source, 14);
    if (!fetched) {
      return NextResponse.json(
        { ok: false, error: "Could not fetch a readable snippet from that repo right now." },
        { status: 502 }
      );
    }
    db.prepare("UPDATE github_sources SET last_fetched_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      source.id
    );
    return NextResponse.json({ ok: true, ...fetched });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language = typeof body.language === "string" && isValidLanguage(body.language) ? body.language : null;
  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const branch = typeof body.branch === "string" && body.branch.trim() ? body.branch.trim() : "main";
  const pathPrefix = typeof body.pathPrefix === "string" ? body.pathPrefix.trim().replace(/^\/+|\/+$/g, "") : "";

  if (!language || !/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    return NextResponse.json(
      { error: "Provide a valid language and repo in owner/name format." },
      { status: 400 }
    );
  }

  const id = newId();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO github_sources (id, language, repo, branch, path_prefix, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`
  ).run(id, language, repo, branch, pathPrefix, now);

  logAdminAction(auth.user.id, "source.create", "github_source", id, { language, repo, branch });
  const created = plain<Record<string, unknown>>(db.prepare("SELECT * FROM github_sources WHERE id = ?").get(id));
  return NextResponse.json({ source: rowToGithubSource(created!) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Source id required." }, { status: 400 });

  const db = getDb();
  const existing = plain<Record<string, unknown>>(
    db.prepare("SELECT * FROM github_sources WHERE id = ?").get(id)
  );
  if (!existing) return NextResponse.json({ error: "Source not found." }, { status: 404 });

  const isActive = typeof body.isActive === "boolean" ? (body.isActive ? 1 : 0) : Number(existing.is_active);
  const branch = typeof body.branch === "string" && body.branch.trim() ? body.branch.trim() : String(existing.branch);
  const pathPrefix = typeof body.pathPrefix === "string" ? body.pathPrefix.trim().replace(/^\/+|\/+$/g, "") : String(existing.path_prefix);

  db.prepare("UPDATE github_sources SET is_active = ?, branch = ?, path_prefix = ? WHERE id = ?").run(
    isActive,
    branch,
    pathPrefix,
    id
  );
  logAdminAction(auth.user.id, "source.update", "github_source", id, { isActive: Boolean(isActive), branch });
  const updated = plain<Record<string, unknown>>(db.prepare("SELECT * FROM github_sources WHERE id = ?").get(id));
  return NextResponse.json({ source: rowToGithubSource(updated!) });
}

export async function DELETE(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Source id required." }, { status: 400 });

  const db = getDb();
  const res = db.prepare("DELETE FROM github_sources WHERE id = ?").run(id);
  if (res.changes === 0) return NextResponse.json({ error: "Source not found." }, { status: 404 });

  logAdminAction(auth.user.id, "source.delete", "github_source", id, {});
  return NextResponse.json({ ok: true });
}
