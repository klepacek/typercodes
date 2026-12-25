"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Crown } from "lucide-react";
import { LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
import { useApp } from "@/components/AppContext";
import type { LanguageId } from "@/lib/types";

interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  language: LanguageId;
  mode: string;
  subMode: string;
  source: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  createdAt: string;
}

export default function LeaderboardPage() {
  const { user } = useApp();
  const [lang, setLang] = useState<string>("all");
  const [mode, setMode] = useState<string>("all");
  const [period, setPeriod] = useState<"all" | "weekly" | "daily">("all");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ lang, mode, period });
    fetch(`/api/leaderboard?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json() as Promise<{ entries?: LeaderboardEntry[] }>)
      .then((data) => {
        setEntries(data.entries ?? []);
      })
      .finally(() => setLoading(false));
  }, [lang, mode, period]);

  return (
    <div className="w-full max-w-[980px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Crown size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">leaderboards</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(["all", "weekly", "daily"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                period === p
                  ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                  : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {p === "all" ? "all time" : p}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="tc-input w-auto py-2 px-3 text-xs cursor-pointer"
        >
          <option value="all">all languages</option>
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>

        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="tc-input w-auto py-2 px-3 text-xs cursor-pointer"
        >
          <option value="all">all modes</option>
          <option value="time">time</option>
          <option value="lines">lines</option>
          <option value="snippet">snippet</option>
          <option value="github">github</option>
          <option value="daily">daily</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl bg-[var(--bg-alt)]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
              <th className="py-3 px-4 font-normal w-12">#</th>
              <th className="py-3 px-4 font-normal">developer</th>
              <th className="py-3 px-4 font-normal">language</th>
              <th className="py-3 px-4 font-normal">mode</th>
              <th className="py-3 px-4 font-normal text-right">wpm</th>
              <th className="py-3 px-4 font-normal text-right">raw</th>
              <th className="py-3 px-4 font-normal text-right">acc</th>
              <th className="py-3 px-4 font-normal text-right">cons</th>
              <th className="py-3 px-4 font-normal text-right">date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-[var(--sub)]">
                  loading scores...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-[var(--sub)]">
                  no ranked runs yet for this filter. Finish a test while signed in to claim #1.
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const isSelf = user?.username === entry.username;
                const dateStr = new Date(entry.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                });
                return (
                  <tr
                    key={entry.id}
                    className={`border-b border-[var(--bg)]/60 last:border-b-0 ${
                      isSelf ? "bg-[var(--main)]/10" : "hover:bg-[var(--bg)]/40"
                    }`}
                  >
                    <td
                      className={`py-2.5 px-4 font-medium ${
                        entry.rank === 1
                          ? "text-[var(--main)]"
                          : entry.rank <= 3
                          ? "text-[var(--text)]"
                          : "text-[var(--sub)]"
                      }`}
                    >
                      {entry.rank}
                    </td>
                    <td className="py-2.5 px-4">
                      <Link
                        href={`/u/${encodeURIComponent(entry.username)}`}
                        className="text-[var(--text)] hover:text-[var(--main)] transition-colors"
                      >
                        {entry.username}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-[var(--sub)]">
                      {LANGUAGE_MAP[entry.language]?.name || entry.language}
                    </td>
                    <td className="py-2.5 px-4 text-[var(--sub)]">
                      {entry.mode} {entry.subMode}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[var(--main)]">
                      {Math.round(entry.wpm)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--sub)]">
                      {Math.round(entry.rawWpm)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--text)]">
                      {entry.accuracy.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--sub)]">
                      {Math.round(entry.consistency)}%
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--sub)]">{dateStr}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
