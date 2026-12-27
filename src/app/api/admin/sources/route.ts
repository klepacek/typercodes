import { NextResponse } from "next/server";
import { getDb, rowToGithubSource } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { isValidLanguage } from "@/lib/languages";
import { fetchFromSource } from "@/lib/generator/github";

function trimSlashes(input: string, maxLen = 200): string {
  const s = input.trim().slice(0, maxLen);
  let start = 0;
  let end = s.length;
  while (start < end && s.charCodeAt(start) === 47) start++;
  while (end > start && s.charCodeAt(end - 1) === 47) end--;
  return s.slice(start, end);
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const db = await getDb();
  const [rows, cacheRow] = await Promise.all([
    db.all<Record<string, unknown>>("SELECT * FROM github_sources ORDER BY language ASC, repo ASC"),
    db.first<{ c: number }>("SELECT COUNT(*) as c FROM snippet_cache"),
  ]);

  return NextResponse.json({
    sources: rows.map(rowToGithubSource),
    cacheCount: Number(cacheRow?.c ?? 0),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const db = await getDb();

  if (action === "clear-cache") {
    const res = await db.run("DELETE FROM snippet_cache");
    await logAdminAction(auth.user.id, "sources.clear_cache", "snippet_cache", null, {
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
    const row = await db.first<Record<string, unknown>>(
      "SELECT * FROM github_sources WHERE id = ?",
      [body.id ?? ""]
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
    await db.run("UPDATE github_sources SET last_fetched_at = ? WHERE id = ?", [
      new Date().toISOString(),
      source.id,
    ]);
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
  const pathPrefix = typeof body.pathPrefix === "string" ? trimSlashes(body.pathPrefix) : "";

  if (!language || !/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    return NextResponse.json(
      { error: "Provide a valid language and repo in owner/name format." },
      { status: 400 }
    );
  }

  const id = newId();
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO github_sources (id, language, repo, branch, path_prefix, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    [id, language, repo, branch, pathPrefix, now]
  );

  await logAdminAction(auth.user.id, "source.create", "github_source", id, { language, repo, branch });
  const created = await db.first<Record<string, unknown>>("SELECT * FROM github_sources WHERE id = ?", [id]);
  return NextResponse.json({ source: rowToGithubSource(created!) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Source id required." }, { status: 400 });

  const db = await getDb();
  const existing = await db.first<Record<string, unknown>>("SELECT * FROM github_sources WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Source not found." }, { status: 404 });

  const isActive = typeof body.isActive === "boolean" ? (body.isActive ? 1 : 0) : Number(existing.is_active);
  const branch = typeof body.branch === "string" && body.branch.trim() ? body.branch.trim() : String(existing.branch);
  const pathPrefix = typeof body.pathPrefix === "string" ? trimSlashes(body.pathPrefix) : String(existing.path_prefix);

  await db.run("UPDATE github_sources SET is_active = ?, branch = ?, path_prefix = ? WHERE id = ?", [
    isActive,
    branch,
    pathPrefix,
    id,
  ]);
  await logAdminAction(auth.user.id, "source.update", "github_source", id, { isActive: Boolean(isActive), branch });
  const updated = await db.first<Record<string, unknown>>("SELECT * FROM github_sources WHERE id = ?", [id]);
  return NextResponse.json({ source: rowToGithubSource(updated!) });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Source id required." }, { status: 400 });

  const db = await getDb();
  const res = await db.run("DELETE FROM github_sources WHERE id = ?", [id]);
  if (res.changes === 0) return NextResponse.json({ error: "Source not found." }, { status: 404 });

  await logAdminAction(auth.user.id, "source.delete", "github_source", id, {});
  return NextResponse.json({ ok: true });
}
