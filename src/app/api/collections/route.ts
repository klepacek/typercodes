import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { isValidLanguage } from "@/lib/languages";
import { validateBio } from "@/lib/moderation/contentFilter";
import { FEATURED_COLLECTIONS, type CollectionDTO } from "@/lib/featuredCollections";
import type { LanguageId } from "@/lib/types";

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const randBytes = new Uint8Array(3);
  crypto.getRandomValues(randBytes);
  const suffix = Array.from(randBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${base || "pack"}-${suffix}`;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") || "all";
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const mine = url.searchParams.get("mine") === "1";

  const [db, user] = await Promise.all([getDb(), getCurrentUser().catch(() => null)]);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (mine) {
    if (!user) return NextResponse.json({ collections: [] });
    where.push("c.owner_user_id = ?");
    params.push(user.id);
  } else {
    where.push("c.is_public = 1");
  }

  if (lang !== "all" && isValidLanguage(lang)) {
    where.push("c.language = ?");
    params.push(lang);
  }

  const rows = await db.all<Record<string, unknown>>(
    `SELECT c.id, c.slug, c.title, c.description, c.language, c.is_public, c.play_count,
            c.created_at, u.username AS owner_username,
            (SELECT COUNT(*) FROM collection_items i WHERE i.collection_id = c.id) AS item_count
     FROM snippet_collections c
     JOIN users u ON u.id = c.owner_user_id
     WHERE ${where.join(" AND ")}
     ORDER BY c.play_count DESC, c.created_at DESC
     LIMIT 60`,
    params
  );

  const dbCollections: CollectionDTO[] = rows
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      ownerUsername: String(r.owner_username),
      title: String(r.title),
      description: String(r.description ?? ""),
      language: String(r.language) as LanguageId,
      isPublic: Boolean(r.is_public),
      playCount: Number(r.play_count ?? 0),
      itemCount: Number(r.item_count ?? 0),
      createdAt: String(r.created_at),
    }))
    .filter((c) => !q || c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));

  const featured = mine
    ? []
    : FEATURED_COLLECTIONS.filter(
        (c) =>
          (lang === "all" || c.language === lang) &&
          (!q || c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
      ).map(({ items: _items, ...meta }) => meta);

  return NextResponse.json({
    collections: [...featured, ...dbCollections],
  });
}

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  let body: {
    title?: string;
    description?: string;
    language?: string;
    isPublic?: boolean;
    items?: Array<{ title?: string; code?: string }>;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : "";
  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 240) : "";
  const language =
    typeof body.language === "string" && isValidLanguage(body.language) ? body.language : null;
  const isPublic = body.isPublic !== false;

  if (!title || !language) {
    return NextResponse.json({ error: "Title and valid language are required." }, { status: 400 });
  }

  const titleCheck = validateBio(title);
  if (!titleCheck.ok) {
    return NextResponse.json({ error: titleCheck.error }, { status: 400 });
  }
  if (description) {
    const descCheck = validateBio(description);
    if (!descCheck.ok) {
      return NextResponse.json({ error: descCheck.error }, { status: 400 });
    }
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .map((item, idx) => ({
      title:
        typeof item?.title === "string" && item.title.trim()
          ? item.title.trim().slice(0, 60)
          : `Snippet ${idx + 1}`,
      code:
        typeof item?.code === "string"
          ? item.code.replace(/\r\n/g, "\n").trimEnd().slice(0, 3000)
          : "",
    }))
    .filter((i) => i.code.trim().length > 0)
    .slice(0, 20);

  if (items.length === 0) {
    return NextResponse.json({ error: "Add at least one code snippet." }, { status: 400 });
  }

  const db = await getDb();
  const countRow = await db.first<{ c: number }>(
    "SELECT COUNT(*) AS c FROM snippet_collections WHERE owner_user_id = ?",
    [auth.user.id]
  );
  if (Number(countRow?.c ?? 0) >= 25) {
    return NextResponse.json(
      { error: "Maximum 25 collections per account reached." },
      { status: 400 }
    );
  }

  const id = newId();
  const slug = slugify(title);
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO snippet_collections
     (id, slug, owner_user_id, title, description, language, is_public, play_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [id, slug, auth.user.id, title, description, language, isPublic ? 1 : 0, now, now]
  );

  for (let i = 0; i < items.length; i++) {
    await db.run(
      `INSERT INTO collection_items (id, collection_id, title, code, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [newId(), id, items[i]!.title, items[i]!.code, i, now]
    );
  }

  return NextResponse.json({ id, slug, url: `/collections/${slug}` }, { status: 201 });
}
