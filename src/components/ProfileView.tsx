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
  Target,
  Terminal,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import {
  computeAchievements,
  inferCustomTagIcon,
  isCreatorUsername,
  resolveTypingTier,
  type AchievementItem,
} from "@/lib/gamification";
import { UserTag } from "./UserTag";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { useApp } from "./AppContext";
import { safeJson } from "@/lib/http";
import type { LanguageId, PublicUser } from "@/lib/types";

interface ProfilePayload {
  profile: {
    username: string;
    role: string;
    bio: string;
    githubHandle: string;
    avatarUrl: string;
    customTag: string;
    levelOverride?: string;
    grantedAchievements?: string[];
    revokedAchievements?: string[];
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

function AchievementIcon({ kind }: { kind: AchievementItem["icon"] }) {
  const props = { size: 15, strokeWidth: 1.75 };
  switch (kind) {
    case "zap": return <Zap {...props} />;
    case "target": return <Target {...props} />;
    case "trophy": return <Trophy {...props} />;
    case "flame": return <Flame {...props} />;
    case "git": return <GitBranch {...props} />;
    case "clock": return <Clock {...props} />;
    case "crown": return <Crown {...props} />;
    case "award": return <Award {...props} />;
    case "terminal": return <Terminal {...props} />;
    default: return <Code2 {...props} />;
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

  const [manageOpen, setManageOpen] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [ghDraft, setGhDraft] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [shared, setShared] = useState(false);

  const handleShareProfile = async () => {
    if (!data) return;
    const url = `${window.location.origin}/u/${encodeURIComponent(data.profile.username)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/profile/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const j = await safeJson<{ error?: string }>(res, {});
          throw new Error(j.error || "Profile not found");
        }
        const payload = await safeJson<ProfilePayload | null>(res, null);
        if (!payload) throw new Error("Could not load profile");
        return payload;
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
      grantedIds: data.profile.grantedAchievements ?? [],
      revokedIds: data.profile.revokedAchievements ?? [],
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
    const j = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
    if (!res.ok || !j.user) {
      setMsg({ kind: "err", text: j.error || "Could not update profile" });
      return;
    }
    setUser(j.user);
    setData((prev) =>
      prev
        ? { ...prev, profile: { ...prev.profile, bio: j.user!.bio, githubHandle: j.user!.githubHandle } }
        : prev
    );
    setMsg({ kind: "ok", text: "Profile updated" });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const j = await safeJson<{ error?: string }>(res, {});
    if (!res.ok) {
      setMsg({ kind: "err", text: j.error || "Could not change password" });
      return;
    }
    setCurPw("");
    setNewPw("");
    setMsg({ kind: "ok", text: "Password updated" });
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/profile/me", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: delPw }),
    });
    const j = await safeJson<{ error?: string }>(res, {});
    if (!res.ok) {
      setMsg({ kind: "err", text: j.error || "Could not delete account" });
      return;
    }
    setUser(null);
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">loading profile</div>;
  }
  if (error || !data) {
    return (
      <div className="py-16 text-center text-sm text-[var(--error)]">
        {error || "user not found"}
      </div>
    );
  }

  const isCreator = isCreatorUsername(data.profile.username);
  const tier = resolveTypingTier(data.stats.bestWpm, data.profile.levelOverride);
  const nextTierPct = tier.nextWpm
    ? Math.min(100, Math.max(0, ((data.stats.bestWpm - tier.minWpm) / (tier.nextWpm - tier.minWpm)) * 100))
    : 100;
  const barColor =
    tier.tone === "accent"
      ? "var(--main)"
      : tier.tone === "text"
      ? "var(--text)"
      : "var(--sub)";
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
    <div className="w-full max-w-[1000px] mx-auto py-8 flex flex-col gap-6">
      {/* Header card — flat, theme-native, quiet top hairline for creator */}
      <div
        className={`rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-6 ${
          isCreator ? "border-t-2 border-[var(--main)]" : ""
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <div className="relative shrink-0 group">
              <div
                className={`w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg)] border ${
                  isCreator ? "border-[var(--main)]" : "border-[var(--sub-alt)]"
                }`}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={`${data.profile.username} avatar`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={28} strokeWidth={1.75} className="text-[var(--sub)]" />
                )}
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  aria-label="Upload profile picture"
                  title="Upload and crop avatar"
                  className="absolute inset-0 rounded-full bg-black/65 opacity-0 group-hover:opacity-100 focus:opacity-100 flex flex-col items-center justify-center gap-1 text-[0.68rem] text-[var(--text)] transition-opacity cursor-pointer"
                >
                  <Camera size={16} strokeWidth={1.75} />
                  <span>edit</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-medium text-[var(--text)] truncate">
                  {data.profile.username}
                </h1>

                {isCreator ? (
                  <UserTag icon="crown" label="Creator" size="md" />
                ) : data.profile.role === "admin" ? (
                  <UserTag icon="shield" label="Admin" size="md" />
                ) : null}

                <UserTag icon={tier.icon} label={tier.label} size="md" />

                {data.profile.customTag && (
                  <UserTag
                    icon={inferCustomTagIcon(data.profile.customTag)}
                    label={data.profile.customTag}
                    size="md"
                  />
                )}
              </div>

              {data.profile.bio ? (
                <p className="text-xs text-[var(--text)]/85 max-w-md leading-relaxed">
                  {data.profile.bio}
                </p>
              ) : isCreator ? (
                <p className="text-xs text-[var(--sub)] max-w-md leading-relaxed">
                  founder of typer.codes
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--sub)]">
                <span className="flex items-center gap-1.5">
                  <Calendar size={12} strokeWidth={1.75} />
                  joined {joined}
                </span>
                {data.profile.githubHandle && (
                  <a
                    href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text)] transition-colors"
                  >
                    github.com/{data.profile.githubHandle}
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleShareProfile}
                  className="hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  {shared ? "link copied" : "share profile"}
                </button>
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm shrink-0">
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

        {/* Typing rank progress bar — theme-native neutral + accent */}
        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--bg)]">
          <div className="flex items-center justify-between text-[0.72rem] text-[var(--sub)]">
            <span>
              rank:{" "}
              <span className={tier.tone === "accent" ? "text-[var(--main)]" : tier.tone === "text" ? "text-[var(--text)]" : "text-[var(--sub)]"}>
                {tier.label}
              </span>
              {data.profile.levelOverride && (
                <span className="ml-2 text-[0.68rem] text-[var(--sub)]">(assigned)</span>
              )}
            </span>
            <span className="tabular-nums">
              {tier.nextWpm && !data.profile.levelOverride
                ? `${Math.round(data.stats.bestWpm)} / ${tier.nextWpm} wpm`
                : tier.nextWpm
                ? `min ${tier.minWpm} wpm tier`
                : "max rank"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${data.profile.levelOverride ? 100 : nextTierPct}%`,
                backgroundColor: barColor,
              }}
            />
          </div>
        </div>

        {/* Account self-service panel */}
        {isOwner && manageOpen && (
          <div className="pt-5 border-t border-[var(--bg)] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-2.5">
              <div className="text-[var(--text)] font-medium">profile details</div>
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2 justify-center"
              >
                <Camera size={14} strokeWidth={1.75} />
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
              <div className="text-[var(--text)] font-medium">change password</div>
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
                className="py-2 px-3 rounded-lg bg-[var(--bg)] text-[var(--error)] border border-[var(--error)]/30 hover:bg-[var(--error)] hover:text-white transition-colors cursor-pointer"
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

      {/* Achievements — flat, monochrome neutrals + main accent for legendary/creator */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--sub)]">
            <Award size={14} strokeWidth={1.75} />
            <span>achievements</span>
          </div>
          <span className="text-[var(--sub)] tabular-nums">
            {unlockedCount} / {achievements.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {achievements.map((ach) => {
            const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
            const isAccent = ach.unlocked && (ach.id === "creator" || ach.rarity === "legendary");

            return (
              <div
                key={ach.id}
                className={`rounded-lg bg-[var(--bg)] p-3 flex items-start gap-3 border transition-opacity ${
                  ach.unlocked
                    ? isAccent
                      ? "border-[var(--main)]/40 opacity-100"
                      : "border-[var(--sub-alt)] opacity-100"
                    : "border-transparent opacity-50"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-[var(--bg-alt)] ${
                    !ach.unlocked
                      ? "text-[var(--sub)]"
                      : isAccent
                      ? "text-[var(--main)]"
                      : "text-[var(--text)]"
                  }`}
                >
                  <AchievementIcon kind={ach.icon} />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-medium truncate ${
                        !ach.unlocked
                          ? "text-[var(--sub)]"
                          : isAccent
                          ? "text-[var(--main)]"
                          : "text-[var(--text)]"
                      }`}
                    >
                      {ach.title}
                    </span>
                    <span className="text-[0.65rem] text-[var(--sub)] shrink-0">
                      {ach.source === "granted" ? "granted" : ach.rarity}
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
                      <span className="text-[0.64rem] text-[var(--sub)] tabular-nums">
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
            <Flame size={14} strokeWidth={1.75} />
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
                  className="aspect-square rounded-sm transition-opacity hover:opacity-100"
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
            <Trophy size={14} strokeWidth={1.75} />
            <span>personal bests by language</span>
          </div>
          {data.personalBests.length === 0 ? (
            <div className="text-xs text-[var(--sub)] py-4">no tests recorded yet</div>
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
          <div className="text-xs text-[var(--sub)]">syntax dna — symbols needing practice</div>
          <div className="flex flex-wrap gap-2">
            {data.weakSymbols.map((s) => (
              <div
                key={s.symbol}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-xs flex items-center gap-2.5 tabular-nums"
              >
                <span className="text-[var(--main)] font-medium">{s.symbol}</span>
                <span className={s.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--text)]"}>
                  {Math.round(s.accuracy)}%
                </span>
                <span className="text-[var(--sub)]">{s.attempts}</span>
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
                  no runs saved yet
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
