"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Calendar, Flame, Settings, Shield, Trophy } from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import { useApp } from "./AppContext";
import type { LanguageId } from "@/lib/types";

interface ProfilePayload {
  profile: {
    username: string;
    role: string;
    bio: string;
    githubHandle: string;
    createdAt: string;
  };
  stats: {
    totalTests: number;
    totalTimeSec: number;
    avgWpm: number;
    avgAcc: number;
    bestWpm: number;
    currentStreak?: number;
    longestStreak?: number;
  };
  personalBests: Array<{
    language: LanguageId;
    wpm: number;
    accuracy: number;
    mode: string;
    createdAt: string;
  }>;
  heatmap: Record<string, number>;
  weakSymbols: Array<{
    symbol: string;
    accuracy: number;
    attempts: number;
    errors: number;
    avgLatencyMs: number;
  }>;
  weakBigrams?: Array<{
    bigram: string;
    accuracy: number;
    attempts: number;
    errors: number;
    avgLatencyMs: number;
  }>;
  recentTests: Array<{
    id: string;
    language: LanguageId;
    mode: string;
    subMode: string;
    source: string;
    wpm: number;
    rawWpm: number;
    accuracy: number;
    consistency: number;
    durationSec: number;
    isFlagged: boolean;
    createdAt: string;
  }>;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `${hrs}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m ${totalSec % 60}s`;
  return `${totalSec}s`;
}

export function ProfileView({ username }: { username: string }) {
  const { user } = useApp();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isOwner = user?.username.toLowerCase() === username.toLowerCase();

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/profile/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || "Profile not found");
        }
        return res.json() as Promise<ProfilePayload>;
      })
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [username]);

  const heatmapDays = useMemo(() => {
    const out: Array<{ date: string; count: number }> = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const iso = d.toISOString().slice(0, 10);
      out.push({ date: iso, count: data?.heatmap[iso] ?? 0 });
    }
    return out;
  }, [data]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">loading profile...</div>;
  }
  if (error || !data) {
    return (
      <div className="py-16 text-center text-sm text-[var(--error)]">
        {error || "user not found"}
      </div>
    );
  }

  const joined = new Date(data.profile.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="w-full max-w-[980px] mx-auto py-8 flex flex-col gap-8">
      {/* Header card — clean public view with a single link to Account Settings */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-medium text-[var(--text)]">{data.profile.username}</h1>
            {data.profile.role === "admin" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.7rem]">
                <Shield size={11} />
                admin
              </span>
            )}
            {(data.stats.currentStreak ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--main)] text-[0.7rem]">
                <Flame size={11} />
                {data.stats.currentStreak}d streak
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--sub)]">
            <span className="flex items-center gap-1.5">
              <Calendar size={12} />
              joined {joined}
            </span>
            {data.profile.githubHandle && (
              <a
                href={`https://github.com/${data.profile.githubHandle}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[var(--main)] transition-colors"
              >
                @{data.profile.githubHandle}
              </a>
            )}
          </div>
          {data.profile.bio && (
            <p className="text-xs text-[var(--text)]/85 mt-1 max-w-md">{data.profile.bio}</p>
          )}
          {isOwner && (
            <div className="pt-2">
              <Link
                href="/settings?tab=profile"
                className="inline-flex items-center gap-1.5 text-xs text-[var(--sub)] hover:text-[var(--main)] transition-colors"
              >
                <Settings size={13} />
                account settings
              </Link>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 text-sm">
          <div>
            <div className="text-[0.7rem] text-[var(--sub)]">tests</div>
            <div className="text-xl text-[var(--text)]">{data.stats.totalTests}</div>
          </div>
          <div>
            <div className="text-[0.7rem] text-[var(--sub)]">best wpm</div>
            <div className="text-xl text-[var(--main)]">{Math.round(data.stats.bestWpm)}</div>
          </div>
          <div>
            <div className="text-[0.7rem] text-[var(--sub)]">avg acc</div>
            <div className="text-xl text-[var(--text)]">{data.stats.avgAcc.toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-[0.7rem] text-[var(--sub)]">best streak</div>
            <div className="text-xl text-[var(--text)]">{data.stats.longestStreak ?? 0}d</div>
          </div>
          <div>
            <div className="text-[0.7rem] text-[var(--sub)]">time typing</div>
            <div className="text-xl text-[var(--text)]">{formatDuration(data.stats.totalTimeSec)}</div>
          </div>
        </div>
      </div>

      {/* Heatmap & Personal Bests */}
      <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-6">
        <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--sub)]">
            <Flame size={13} className="text-[var(--main)]" />
            <span>activity (last 12 weeks)</span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {heatmapDays.map((day) => {
              const opacity =
                day.count === 0 ? 0.14 : day.count <= 2 ? 0.42 : day.count <= 5 ? 0.7 : 1;
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.count} test${day.count === 1 ? "" : "s"}`}
                  className="aspect-square rounded-sm transition-transform hover:scale-110"
                  style={{
                    backgroundColor: day.count === 0 ? "var(--sub)" : "var(--main)",
                    opacity,
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--sub)]">
            <Trophy size={13} className="text-[var(--main)]" />
            <span>personal bests by language</span>
          </div>
          {data.personalBests.length === 0 ? (
            <div className="text-xs text-[var(--sub)] py-4">no tests recorded yet.</div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {data.personalBests.slice(0, 6).map((pb) => (
                <div key={pb.language} className="rounded-lg bg-[var(--bg)] px-3 py-2">
                  <div className="text-[0.7rem] text-[var(--sub)]">
                    {LANGUAGE_MAP[pb.language]?.name || pb.language}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-medium text-[var(--main)]">
                      {Math.round(pb.wpm)}
                    </span>
                    <span className="text-[0.7rem] text-[var(--sub)]">
                      {Math.round(pb.accuracy)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lifetime Syntax DNA + Slow Bigrams */}
      {(data.weakSymbols.length > 0 || (data.weakBigrams?.length ?? 0) > 0) && (
        <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
          {data.weakSymbols.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[var(--sub)]">lifetime syntax dna — symbols needing work</div>
              <div className="flex flex-wrap gap-2">
                {data.weakSymbols.map((s) => (
                  <div
                    key={s.symbol}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-xs flex items-center gap-2.5"
                  >
                    <span className="text-[var(--main)] font-semibold">{s.symbol}</span>
                    <span className={s.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--text)]"}>
                      {Math.round(s.accuracy)}%
                    </span>
                    <span className="text-[var(--sub)]">{s.attempts} hits</span>
                    <span className="text-[var(--sub)]">{s.avgLatencyMs}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(data.weakBigrams?.length ?? 0) > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[var(--sub)]">slowest 2-key transitions (bigrams)</div>
              <div className="flex flex-wrap gap-2">
                {data.weakBigrams!.map((b) => (
                  <div
                    key={b.bigram}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-xs flex items-center gap-2.5"
                  >
                    <span className="text-[var(--text)] font-semibold">{b.bigram}</span>
                    <span className={b.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                      {Math.round(b.accuracy)}%
                    </span>
                    <span className="text-[var(--sub)]">{b.avgLatencyMs}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent runs */}
      <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
        <div className="px-4 pt-4 pb-2 text-xs text-[var(--sub)]">recent tests</div>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
              <th className="py-2.5 px-4 font-normal">wpm</th>
              <th className="py-2.5 px-4 font-normal">raw</th>
              <th className="py-2.5 px-4 font-normal">acc</th>
              <th className="py-2.5 px-4 font-normal">cons</th>
              <th className="py-2.5 px-4 font-normal">language</th>
              <th className="py-2.5 px-4 font-normal">mode</th>
              <th className="py-2.5 px-4 font-normal text-right">date</th>
            </tr>
          </thead>
          <tbody>
            {data.recentTests.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[var(--sub)]">
                  no runs saved yet.
                </td>
              </tr>
            ) : (
              data.recentTests.map((t) => (
                <tr key={t.id} className="border-b border-[var(--bg)]/50 last:border-b-0">
                  <td className="py-2.5 px-4 font-medium text-[var(--main)]">
                    {Math.round(t.wpm)}
                    {t.isFlagged && (
                      <span className="ml-1.5 text-[0.65rem] text-[var(--error)]">flagged</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--sub)]">{Math.round(t.rawWpm)}</td>
                  <td className="py-2.5 px-4 text-[var(--text)]">{t.accuracy.toFixed(1)}%</td>
                  <td className="py-2.5 px-4 text-[var(--sub)]">{Math.round(t.consistency)}%</td>
                  <td className="py-2.5 px-4 text-[var(--text)]">
                    {LANGUAGE_MAP[t.language]?.name || t.language}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--sub)]">
                    {t.mode} {t.subMode}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[var(--sub)]">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
