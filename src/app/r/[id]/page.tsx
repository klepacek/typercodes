import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, parsePrivacy } from "@/lib/db";
import { LANGUAGE_MAP } from "@/lib/languages";
import { LanguageIcon } from "@/components/LanguageIcon";
import { SharedResultInlineReplay, SharedResultReplayActions } from "@/components/SharedResultReplayActions";
import { LocalDate } from "@/components/ui/LocalDate";
import type { ReplayFrame } from "@/lib/replay";
import type { LanguageId } from "@/lib/types";

interface ResultRow {
  id: string;
  user_id: string | null;
  language: string;
  mode: string;
  sub_mode: string;
  wpm: number;
  raw_wpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  duration_sec: number;
  chars_correct: number;
  chars_incorrect: number;
  created_at: string;
  username: string | null;
  privacy_json: string | null;
  has_replay?: number;
  target_code?: string | null;
  frames_json?: string | null;
}

async function fetchResult(
  id: string,
  opts: { allowOwner?: boolean } = {}
): Promise<ResultRow | null> {
  const db = await getDb();
  const row = await db.first<ResultRow>(
    `SELECT r.id, r.user_id, r.language, r.mode, r.sub_mode, r.wpm, r.raw_wpm, r.cpm,
            r.accuracy, r.consistency, r.duration_sec, r.chars_correct, r.chars_incorrect,
            r.created_at, u.username, u.privacy_json,
            CASE WHEN rp.result_id IS NOT NULL THEN 1 ELSE 0 END AS has_replay,
            rp.target_code, rp.frames_json
     FROM test_results r
     LEFT JOIN users u ON u.id = r.user_id
     LEFT JOIN result_replays rp ON rp.result_id = r.id
     WHERE r.id = ? AND r.is_flagged = 0
     LIMIT 1`,
    [id]
  );
  if (!row) return null;
  if (row.username) {
    const privacy = parsePrivacy(row.privacy_json);
    if (privacy.isPrivate || !privacy.showStats) {
      if (!opts.allowOwner || !row.user_id) return null;
      const viewer = await getCurrentUser();
      if (!viewer || viewer.id !== row.user_id) return null;
    }
  }
  return row;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await fetchResult(id, { allowOwner: false });
  if (!row) {
    return { title: "Result not found" };
  }
  const langName = LANGUAGE_MAP[row.language as LanguageId]?.name || row.language;
  const who = row.username || "guest";
  const wpm = Math.round(Number(row.wpm));
  const acc = Number(row.accuracy).toFixed(1);
  const title = `${wpm} WPM in ${langName} · ${who}`;
  const description = `${who} typed ${wpm} WPM at ${acc}% accuracy in ${langName} (${row.mode} ${row.sub_mode}) on typer.codes.`;
  const ogImg = `/api/og/result/${encodeURIComponent(row.id)}?v=3`;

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

export default async function SharedResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [row, viewer] = await Promise.all([
    fetchResult(id, { allowOwner: true }),
    getCurrentUser().catch(() => null),
  ]);
  if (!row) notFound();

  const langName = LANGUAGE_MAP[row.language as LanguageId]?.name || row.language;
  const who = row.username || "guest";

  let replayFrames: ReplayFrame[] = [];
  if (row.frames_json) {
    try {
      const parsed = JSON.parse(row.frames_json);
      if (Array.isArray(parsed)) replayFrames = parsed as ReplayFrame[];
    } catch {
      replayFrames = [];
    }
  }
  const hasInlineReplay = Boolean(row.has_replay && row.target_code && replayFrames.length > 0);

  return (
    <div className="w-full max-w-[760px] mx-auto py-12 flex flex-col gap-6">
      <div className="rounded-xl bg-[var(--bg-alt)] p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sub)]">
          <span className="inline-flex items-center gap-1.5">
            <LanguageIcon language={row.language} size={13} className="shrink-0" />
            <span>
              {langName} · {row.mode} {row.sub_mode}
            </span>
          </span>
          <span>
            by{" "}
            {row.username ? (
              <Link
                href={`/u/${encodeURIComponent(row.username)}`}
                className="text-[var(--text)] hover:text-[var(--main)] transition-colors"
              >
                {who}
              </Link>
            ) : (
              <span className="text-[var(--text)]">{who}</span>
            )}{" "}
            · <LocalDate iso={row.created_at} format="date" />
          </span>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="text-xs text-[var(--sub)] mb-1">wpm</div>
            <div className="text-5xl sm:text-6xl font-medium text-[var(--main)] tabular-nums leading-none">
              {Math.round(Number(row.wpm))}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--sub)] mb-1">accuracy</div>
            <div className="text-5xl sm:text-6xl font-medium text-[var(--text)] tabular-nums leading-none">
              {Number(row.accuracy).toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[var(--sub-alt)]/30 text-xs">
          <div>
            <div className="text-[var(--sub)] mb-1">raw</div>
            <div className="text-lg text-[var(--text)] tabular-nums">{Math.round(Number(row.raw_wpm))}</div>
          </div>
          <div>
            <div className="text-[var(--sub)] mb-1">cpm</div>
            <div className="text-lg text-[var(--text)] tabular-nums">{Math.round(Number(row.cpm))}</div>
          </div>
          <div>
            <div className="text-[var(--sub)] mb-1">consistency</div>
            <div className="text-lg text-[var(--text)] tabular-nums">{Math.round(Number(row.consistency))}%</div>
          </div>
          <div>
            <div className="text-[var(--sub)] mb-1">time</div>
            <div className="text-lg text-[var(--text)] tabular-nums">{Number(row.duration_sec).toFixed(1)}s</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link href="/" className="tc-btn-primary text-xs px-5 py-2.5">
            {viewer ? "new test" : "try typer.codes"}
          </Link>
          {Boolean(row.has_replay) && <SharedResultReplayActions resultId={row.id} />}
          <Link href="/leaderboard" className="tc-btn-subtle text-xs px-4 py-2.5">
            leaderboard
          </Link>
        </div>
      </div>

      {hasInlineReplay && (
        <SharedResultInlineReplay
          resultId={row.id}
          targetCode={row.target_code!}
          language={row.language as LanguageId}
          frames={replayFrames}
          finalWpm={Number(row.wpm)}
          finalAccuracy={Number(row.accuracy)}
        />
      )}
    </div>
  );
}
