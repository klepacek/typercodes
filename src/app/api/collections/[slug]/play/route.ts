import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getFeaturedCollection } from "@/lib/featuredCollections";

export async function POST(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (getFeaturedCollection(slug)) {
    return NextResponse.json({ ok: true });
  }
  const db = await getDb();
  await db.run(
    "UPDATE snippet_collections SET play_count = play_count + 1 WHERE slug = ?",
    [slug]
  );
  return NextResponse.json({ ok: true });
}
