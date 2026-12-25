import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { ProfileView } from "@/components/ProfileView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  try {
    const db = await getDb();
    const row = await db.first<{ username: string; bio: string; best_wpm: number }>(
      `SELECT u.username, u.bio,
              COALESCE(MAX(CASE WHEN r.is_flagged = 0 THEN r.wpm ELSE 0 END), 0) AS best_wpm
       FROM users u
       LEFT JOIN test_results r ON r.user_id = u.id
       WHERE u.username = ? AND u.is_banned = 0
       GROUP BY u.id
       LIMIT 1`,
      [decoded]
    );
    if (row) {
      const wpm = Math.round(Number(row.best_wpm ?? 0));
      const title = wpm > 0 ? `${row.username} · ${wpm} WPM` : row.username;
      const description =
        row.bio?.trim() ||
        `${row.username}'s coding typing profile on typer.codes${wpm > 0 ? ` — ${wpm} WPM personal best.` : "."}`;
      return {
        title,
        description,
        openGraph: {
          title: `${title} · typer.codes`,
          description,
          images: ["/og-image.png"],
        },
        twitter: {
          card: "summary_large_image",
          title: `${title} · typer.codes`,
          description,
          images: ["/og-image.png"],
        },
      };
    }
  } catch {
    // Fall back to basic metadata
  }
  return {
    title: decoded,
    description: `Developer typing profile for ${decoded} on typer.codes.`,
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <ProfileView username={decodeURIComponent(username)} />;
}
