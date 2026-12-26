import type { Metadata } from "next";
import { CollectionRunner } from "@/components/CollectionRunner";
import { getFeaturedCollection } from "@/lib/featuredCollections";
import { getDb } from "@/lib/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const featured = getFeaturedCollection(slug);
  if (featured) {
    return {
      title: featured.title,
      description: featured.description,
    };
  }
  try {
    const db = await getDb();
    const row = await db.first<{ title: string; description: string }>(
      "SELECT title, description FROM snippet_collections WHERE slug = ? AND is_public = 1 LIMIT 1",
      [slug]
    );
    if (row) {
      return {
        title: row.title,
        description: row.description || `Practice ${row.title} on typer.codes.`,
      };
    }
  } catch {
    // ignore
  }
  return { title: "Snippet collection" };
}

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CollectionRunner slug={slug} />;
}
