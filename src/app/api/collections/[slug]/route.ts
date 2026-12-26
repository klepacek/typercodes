import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { validateBio } from "@/lib/moderation/contentFilter";
import { getFeaturedCollection } from "@/lib/featuredCollections";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const featured = getFeaturedCollection(slug);
  if (featured) {
    return NextResponse.json({ collection: featured, isOwner: false });
  }

  const [db, user] = await Promise.all([getDb(), getCurrentUser().catch(() => null)]);
  const row = await db.first<Record<string, unknown>>(
    `SELECT c.*, u.username AS owner_username
     FROM snippet_collections c
     JOIN users u ON u.id = c.owner_user_id
     WHERE c.slug = ? LIMIT 1`,
    [slug]
  );
  if (!row) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 });
  }

  const isOwner = Boolean(user && (user.id === String(row.owner_user_id) || user.role === "admin"));
  if (!row.is_public && !isOwner) {
    return NextResponse.json({ error: "Collection is private" }, { status: 403 });
  }

  const itemRows = await db.all<Record<string, unknown>>(
    `SELECT id, title, code, position
     FROM collection_items
     WHERE collection_id = ?
     ORDER BY position ASC, created_at ASC`,
    [String(row.id)]
  );

  return NextResponse.json({
    isOwner,
    collection: {
      id: String(row.id),
      slug: String(row.slug),
      ownerUsername: String(row.owner_username),
      title: String(row.title),
      description: String(row.description ?? ""),
      language: String(row.language),
      isPublic: Boolean(row.is_public),
      playCount: Number(row.play_count ?? 0),
      itemCount: itemRows.length,
      createdAt: String(row.created_at),
      items: itemRows.map((i) => ({
        id: String(i.id),
        title: String(i.title),
        code: String(i.code),
        position: Number(i.position ?? 0),
      })),
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const { slug } = await context.params;
  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    "SELECT id, owner_user_id, title, description, is_public FROM snippet_collections WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (!row) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 });
  }
  if (String(row.owner_user_id) !== auth.user.id && auth.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    title?: string;
    description?: string;
    isPublic?: boolean;
    addItem?: { title?: string; code?: string };
    removeItemId?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const nextTitle =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 80)
      : String(row.title);
  const nextDesc =
    typeof body.description === "string"
      ? body.description.trim().slice(0, 240)
      : String(row.description ?? "");
  const nextPublic = typeof body.isPublic === "boolean" ? body.isPublic : Boolean(row.is_public);

  if (!validateBio(nextTitle).ok || (nextDesc && !validateBio(nextDesc).ok)) {
    return NextResponse.json({ error: "Title or description contains disallowed content." }, { status: 400 });
  }

  const now = new Date().toISOString();
  await db.run(
    "UPDATE snippet_collections SET title = ?, description = ?, is_public = ?, updated_at = ? WHERE id = ?",
    [nextTitle, nextDesc, nextPublic ? 1 : 0, now, String(row.id)]
  );

  if (body.addItem && typeof body.addItem.code === "string" && body.addItem.code.trim()) {
    const cnt = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM collection_items WHERE collection_id = ?",
      [String(row.id)]
    );
    if (Number(cnt?.c ?? 0) >= 20) {
      return NextResponse.json({ error: "Maximum 20 snippets per collection." }, { status: 400 });
    }
    await db.run(
      `INSERT INTO collection_items (id, collection_id, title, code, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        String(row.id),
        (body.addItem.title || "New snippet").trim().slice(0, 60),
        body.addItem.code.replace(/\r\n/g, "\n").trimEnd().slice(0, 3000),
        Number(cnt?.c ?? 0),
        now,
      ]
    );
  }

  if (typeof body.removeItemId === "string" && body.removeItemId) {
    await db.run(
      "DELETE FROM collection_items WHERE id = ? AND collection_id = ?",
      [body.removeItemId, String(row.id)]
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const { slug } = await context.params;
  const db = await getDb();
  const row = await db.first<{ id: string; owner_user_id: string }>(
    "SELECT id, owner_user_id FROM snippet_collections WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (!row) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 });
  }
  if (row.owner_user_id !== auth.user.id && auth.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.run("DELETE FROM snippet_collections WHERE id = ?", [row.id]);
  return NextResponse.json({ ok: true });
}
