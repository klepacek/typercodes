"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Camera,
  Clock,
  Code2,
  Crown,
  Flame,
  GitBranch,
  Shield,
  Sparkles,
  Target,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import {
  computeAchievements,
  getTypingTier,
  isCreatorUsername,
  type AchievementItem,
} from "@/lib/gamification";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { useApp } from "./AppContext";
import type { LanguageId, PublicUser } from "@/lib/types";

interface ProfilePayload {
  profile: {
    username: string;
    role: string;
    bio: string;
    githubHandle: string;
    avatarUrl: string;
    customTag: string;
    createdAt: string;
  };
  stats: {
    totalTests: number;
    totalTimeSec: number;
    avgWpm: number;
    avgAcc: number;
    bestWpm: number;
    maxAccuracy: number;
    distinctLanguages: number;
    githubTests: number;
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

function AchievementIcon({ kind, className }: { kind: AchievementItem["icon"]; className?: string }) {
  switch (kind) {
    case "zap": return <Zap size={16} className={className} />;
    case "target": return <Target size={16} className={className} />;
    case "trophy": return <Trophy size={16} className={className} />;
    case "flame": return <Flame size={16} className={className} />;
    case "git": return <GitBranch size={16} className={className} />;
    case "clock": return <Clock size={16} className={className} />;
    case "crown": return <Crown size={16} className={className} />;
    case "award": return <Award size={16} className={className} />;
    case "sparkles": return <Sparkles size={16} className={className} />;
    default: return <Code2 size={16} className={className} />;
  }
}

export function ProfileView({ username }: { username: string }) {
  const router = useRouter();
  const { user, setUser } = useApp();
  const isOwner = Boolean(user && user.username.toLowerCase() === username.toLowerCase());

  const [data, setData] = useState<ProfilePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarOpen, setAvatarOpen] = useState(false);

  // Account self-service state
  const [manageOpen, setManageOpen] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [ghDraft, setGhDraft] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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
      .then((payload) => {
        setData(payload);
        setBioDraft(payload.profile.bio);
        setGhDraft(payload.profile.githubHandle);
      })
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

  const achievements = useMemo(() => {
    if (!data) return [];
    return computeAchievements({
      username: data.profile.username,
      totalTests: data.stats.totalTests,
      bestWpm: data.stats.bestWpm,
      maxAccuracy: data.stats.maxAccuracy ?? 0,
      totalTimeSec: data.stats.totalTimeSec,
      distinctLanguages: data.stats.distinctLanguages ?? data.personalBests.length,
      githubTests: data.stats.githubTests ?? 0,
    });
  }, [data]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/profile/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bio: bioDraft, githubHandle: ghDraft }),
    });
    const j = (await res.json().catch(() => ({}))) as { user?: PublicUser; error?: string };
    if (!res.ok || !j.user) {
      setMsg({ kind: "err", text: j.error || "Could not update profile." });
      return;
    }
    setUser(j.user);
    setData((prev) =>
      prev
        ? { ...prev, profile: { ...prev.profile, bio: j.user!.bio, githubHandle: j.user!.githubHandle } }
        : prev
    );
    setMsg({ kind: "ok", text: "Profile updated." });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setMsg({ kind: "err", text: j.error || "Could not change password." });
      return;
    }
    setCurPw("");
    setNewPw("");
    setMsg({ kind: "ok", text: "Password updated." });
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/profile/me", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: delPw }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setMsg({ kind: "err", text: j.error || "Could not delete account." });
      return;
    }
    setUser(null);
    router.push("/");
    router.refresh();
  };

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

  const isCreator = isCreatorUsername(data.profile.username);
  const tier = getTypingTier(data.stats.bestWpm);
  const nextTierPct = tier.nextWpm
    ? Math.min(100, Math.max(0, ((data.stats.bestWpm - tier.minWpm) / (tier.nextWpm - tier.minWpm)) * 100))
    : 100;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const avatarSrc =
    data.profile.avatarUrl ||
    (data.profile.githubHandle
      ? `https://github.com/${encodeURIComponent(data.profile.githubHandle)}.png?size=160`
      : "");

  const joined = new Date(data.profile.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="w-full max-w-[1000px] mx-auto py-8 flex flex-col gap-7">
      {/* Header card — custom gold Creator hero for vojtikk */}
      <div
        className={`relative rounded-2xl overflow-hidden p-6 flex flex-col gap-5 ${
          isCreator
            ? "bg-[var(--bg-alt)] border border-[var(--main)]/45 shadow-[0_0_40px_rgba(226,183,20,0.08)]"
            : "bg-[var(--bg-alt)]"
        }`}
      >
        {isCreator && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle at top left, rgba(226,183,20,0.45), transparent 52%), linear-gradient(to right, rgba(226,183,20,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,183,20,0.08) 1px, transparent 1px)",
              backgroundSize: "100% 100%, 28px 28px, 28px 28px",
            }}
          />
        )}

        {isCreator && (
          <div className="relative z-10 flex items-center gap-2 text-[0.72rem] text-[var(--main)] tracking-wide">
            <Crown size={14} className="fill-current" />
            <span>Creator &amp; Founder of typer.codes</span>
          </div>
        )}

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            {/* Avatar with optional owner crop/upload trigger */}
            <div className="relative shrink-0 group">
              <div
                className={`w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg)] ${
                  isCreator
                    ? "ring-2 ring-[var(--main)] shadow-[0_0_24px_rgba(226,183,20,0.3)]"
                    : "ring-2 ring-[var(--sub-alt)]"
                }`}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={`${data.profile.username}'s avatar`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={30} className="text-[var(--sub)]" />
                )}
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  aria-label="Upload profile picture"
                  title="Upload & crop profile picture"
                  className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 focus:opacity-100 flex flex-col items-center justify-center gap-0.5 text-[0.65rem] text-white transition-opacity cursor-pointer"
                >
                  <Camera size={16} />
                  <span>edit</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-medium text-[var(--text)] truncate">
                  {data.profile.username}
                </h1>
                {isCreator && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--main)] text-[var(--bg)] text-[0.68rem] font-bold">
                    <Crown size={11} className="fill-current" />
                    creator
                  </span>
                )}
                {data.profile.role === "admin" && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--main)]/15 text-[var(--main)] border border-[var(--main)]/35 text-[0.68rem]">
                    <Shield size={11} />
                    admin
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.68rem] font-medium border"
                  style={{
                    backgroundColor: tier.bg,
                    color: tier.text,
                    borderColor: tier.border,
                  }}
                >
                  <Zap size={10} />
                  {tier.label}
                </span>
                {data.profile.customTag && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--bg)] text-[var(--text)] border border-[var(--sub-alt)] text-[0.68rem]">
                    {data.profile.customTag}
                  </span>
                )}
              </div>

              {data.profile.bio ? (
                <p className="text-xs text-[var(--text)]/85 max-w-md">{data.profile.bio}</p>
              ) : isCreator ? (
                <p className="text-xs text-[var(--text)]/80 max-w-md">
                  Building typer.codes — a minimal, zero-hardcoded typing platform for developers.
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--sub)]">
                <span className="flex items-center gap-1.5">
                  <Calendar size={12} />
                  joined {joined}
                </span>
                {data.profile.githubHandle && (
                  <a
                    href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--main)] transition-colors"
                  >
                    github.com/{data.profile.githubHandle}
                  </a>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageOpen((v) => !v);
                      setMsg(null);
                    }}
                    className="text-[var(--main)] hover:underline cursor-pointer"
                  >
                    {manageOpen ? "close settings" : "edit profile & security"}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 text-sm shrink-0">
            <div>
              <div className="text-[0.7rem] text-[var(--sub)]">tests</div>
              <div className="text-xl text-[var(--text)] tabular-nums">{data.stats.totalTests}</div>
            </div>
            <div>
              <div className="text-[0.7rem] text-[var(--sub)]">best wpm</div>
              <div className="text-xl text-[var(--main)] tabular-nums">
                {Math.round(data.stats.bestWpm)}
              </div>
            </div>
            <div>
              <div className="text-[0.7rem] text-[var(--sub)]">avg acc</div>
              <div className="text-xl text-[var(--text)] tabular-nums">
                {data.stats.avgAcc.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[0.7rem] text-[var(--sub)]">time typing</div>
              <div className="text-xl text-[var(--text)] tabular-nums">
                {formatDuration(data.stats.totalTimeSec)}
              </div>
            </div>
          </div>
        </div>

        {/* Typing Level Progress Bar */}
        <div className="relative z-10 flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-[0.7rem] text-[var(--sub)]">
            <span>
              typing rank:{" "}
              <span style={{ color: tier.text }} className="font-medium">
                {tier.label}
              </span>
            </span>
            <span className="tabular-nums">
              {tier.nextWpm
                ? `${Math.round(data.stats.bestWpm)} / ${tier.nextWpm} wpm to next rank`
                : "max rank reached"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${nextTierPct}%`, backgroundColor: tier.text }}
            />
          </div>
        </div>

        {/* Account self-service panel */}
        {isOwner && manageOpen && (
          <div className="relative z-10 pt-5 border-t border-[var(--bg)] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-2.5">
              <div className="text-[var(--main)] font-medium">profile details</div>
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2 justify-center"
              >
                <Camera size={13} />
                <span>upload / crop avatar</span>
              </button>
              <input
                type="text"
                value={ghDraft}
                onChange={(e) => setGhDraft(e.target.value)}
                placeholder="github username"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <textarea
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                rows={2}
                maxLength={220}
                placeholder="short bio"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2">
                save profile
              </button>
            </form>

            <form onSubmit={handleChangePassword} className="flex flex-col gap-2.5">
              <div className="text-[var(--main)] font-medium">change password</div>
              <input
                type="password"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                placeholder="current password"
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="new password (min 8 chars)"
                minLength={8}
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button type="submit" className="tc-btn-subtle bg-[var(--bg)] text-xs py-2">
                update password
              </button>
            </form>

            <form onSubmit={handleDeleteAccount} className="flex flex-col gap-2.5">
              <div className="text-[var(--error)] font-medium">delete account</div>
              <p className="text-[var(--sub)] leading-relaxed">
                Permanently removes your account and signs out all sessions.
              </p>
              <input
                type="password"
                value={delPw}
                onChange={(e) => setDelPw(e.target.value)}
                placeholder="confirm password"
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button
                type="submit"
                className="py-2 px-3 rounded-lg bg-[var(--error)]/20 text-[var(--error)] hover:bg-[var(--error)]/30 transition-colors cursor-pointer"
              >
                delete my account
              </button>
            </form>

            {msg && (
              <div
                className={`md:col-span-3 text-xs ${
                  msg.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                }`}
              >
                {msg.text}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Achievements */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--sub)]">
            <Award size={14} className="text-[var(--main)]" />
            <span>achievements</span>
          </div>
          <span className="text-[var(--text)] tabular-nums">
            {unlockedCount} / {achievements.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {achievements.map((ach) => {
            const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
            const rarityColor =
              ach.rarity === "legendary"
                ? "#e2b714"
                : ach.rarity === "epic"
                ? "#c4b5fd"
                : ach.rarity === "rare"
                ? "#7dd3fc"
                : "var(--text)";

            return (
              <div
                key={ach.id}
                className={`rounded-lg bg-[var(--bg)] p-3 flex items-start gap-3 border transition-opacity ${
                  ach.unlocked
                    ? "border-[var(--sub-alt)] opacity-100"
                    : "border-transparent opacity-50"
                }`}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[var(--bg-alt)]"
                  style={{ color: ach.unlocked ? rarityColor : "var(--sub)" }}
                >
                  <AchievementIcon kind={ach.icon} />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-medium truncate"
                      style={{ color: ach.unlocked ? rarityColor : "var(--sub)" }}
                    >
                      {ach.title}
                    </span>
                    <span className="text-[0.62rem] uppercase tracking-wider text-[var(--sub)] shrink-0">
                      {ach.rarity}
                    </span>
                  </div>
                  <p className="text-[0.68rem] text-[var(--sub)] leading-snug">
                    {ach.description}
                  </p>
                  {!ach.unlocked && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="flex-1 h-1 rounded-full bg-[var(--bg-alt)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--sub)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[0.62rem] text-[var(--sub)] tabular-nums">
                        {ach.progress}/{ach.target}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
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
                    <span className="text-lg font-medium text-[var(--main)] tabular-nums">
                      {Math.round(pb.wpm)}
                    </span>
                    <span className="text-[0.7rem] text-[var(--sub)] tabular-nums">
                      {Math.round(pb.accuracy)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lifetime Syntax DNA */}
      {data.weakSymbols.length > 0 && (
        <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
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
                  <td className="py-2.5 px-4 font-medium text-[var(--main)] tabular-nums">
                    {Math.round(t.wpm)}
                    {t.isFlagged && (
                      <span className="ml-1.5 text-[0.65rem] text-[var(--error)]">flagged</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--sub)] tabular-nums">
                    {Math.round(t.rawWpm)}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--text)] tabular-nums">
                    {t.accuracy.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-4 text-[var(--sub)] tabular-nums">
                    {Math.round(t.consistency)}%
                  </td>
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

      {isOwner && (
        <AvatarCropperModal
          open={avatarOpen}
          currentAvatarUrl={data.profile.avatarUrl}
          onClose={() => setAvatarOpen(false)}
          onSaved={(nextAvatarUrl) => {
            setData((prev) =>
              prev ? { ...prev, profile: { ...prev.profile, avatarUrl: nextAvatarUrl } } : prev
            );
          }}
        />
      )}
    </div>
  );
}
