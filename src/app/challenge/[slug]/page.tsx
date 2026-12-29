import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { LANGUAGE_MAP } from "@/lib/languages";
import { ChallengeClient } from "@/components/ChallengeClient";
import type { LanguageId } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const db = await getDb();
    const row = await db.first<{
      creator_name: string;
      language: string;
      creator_wpm: number;
      creator_accuracy: number;
    }>(
      "SELECT creator_name, language, creator_wpm, creator_accuracy FROM challenges WHERE slug = ? LIMIT 1",
      [slug]
    );
    if (row) {
      const langName = LANGUAGE_MAP[row.language as LanguageId]?.name || row.language;
      const wpm = Math.round(Number(row.creator_wpm));
      const title = `Beat ${row.creator_name} (${wpm} WPM in ${langName})`;
      const description = `${row.creator_name} challenged you to type the exact same ${langName} snippet on typer.codes — target: ${wpm} WPM at ${Number(row.creator_accuracy).toFixed(1)}% accuracy.`;
      const ogImg = `/api/og/challenge/${encodeURIComponent(slug)}?v=2`;
      return {
        title,
        description,
        openGraph: {
          title: `${title} · typer.codes`,
          description,
          images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
        },
        twitter: {
          card: "summary_large_image",
          title: `${title} · typer.codes`,
          description,
          images: [ogImg],
        },
      };
    }
  } catch {
    // fallback
  }
  return {
    title: "Head-to-head challenge",
    description: "Type the exact same code snippet on typer.codes.",
  };
}

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ChallengeClient slug={slug} />;
}
