import type { Metadata } from "next";
import { getDb, parsePrivacy } from "@/lib/db";
import { rankedResultsSql } from "@/lib/scoring";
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
    const row = await db.first<{ username: string; bio: string; privacy_json: string; best_wpm: number }>(
      `SELECT u.username, u.bio, u.privacy_json,
              COALESCE(MAX(CASE WHEN ${rankedResultsSql("r")} THEN r.wpm ELSE 0 END), 0) AS best_wpm
       FROM users u
       LEFT JOIN test_results r ON r.user_id = u.id
       WHERE u.username = ? AND u.is_banned = 0
       GROUP BY u.id
       LIMIT 1`,
      [decoded]
    );
    if (row) {
      const privacy = parsePrivacy(row.privacy_json);
      if (privacy.isPrivate) {
        return {
          title: row.username,
          description: `Private profile on typer.codes.`,
          openGraph: {
            title: `${row.username} · typer.codes`,
            description: `Private profile on typer.codes.`,
            images: ["/og-image.png?v=4"],
          },
          twitter: {
            card: "summary_large_image",
            title: `${row.username} · typer.codes`,
            description: `Private profile on typer.codes.`,
            images: ["/og-image.png?v=4"],
          },
        };
      }
      const wpm = privacy.showStats ? Math.round(Number(row.best_wpm ?? 0)) : 0;
      const title = wpm > 0 ? `${row.username} · ${wpm} WPM` : row.username;
      const description =
        row.bio?.trim() ||
        `${row.username}'s coding typing profile on typer.codes${wpm > 0 ? ` — ${wpm} WPM personal best.` : "."}`;
      const ogImg = `/api/og/profile/${encodeURIComponent(row.username)}?v=9`;
      return {
        title,
        description,
        openGraph: {
          title: `${title} · typer.codes`,
          description,
          images: [{ url: ogImg, width: 1200, height: 630, alt: `${row.username} profile card` }],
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
  return <ProfileView username={decodeURIComponent(username)} viewMode="public" />;
}
