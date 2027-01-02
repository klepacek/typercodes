"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flag,
  Flame,
  Globe,
  Layers,
  Play,
  Search,
  Sun,
  Swords,
  UserCheck,
  Users,
} from "lucide-react";
import { CORE_CODE_LANGUAGES, LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
import { LanguageIcon } from "@/components/LanguageIcon";
import { inferCustomTagIcon, isCreatorUsername, resolveTypingTier } from "@/lib/gamification";
import { UserTag } from "@/components/UserTag";
import { UserAvatar } from "@/components/UserAvatar";
import { ReportModal } from "@/components/ReportModal";
import { CustomTooltip } from "@/components/ui/CustomTooltip";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { safeJson } from "@/lib/http";
import { useApp } from "@/components/AppContext";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ReplayModal } from "@/components/ReplayModal";
import type { LanguageId } from "@/lib/types";

type BoardType = "all-time" | "weekly-xp" | "daily";
type BoardScope = "everyone" | "friends";
type SubModeFilter = "all" | "15" | "30" | "60" | "120";

function formatMinutesLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  role: "user" | "admin";
  isOg?: boolean;
  isPartner?: boolean;
  githubHandle: string;
  avatarUrl?: string;
  customTag?: string;
  levelOverride?: string;
  bestWpm?: number;
  isChampion?: boolean;
  streakCurrent?: number;
  language: string;
  mode: string;
  subMode: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  xp?: number;
  tests?: number;
  hasReplay?: boolean;
  createdAt: string;
}

function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCountdown(nextUpdateAt: string | null): string {
  if (!nextUpdateAt) return "--:--";
  const ms = Math.max(0, new Date(nextUpdateAt).getTime() - Date.now());
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function UserBadge({ entry }: { entry: LeaderboardEntry }) {
  const isCreator = isCreatorUsername(entry.username);
  const hasAny =
    isCreator ||
    entry.role === "admin" ||
    Boolean(entry.isOg) ||
    Boolean(entry.isPartner) ||
    Boolean(entry.customTag);
  if (!hasAny) return null;
  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      {isCreator ? (
        <UserTag icon="crown" label="Creator" size="sm" />
      ) : entry.role === "admin" ? (
        <UserTag icon="shield" label="Admin" size="sm" />
      ) : null}
      {entry.isOg && <UserTag icon="award" label="OG" size="sm" />}
      {entry.isPartner && <UserTag icon="sparkles" label="Partner" size="sm" />}
      {entry.customTag && (
        <UserTag
          icon={inferCustomTagIcon(entry.customTag)}
          label={entry.customTag}
          size="sm"
        />
      )}
    </span>
  );
}

interface LeaderboardPlayerResult {
  username: string;
  role: "user" | "admin";
  isOg?: boolean;
  avatarUrl: string;
  githubHandle: string;
  customTag: string;
  levelOverride: string;
  bestWpm: number;
  isPrivate: boolean;
  isChampion: boolean;
}

function AvatarCell({ entry }: { entry: { avatarUrl?: string; githubHandle: string; username?: string } }) {
  return (
    <UserAvatar
      src={entry.avatarUrl}
      githubHandle={entry.githubHandle}
      username={entry.username}
      size={24}
    />
  );
}

interface LeaderboardEligibility {
  requiredTimeSec: number;
  totalTimeSec: number;
  eligible: boolean;
  excludedByAdmin?: boolean;
}

interface LeaderboardCacheEntry {
  entries: LeaderboardEntry[];
  myEntry: LeaderboardEntry | null;
  totalPages: number;
  nextUpdateAt: string | null;
  eligibility: LeaderboardEligibility | null;
  ts: number;
}

const LEADERBOARD_CLIENT_TTL_MS = 30_000;
const leaderboardCache = new Map<string, LeaderboardCacheEntry>();

export default function LeaderboardPage() {
  const { user } = useApp();
  const [board, setBoard] = useState<BoardType>("all-time");
  const [scope, setScope] = useState<BoardScope>("everyone");
  const [lang, setLang] = useState<string>("code");
  const [subMode, setSubMode] = useState<SubModeFilter>("all");
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [nextUpdateAt, setNextUpdateAt] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<string>("--:--");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [reportTarget, setReportTarget] = useState<LeaderboardEntry | null>(null);
  const [myEntry, setMyEntry] = useState<LeaderboardEntry | null>(null);
  const [eligibility, setEligibility] = useState<LeaderboardEligibility | null>(null);
  const [loading, setLoading] = useState(true);
  const [playerQuery, setPlayerQuery] = useState("");
  const [playerResults, setPlayerResults] = useState<LeaderboardPlayerResult[]>([]);
  const [searchingPlayers, setSearchingPlayers] = useState(false);
  const [activeReplayId, setActiveReplayId] = useState<string | null>(null);

  useEffect(() => {
    const q = playerQuery.trim();
    if (!q) {
      setPlayerResults([]);
      setSearchingPlayers(false);
      return;
    }
    let cancelled = false;
    setSearchingPlayers(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/players/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((r) =>
          r.ok
            ? safeJson<{ players?: LeaderboardPlayerResult[] }>(r, {})
            : Promise.resolve({ players: [] })
        )
        .then((d) => {
          if (!cancelled) setPlayerResults(d.players ?? []);
        })
        .catch(() => {
          if (!cancelled) setPlayerResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingPlayers(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerQuery]);

  const loadLeaderboard = useCallback(async (force = false) => {
    const cacheKey = `${board}:${scope}:${user?.id || "anon"}:${lang}:${board === "weekly-xp" ? "all" : subMode}:${page}`;
    const cached = !force ? leaderboardCache.get(cacheKey) : undefined;
    const isFresh = Boolean(cached && Date.now() - cached.ts < LEADERBOARD_CLIENT_TTL_MS);

    if (cached) {
      setEntries(cached.entries);
      setMyEntry(cached.myEntry);
      setTotalPages(cached.totalPages);
      setEligibility(cached.eligibility);
      if (cached.nextUpdateAt) {
        setNextUpdateAt(cached.nextUpdateAt);
        setCountdown(formatCountdown(cached.nextUpdateAt));
      }
      setLoading(false);
    } else {
      setLoading(true);
    }

    if (isFresh) {
      return;
    }

    try {
      const params = new URLSearchParams({
        board,
        scope,
        lang,
        subMode: board === "weekly-xp" ? "all" : subMode,
        page: String(page),
      });
      const res = await fetch(`/api/leaderboard?${params.toString()}`);
      if (!res.ok) {
        if (!cached) {
          setEntries([]);
          setMyEntry(null);
          setTotalPages(1);
        }
        return;
      }
      const data = await safeJson<{
        entries?: LeaderboardEntry[];
        myEntry?: LeaderboardEntry | null;
        totalPages?: number;
        page?: number;
        nextUpdateAt?: string;
        eligibility?: LeaderboardEligibility | null;
      }>(res, {});
      const nextEntries = data.entries ?? [];
      const nextMyEntry = data.myEntry ?? null;
      const nextTotalPages = Math.max(1, data.totalPages ?? 1);
      const nextUp = data.nextUpdateAt ?? null;
      const nextElig = data.eligibility ?? null;
      leaderboardCache.set(cacheKey, {
        entries: nextEntries,
        myEntry: nextMyEntry,
        totalPages: nextTotalPages,
        nextUpdateAt: nextUp,
        eligibility: nextElig,
        ts: Date.now(),
      });
      setEntries(nextEntries);
      setMyEntry(nextMyEntry);
      setTotalPages(nextTotalPages);
      setEligibility(nextElig);
      if (nextUp) {
        setNextUpdateAt(nextUp);
        setCountdown(formatCountdown(nextUp));
      }
    } catch {
      if (!cached) {
        setEntries([]);
        setMyEntry(null);
        setTotalPages(1);
      }
    } finally {
      setLoading(false);
    }
  }, [board, lang, page, scope, subMode, user?.id]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  // Live Monkeytype-style "Next update in: MM:SS" countdown
  useEffect(() => {
    if (!nextUpdateAt) return;
    const id = window.setInterval(() => {
      const formatted = formatCountdown(nextUpdateAt);
      setCountdown(formatted);
      if (formatted === "00:00") {
        void loadLeaderboard();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [loadLeaderboard, nextUpdateAt]);

  const langLabel =
    lang === "code"
      ? "Core Code"
      : lang === "all"
      ? "All Languages"
      : (LANGUAGE_MAP[lang as LanguageId]?.name || lang).replace(/\b\w/g, (c) => c.toUpperCase());

  const titleText =
    board === "weekly-xp"
      ? lang === "all"
        ? "Weekly XP Leaderboard"
        : `Weekly XP ${langLabel} Leaderboard`
      : board === "daily"
      ? subMode === "all"
        ? `Daily ${langLabel} Leaderboard`
        : `Daily ${langLabel} Time ${subMode} Leaderboard`
      : subMode === "all"
      ? `All-time ${langLabel} Leaderboard`
      : `All-time ${langLabel} Time ${subMode} Leaderboard`;

  const isWeekly = board === "weekly-xp";
  const myOnPage = myEntry ? entries.some((e) => e.username === myEntry.username) : false;

  const renderRow = (entry: LeaderboardEntry, idx: number, forceHighlight = false) => {
    const isSelf = forceHighlight || user?.username === entry.username;
    const isZebra = idx % 2 === 0;
    const dateLabel = formatDateOnly(entry.createdAt);
    const langTag =
      entry.language && entry.language !== "all"
        ? LANGUAGE_MAP[entry.language as LanguageId]?.short || entry.language
        : null;

    return (
      <tr
        key={forceHighlight ? `me-${entry.id}` : entry.id}
        style={{ animationDelay: `${Math.min(idx, 12) * 18}ms` }}
        className={`tc-row-reveal transition-colors duration-100 ${
          isSelf
            ? "bg-[var(--main)]/12"
            : isZebra
            ? "bg-[var(--bg-alt)]/95 hover:bg-[var(--bg-alt)]"
            : "bg-transparent hover:bg-[var(--bg-alt)]/55"
        }`}
      >
        <td
          className={`py-3 pl-4 pr-2 rounded-l-lg text-center w-12 tabular-nums ${
            entry.rank === 1 ? "text-[var(--text)]" : "text-[var(--sub)]"
          }`}
        >
          {entry.rank === 1 ? (
            <Crown size={15} className="inline-block fill-current text-[var(--text)]" />
          ) : (
            entry.rank
          )}
        </td>

        <td className="py-3 px-2 sm:px-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <AvatarCell entry={entry} />
              <Link
                href={`/u/${encodeURIComponent(entry.username)}`}
                className="text-[var(--text)] hover:text-[var(--main)] transition-colors truncate"
              >
                {entry.username}
              </Link>
              <UserBadge entry={entry} />
              {(lang === "all" || lang === "code") && langTag && !isWeekly && (
                <span className="hidden sm:inline text-[0.65rem] text-[var(--sub)] opacity-75">.{langTag}</span>
              )}
            </div>
            {!isWeekly && entry.hasReplay && (
              <div className="flex sm:hidden items-center gap-2 pl-8">
                <button
                  type="button"
                  onClick={() => setActiveReplayId(entry.id)}
                  aria-label={`Watch ${entry.username}'s replay`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg)] text-[0.66rem] text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer"
                >
                  <Play size={10} />
                  <span>watch</span>
                </button>
                <Link
                  href={`/race/ghost/${encodeURIComponent(entry.id)}`}
                  aria-label={`Race ${entry.username}'s ghost`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg)] text-[0.66rem] text-[var(--sub)] hover:text-[var(--main)] transition-colors"
                >
                  <Swords size={10} />
                  <span>ghost</span>
                </Link>
              </div>
            )}
          </div>
        </td>

        {isWeekly ? (
          <>
            <td className="py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--text)]">
              {(entry.xp ?? 0).toLocaleString()}
            </td>
            <td className="hidden sm:table-cell py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--sub)]">
              {entry.tests ?? 0}
            </td>
            <td className="py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--text)]">
              {entry.wpm.toFixed(2)}
            </td>
            <td className="py-3 px-2 sm:px-3 rounded-r-lg md:rounded-r-none text-right tabular-nums text-[var(--text)]">
              {entry.accuracy.toFixed(2)}%
            </td>
          </>
        ) : (
          <>
            <td className="py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--text)]">
              {entry.wpm.toFixed(2)}
            </td>
            <td className="py-3 px-2 sm:px-3 rounded-r-lg sm:rounded-r-none text-right tabular-nums text-[var(--text)]">
              {entry.accuracy.toFixed(2)}%
            </td>
            <td className="hidden md:table-cell py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--text)]">
              {entry.rawWpm.toFixed(2)}
            </td>
            <td className="hidden md:table-cell py-3 px-2 sm:px-3 text-right tabular-nums text-[var(--text)]">
              {entry.consistency.toFixed(2)}%
            </td>
          </>
        )}

        <td
          className={`${
            isWeekly ? "hidden md:table-cell" : "hidden sm:table-cell"
          } py-3 pl-2 sm:pl-3 pr-4 rounded-r-lg text-right tabular-nums leading-tight`}
        >
          <div className="inline-flex items-center justify-end gap-2.5">
            {!isWeekly && entry.hasReplay && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <CustomTooltip
                  heading="watch replay"
                  detail={`play back ${entry.username}'s run`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveReplayId(entry.id)}
                    aria-label={`Watch ${entry.username}'s replay`}
                    className="inline-flex items-center justify-center rounded-md bg-[var(--text)]/[0.07] text-[var(--sub)] hover:bg-[var(--text)]/[0.15] hover:text-[var(--main)] transition-colors cursor-pointer p-1.5"
                  >
                    <Play size={11} />
                  </button>
                </CustomTooltip>
                <CustomTooltip
                  heading="race this ghost"
                  detail={`solo duel against ${entry.username}'s recorded pace`}
                >
                  <Link
                    href={`/race/ghost/${encodeURIComponent(entry.id)}`}
                    aria-label={`Race ${entry.username}'s ghost`}
                    className="inline-flex items-center justify-center rounded-md bg-[var(--text)]/[0.07] text-[var(--sub)] hover:bg-[var(--text)]/[0.15] hover:text-[var(--main)] transition-colors p-1.5"
                  >
                    <Swords size={11} />
                  </Link>
                </CustomTooltip>
              </span>
            )}
            <span className="inline-flex items-center justify-center w-6 shrink-0">
              {!isSelf && (
                <CustomTooltip heading="report score" detail={`Report ${entry.username}'s run for admin review`}>
                  <button
                    type="button"
                    onClick={() => setReportTarget(entry)}
                    aria-label={`Report ${entry.username}'s run`}
                    className="inline-flex items-center justify-center rounded-md text-[var(--sub)]/70 hover:text-[var(--error)] transition-colors cursor-pointer p-1"
                  >
                    <Flag size={11} />
                  </button>
                </CustomTooltip>
              )}
            </span>
            <span className="text-[0.76rem] text-[var(--sub)] whitespace-nowrap">{dateLabel}</span>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full max-w-[1320px] mx-auto py-6 sm:py-8 pb-16 grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-6 lg:gap-10 items-start">
      {/* Left Monkeytype-style sidebar */}
      <aside className="flex flex-col gap-3 lg:gap-4 lg:sticky lg:top-8">
        {/* Board picker */}
        <div className="rounded-xl bg-[var(--bg-alt)] p-2 flex flex-row flex-wrap lg:flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              setBoard("all-time");
              setPage(1);
            }}
            className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2 lg:gap-2.5 px-3 lg:px-3.5 py-2.5 rounded-lg text-[0.82rem] cursor-pointer transition-colors duration-125 ${
              board === "all-time"
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
            }`}
          >
            <Globe size={14} strokeWidth={1.85} />
            <span>all-time</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBoard("weekly-xp");
              setPage(1);
            }}
            className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2 lg:gap-2.5 px-3 lg:px-3.5 py-2.5 rounded-lg text-[0.82rem] cursor-pointer transition-colors duration-125 ${
              board === "weekly-xp"
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
            }`}
          >
            <Calendar size={14} strokeWidth={1.85} />
            <span>weekly xp</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBoard("daily");
              setPage(1);
            }}
            className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2 lg:gap-2.5 px-3 lg:px-3.5 py-2.5 rounded-lg text-[0.82rem] cursor-pointer transition-colors duration-125 ${
              board === "daily"
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
            }`}
          >
            <Sun size={14} strokeWidth={1.85} />
            <span>daily</span>
          </button>
        </div>

        {/* Everyone / Friends only scope picker */}
        <div className="rounded-xl bg-[var(--bg-alt)] p-2 flex flex-row lg:flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              setScope("everyone");
              setPage(1);
            }}
            className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2 lg:gap-2.5 px-3 lg:px-3.5 py-2.5 rounded-lg text-[0.82rem] cursor-pointer transition-colors duration-125 ${
              scope === "everyone"
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
            }`}
          >
            <Users size={14} strokeWidth={1.85} />
            <span>everyone</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setScope("friends");
              setPage(1);
            }}
            className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2 lg:gap-2.5 px-3 lg:px-3.5 py-2.5 rounded-lg text-[0.82rem] cursor-pointer transition-colors duration-125 ${
              scope === "friends"
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
            }`}
          >
            <UserCheck size={14} strokeWidth={1.85} />
            <span>friends only</span>
          </button>
        </div>

        {/* Sub-mode picker (hidden for weekly XP) */}
        {!isWeekly && (
          <div className="rounded-xl bg-[var(--bg-alt)] p-2 flex flex-row flex-wrap lg:flex-col gap-1">
            {(
              [
                { id: "all", label: "all modes", icon: <Layers size={14} strokeWidth={1.85} /> },
                { id: "15", label: "time 15", icon: <Clock size={14} strokeWidth={1.85} /> },
                { id: "30", label: "time 30", icon: <Clock size={14} strokeWidth={1.85} /> },
                { id: "60", label: "time 60", icon: <Clock size={14} strokeWidth={1.85} /> },
                { id: "120", label: "time 120", icon: <Clock size={14} strokeWidth={1.85} /> },
              ] as Array<{ id: SubModeFilter; label: string; icon: React.ReactNode }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSubMode(opt.id);
                  setPage(1);
                }}
                className={`flex items-center gap-1.5 lg:gap-2.5 px-2.5 lg:px-3.5 py-2 lg:py-2.5 rounded-lg text-[0.75rem] lg:text-[0.82rem] cursor-pointer transition-colors duration-125 ${
                  subMode === opt.id
                    ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Language selector */}
        <div className="rounded-xl bg-[var(--bg-alt)] p-2.5">
          <CustomSelect
            ariaLabel="Filter by language"
            value={lang}
            searchable
            searchPlaceholder="search language..."
            onChange={(nextLang) => {
              setLang(nextLang);
              setPage(1);
            }}
            options={[
              {
                value: "code",
                label: `core code (${CORE_CODE_LANGUAGES.length})`,
                hint: "balanced",
                icon: <Globe size={13} strokeWidth={2} />,
              },
              {
                value: "all",
                label: `all languages (${LANGUAGES.length}, incl. cli)`,
                icon: <Globe size={13} strokeWidth={2} />,
              },
              ...LANGUAGES.map((l) => ({
                value: l.id,
                label: l.name,
                hint:
                  l.category === "code"
                    ? `.${l.short}`
                    : `.${l.short} · ${l.category === "shell" ? "shell" : "config"}`,
                icon: <LanguageIcon language={l.id} size={13} />,
              })),
            ]}
            buttonClassName="py-2.5 text-[0.8rem]"
          />
        </div>

        {/* Find player search */}
        <div className="rounded-xl bg-[var(--bg-alt)] p-2.5 flex flex-col gap-2">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
            />
            <input
              type="text"
              value={playerQuery}
              onChange={(e) => setPlayerQuery(e.target.value)}
              placeholder="find player..."
              aria-label="Search players by username"
              className="w-full rounded-lg bg-[var(--bg)] text-[var(--text)] placeholder:text-[var(--sub)] text-[0.78rem] pl-8 pr-2.5 py-2 border border-transparent focus:border-[var(--main)] focus:outline-none"
            />
          </div>
          {playerQuery.trim() && (
            <div className="flex flex-col gap-1 max-h-56 overflow-y-auto">
              {searchingPlayers ? (
                <div className="px-2 py-2 text-[0.72rem] text-[var(--sub)]">searching...</div>
              ) : playerResults.length === 0 ? (
                <div className="px-2 py-2 text-[0.72rem] text-[var(--sub)]">no players found</div>
              ) : (
                playerResults.map((p) => {
                  const isCreator = isCreatorUsername(p.username);
                  const showTier = !p.isPrivate && (p.bestWpm > 0 || Boolean(p.levelOverride));
                  const tier = showTier ? resolveTypingTier(p.bestWpm, p.levelOverride) : null;
                  const hasTags =
                    isCreator ||
                    p.role === "admin" ||
                    Boolean(p.isOg) ||
                    Boolean(tier) ||
                    Boolean(p.customTag);
                  return (
                    <Link
                      key={p.username}
                      href={`/u/${encodeURIComponent(p.username)}`}
                      className="flex flex-col gap-1 px-2 py-1.5 rounded-md hover:bg-[var(--bg)] transition-colors text-[0.76rem]"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="flex items-center gap-2 min-w-0">
                          <AvatarCell
                            entry={{ avatarUrl: p.avatarUrl, githubHandle: p.githubHandle }}
                          />
                          <span className="text-[var(--text)] truncate">{p.username}</span>
                        </span>
                        <span className="text-[0.68rem] text-[var(--sub)] tabular-nums shrink-0">
                          {p.isPrivate ? "private" : p.bestWpm > 0 ? `${p.bestWpm} wpm` : "—"}
                        </span>
                      </div>
                      {hasTags && (
                        <div className="flex flex-wrap items-center gap-1 pl-8">
                          {isCreator ? (
                            <UserTag icon="crown" label="Creator" size="sm" />
                          ) : p.role === "admin" ? (
                            <UserTag icon="shield" label="Admin" size="sm" />
                          ) : null}
                          {p.isOg && <UserTag icon="award" label="OG" size="sm" />}
                          {tier && (
                            <UserTag
                              icon={tier.icon}
                              label={tier.label}
                              size="sm"
                              rgb={p.isChampion}
                              title={
                                p.isChampion ? `#1 on leaderboard · ${tier.label}` : tier.label
                              }
                            />
                          )}
                          {p.customTag && (
                            <UserTag
                              icon={inferCustomTagIcon(p.customTag)}
                              label={p.customTag}
                              size="sm"
                            />
                          )}
                        </div>
                      )}
                    </Link>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Right main leaderboard panel */}
      <section className="flex flex-col gap-4 min-w-0">
        <div className="pb-3 flex flex-col gap-1.5">
          <h1 className="text-[1.75rem] sm:text-[2.1rem] font-normal tracking-tight text-[var(--text)]">
            {titleText}
          </h1>
          {!isWeekly && lang === "code" && (
            <p className="text-xs text-[var(--sub)]">
              Core programming languages only · switch filter for CLI, SQL, and config boards
            </p>
          )}
        </div>

        {/* 10-minute / admin leaderboard eligibility notice */}
        {!loading && eligibility && !eligibility.eligible && (
          <div className="rounded-xl bg-[var(--bg-alt)] px-5 py-3.5 text-center text-sm text-[var(--sub)]">
            {eligibility.excludedByAdmin ? (
              <span>Your account is currently excluded from leaderboards by an admin.</span>
            ) : (
              <>
                Your account must have 10 minutes typed to be placed on the leaderboard{" "}
                <span className="text-[var(--text)] tabular-nums">
                  ({formatMinutesLabel(eligibility.totalTimeSec)} / 10m 00s)
                </span>
              </>
            )}
          </div>
        )}
        {!loading && !user && (
          <div className="rounded-xl bg-[var(--bg-alt)] px-5 py-3 text-center text-xs text-[var(--sub)]">
            Sign in and log at least 10 minutes typed to qualify for the global leaderboard.
          </div>
        )}

        {/* Countdown + pagination controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void loadLeaderboard(true)}
            title="Click to refresh now"
            className="text-[0.84rem] text-[var(--sub)] hover:text-[var(--text)] transition-colors tabular-nums cursor-pointer"
          >
            Next update in: {countdown}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(1)}
              disabled={page <= 1}
              aria-label="Jump to first place"
              className="tc-mt-btn w-9 h-8 p-0 text-xs"
            >
              <Crown size={14} strokeWidth={1.85} className="fill-current" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
              className="tc-mt-btn w-9 h-8 p-0 text-xs"
            >
              <ChevronLeft size={15} strokeWidth={1.85} />
            </button>
            <span className="inline-flex items-center justify-center min-w-[54px] h-8 px-2.5 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] text-[0.8rem] tabular-nums">
              # {page}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              aria-label="Next page"
              className="tc-mt-btn w-9 h-8 p-0 text-xs"
            >
              <ChevronRight size={15} strokeWidth={1.85} />
            </button>
          </div>
        </div>

        {/* Zebra-striped Monkeytype table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[0.88rem] border-separate border-spacing-y-1">
            <thead>
              <tr className="text-[0.74rem] text-[var(--sub)]">
                <th className="py-2 pl-4 pr-2 font-normal text-center w-12">#</th>
                <th className="py-2 px-2 sm:px-3 font-normal">name</th>
                {isWeekly ? (
                  <>
                    <th className="py-2 px-2 sm:px-3 font-normal text-right">xp</th>
                    <th className="hidden sm:table-cell py-2 px-2 sm:px-3 font-normal text-right">tests</th>
                    <th className="py-2 px-2 sm:px-3 font-normal text-right">avg wpm</th>
                    <th className="py-2 px-2 sm:px-3 font-normal text-right">acc</th>
                  </>
                ) : (
                  <>
                    <th className="py-2 px-2 sm:px-3 font-normal text-right">wpm</th>
                    <th className="py-2 px-2 sm:px-3 font-normal text-right">acc</th>
                    <th className="hidden md:table-cell py-2 px-2 sm:px-3 font-normal text-right">raw</th>
                    <th className="hidden md:table-cell py-2 px-2 sm:px-3 font-normal text-right">consistency</th>
                  </>
                )}
                <th
                  className={`${
                    isWeekly ? "hidden md:table-cell" : "hidden sm:table-cell"
                  } py-2 pl-2 sm:pl-3 pr-4 font-normal text-right`}
                >
                  {isWeekly ? "last active" : "date"}
                </th>
              </tr>
            </thead>
            <tbody
              key={`${board}-${lang}-${subMode}-${page}-${loading ? "l" : "r"}`}
              className={!loading ? "tc-words-enter" : undefined}
            >
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-xs text-[var(--sub)]">
                    loading leaderboard...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-14 text-center text-xs text-[var(--sub)] bg-[var(--bg-alt)] rounded-xl"
                  >
                    {scope === "friends" && !user
                      ? "sign in to view your friends leaderboard."
                      : scope === "friends"
                      ? "no ranked runs from your friends yet. add friends from /friends or player profiles."
                      : "no ranked runs yet for this filter (accounts need 10 minutes typed to qualify)."}
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => renderRow(entry, idx))
              )}

              {!loading && myEntry && !myOnPage && (
                <>
                  <tr>
                    <td colSpan={7} className="pt-4 pb-1 px-4 text-[0.7rem] text-[var(--sub)]">
                      your rank
                    </td>
                  </tr>
                  {renderRow(myEntry, 0, true)}
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ScrollToTop />
      <ReplayModal resultId={activeReplayId} onClose={() => setActiveReplayId(null)} />
      <ReportModal
        open={Boolean(reportTarget)}
        targetType={isWeekly ? "user" : "result"}
        targetId={reportTarget?.id ?? ""}
        targetUsername={reportTarget?.username ?? ""}
        title={reportTarget ? `Report ${reportTarget.username}'s run` : "Report"}
        metadata={
          reportTarget
            ? {
                wpm: reportTarget.wpm,
                accuracy: reportTarget.accuracy,
                language: reportTarget.language,
                mode: reportTarget.mode,
                subMode: reportTarget.subMode,
                board,
              }
            : undefined
        }
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
