"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Camera,
  Clock,
  Code2,
  Crown,
  Flame,
  GitBranch,
  Lock,
  Target,
  Terminal,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import {
  computeAchievements,
  isCreatorUsername,
  resolveTypingTier,
  type AchievementItem,
} from "@/lib/gamification";
import { UserTag } from "./UserTag";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { useApp } from "./AppContext";
import { safeJson } from "@/lib/http";
import { DEFAULT_PROFILE_PRIVACY, type LanguageId, type ProfilePrivacy, type PublicUser } from "@/lib/types";

interface ProfilePayload {
  privateProfile?: boolean;
  visibility?: {
    showStats: boolean;
    showActivity: boolean;
    showAchievements: boolean;
    showGithub: boolean;
  };
  privacy?: ProfilePrivacy;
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

type AchievementFilter = "all" | "unlocked" | "locked";

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `${hrs}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m ${totalSec % 60}s`;
  return `${totalSec}s`;
}

function AchievementIcon({ kind }: { kind: AchievementItem["icon"] }) {
  const props = { size: 16, strokeWidth: 1.5 };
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

  const [achFilter, setAchFilter] = useState<AchievementFilter>("all");
  const [manageOpen, setManageOpen] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [ghDraft, setGhDraft] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [privacyDraft, setPrivacyDraft] = useState<ProfilePrivacy>(DEFAULT_PROFILE_PRIVACY);
  const [privacySaving, setPrivacySaving] = useState(false);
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
        if (payload.privacy) setPrivacyDraft(payload.privacy);
        else if (user?.privacy && user.username.toLowerCase() === payload.profile.username.toLowerCase()) {
          setPrivacyDraft(user.privacy);
        }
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

  const activeDaysCount = useMemo(
    () => heatmapDays.filter((d) => d.count > 0).length,
    [heatmapDays]
  );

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

  const visibleAchievements = useMemo(() => {
    const filtered =
      achFilter === "unlocked"
        ? achievements.filter((a) => a.unlocked)
        : achFilter === "locked"
        ? achievements.filter((a) => !a.unlocked)
        : achievements;
    return [...filtered].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [achievements, achFilter]);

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

  const handleTogglePrivacy = async (key: keyof ProfilePrivacy) => {
    const next = { ...privacyDraft, [key]: !privacyDraft[key] };
    setPrivacyDraft(next);
    setPrivacySaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privacy: next }),
      });
      const j = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !j.user) {
        setPrivacyDraft(privacyDraft);
        setMsg({ kind: "err", text: j.error || "Could not update privacy settings" });
        return;
      }
      setUser(j.user);
      setData((prev) => (prev ? { ...prev, privacy: j.user!.privacy } : prev));
      setMsg({ kind: "ok", text: "Privacy updated" });
    } finally {
      setPrivacySaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">Loading profile</div>;
  }
  if (error || !data) {
    return (
      <div className="py-16 text-center text-sm text-[var(--error)]">
        {error || "User not found"}
      </div>
    );
  }

  const vis = data.visibility ?? {
    showStats: true,
    showActivity: true,
    showAchievements: true,
    showGithub: true,
  };

  if (data.privateProfile) {
    return (
      <div className="w-full max-w-[680px] mx-auto py-12">
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-10 flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[var(--bg)] border border-[var(--sub-alt)]/70 flex items-center justify-center overflow-hidden">
            {data.profile.avatarUrl ? (
              <img src={data.profile.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <Lock size={22} className="text-[var(--sub)]" />
            )}
          </div>
          <h1 className="text-xl font-medium text-[var(--text)]">{data.profile.username}</h1>
          <p className="text-xs text-[var(--sub)] flex items-center gap-1.5">
            <Lock size={13} />
            <span>This profile is private.</span>
          </p>
        </section>
      </div>
    );
  }

  const isCreator = isCreatorUsername(data.profile.username);
  const hasRoleTag = isCreator || data.profile.role === "admin";
  const tier = resolveTypingTier(data.stats.bestWpm, data.profile.levelOverride);
  const nextTierRatio = tier.nextWpm
    ? Math.min(1, Math.max(0, (data.stats.bestWpm - tier.minWpm) / (tier.nextWpm - tier.minWpm)))
    : 1;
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

  const sortedBests = [...data.personalBests].sort((a, b) => b.wpm - a.wpm).slice(0, 6);

  return (
    <div className="w-full max-w-[1040px] mx-auto py-8 flex flex-col gap-8">
      {/* Header panel */}
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <div className="relative shrink-0 group">
              <div className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg)] border border-[var(--sub-alt)]/70">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={`${data.profile.username} avatar`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={24} strokeWidth={1.5} className="text-[var(--sub)]" />
                )}
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  aria-label="Upload profile picture"
                  title="Upload and crop avatar"
                  className="absolute inset-0 rounded-full bg-black/65 opacity-0 group-hover:opacity-100 focus:opacity-100 flex flex-col items-center justify-center gap-1 text-xs text-[var(--text)] transition-opacity duration-150 cursor-pointer"
                >
                  <Camera size={16} strokeWidth={1.5} />
                  <span>Edit</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-medium text-[var(--text)] tracking-[-0.01em] truncate">
                  {data.profile.username}
                </h1>

                {isCreator ? (
                  <UserTag icon="crown" label="Creator" size="md" />
                ) : data.profile.role === "admin" ? (
                  <UserTag icon="shield" label="Admin" size="md" />
                ) : (
                  <UserTag icon={tier.icon} label={tier.label} size="md" />
                )}

                {hasRoleTag && (
                  <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-xs text-[var(--text)] leading-none">
                    {tier.label}
                  </span>
                )}

                {data.profile.customTag && (
                  <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-xs text-[var(--sub)] leading-none">
                    {data.profile.customTag}
                  </span>
                )}
              </div>

              {data.profile.bio ? (
                <p className="text-sm text-[var(--text)]/85 max-w-md leading-relaxed">
                  {data.profile.bio}
                </p>
              ) : isCreator ? (
                <p className="text-sm text-[var(--sub)] max-w-md leading-relaxed">
                  Founder of typer.codes
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--sub)]">
                <span>Joined {joined}</span>
                {data.profile.githubHandle && (
                  <a
                    href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text)] transition-colors duration-150"
                  >
                    github.com/{data.profile.githubHandle}
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleShareProfile}
                  className="hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
                >
                  {shared ? "Link copied" : "Share"}
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageOpen((v) => !v);
                      setMsg(null);
                    }}
                    className="text-[var(--text)] hover:text-[var(--main)] transition-colors duration-150 cursor-pointer"
                  >
                    {manageOpen ? "Close settings" : "Edit profile"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {vis.showStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 shrink-0">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">Best wpm</span>
                <span className="text-2xl font-medium text-[var(--main)] tabular-nums leading-none">
                  {Math.round(data.stats.bestWpm)}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">Tests</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {data.stats.totalTests}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">Avg acc</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {data.stats.avgAcc.toFixed(1)}%
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">Time typing</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {formatDuration(data.stats.totalTimeSec)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Rank progress bar */}
        {vis.showStats && (
        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--bg)]">
          <div className="flex items-center justify-between text-xs text-[var(--sub)]">
            <span>
              Rank: <span className="text-[var(--text)]">{tier.label}</span>
              {data.profile.levelOverride && <span className="ml-2">(assigned)</span>}
            </span>
            <span className="tabular-nums">
              {tier.nextWpm && !data.profile.levelOverride
                ? `${Math.round(data.stats.bestWpm)} / ${tier.nextWpm} wpm`
                : tier.nextWpm
                ? `${tier.minWpm} wpm tier`
                : "Max rank"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
            <div
              className="h-full w-full origin-left rounded-full bg-[var(--main)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `scaleX(${data.profile.levelOverride ? 1 : nextTierRatio})`,
              }}
            />
          </div>
        </div>
        )}

        {/* Account self-service panel */}
        {isOwner && manageOpen && (
          <div className="pt-6 border-t border-[var(--bg)] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-3">
              <div className="text-sm font-medium text-[var(--text)]">Profile details</div>
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                className="tc-mt-btn bg-[var(--bg)] border border-[var(--sub-alt)]/60 text-xs py-2 justify-center"
              >
                <Camera size={16} strokeWidth={1.5} />
                <span>Upload avatar</span>
              </button>
              <input
                type="text"
                value={ghDraft}
                onChange={(e) => setGhDraft(e.target.value)}
                placeholder="GitHub username"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <textarea
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                rows={2}
                maxLength={220}
                placeholder="Short bio"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2">
                Save profile
              </button>
            </form>

            <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
              <div className="text-sm font-medium text-[var(--text)]">Change password</div>
              <input
                type="password"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                placeholder="Current password"
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="New password (min 8 chars)"
                minLength={8}
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button type="submit" className="tc-btn-subtle bg-[var(--bg)] text-xs py-2">
                Update password
              </button>
            </form>

            <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3">
              <div className="text-sm font-medium text-[var(--error)]">Delete account</div>
              <p className="text-[var(--sub)] leading-relaxed">
                Permanently removes your account and signs out all sessions.
              </p>
              <input
                type="password"
                value={delPw}
                onChange={(e) => setDelPw(e.target.value)}
                placeholder="Confirm password"
                required
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button
                type="submit"
                className="py-2 px-3 rounded-lg bg-[var(--bg)] text-[var(--error)] border border-[var(--error)]/30 hover:bg-[var(--error)] hover:text-white transition-colors duration-150 cursor-pointer"
              >
                Delete my account
              </button>
            </form>

            <div className="md:col-span-3 pt-4 border-t border-[var(--bg)] flex flex-col gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
                <Lock size={14} className="text-[var(--sub)]" />
                <span>Privacy settings</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: "isPrivate", label: "Private profile", desc: "Hide your profile from others" },
                    { key: "showStats", label: "Show stats & bests", desc: "Display WPM, rank & PBs" },
                    { key: "showActivity", label: "Show activity & runs", desc: "Display heatmap & recent runs" },
                    { key: "showAchievements", label: "Show achievements", desc: "Display unlocked badges" },
                    { key: "showGithub", label: "Show GitHub handle", desc: "Link your GitHub account" },
                    { key: "showOnLeaderboard", label: "Appear on leaderboards", desc: "Include your scores publicly" },
                  ] as Array<{ key: keyof ProfilePrivacy; label: string; desc: string }>
                ).map((item) => {
                  const active = privacyDraft[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={privacySaving}
                      onClick={() => void handleTogglePrivacy(item.key)}
                      className={`rounded-lg px-3.5 py-2.5 text-left flex items-center justify-between gap-3 border cursor-pointer transition-colors ${
                        active
                          ? "bg-[var(--bg)] border-[var(--main)]/45 text-[var(--text)]"
                          : "bg-[var(--bg)] border-transparent text-[var(--sub)]"
                      }`}
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-xs font-medium truncate">{item.label}</span>
                        <span className="text-[0.68rem] text-[var(--sub)] truncate">{item.desc}</span>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded text-[0.65rem] font-medium ${
                          active
                            ? "bg-[var(--main)] text-[var(--bg)]"
                            : "bg-[var(--bg-alt)] text-[var(--sub)]"
                        }`}
                      >
                        {active ? "on" : "off"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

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
      </section>

      {/* Primary visual moment: Activity calendar & Personal bests */}
      {(vis.showActivity || vis.showStats) && (
      <section className={`grid grid-cols-1 ${vis.showActivity && vis.showStats ? "md:grid-cols-[1.35fr_1fr]" : ""} gap-6`}>
        {vis.showActivity && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-medium text-[var(--text)]">Activity</h2>
            <span className="text-xs text-[var(--sub)] tabular-nums">
              {activeDaysCount} active {activeDaysCount === 1 ? "day" : "days"} · 12 weeks
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[320px]">
              {heatmapDays.map((day) => {
                const opacity =
                  day.count === 0 ? 0.14 : day.count <= 2 ? 0.4 : day.count <= 5 ? 0.7 : 1;
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.count} test${day.count === 1 ? "" : "s"}`}
                    className="aspect-square min-w-[14px] rounded-[4px] transition-opacity duration-150 hover:opacity-100"
                    style={{
                      backgroundColor: day.count === 0 ? "var(--sub)" : "var(--main)",
                      opacity,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 text-xs text-[var(--sub)]">
            <span>Less</span>
            <div className="flex items-center gap-1">
              {[0.14, 0.4, 0.7, 1].map((op, i) => (
                <span
                  key={i}
                  className="w-3 h-3 rounded-[4px]"
                  style={{
                    backgroundColor: i === 0 ? "var(--sub)" : "var(--main)",
                    opacity: op,
                  }}
                />
              ))}
            </div>
            <span>More</span>
          </div>
        </div>
        )}

        {vis.showStats && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-medium text-[var(--text)]">Personal bests</h2>
            <span className="text-xs text-[var(--sub)] tabular-nums">
              {data.personalBests.length} {data.personalBests.length === 1 ? "language" : "languages"}
            </span>
          </div>

          {sortedBests.length === 0 ? (
            <p className="text-xs text-[var(--sub)] py-4">No tests recorded yet</p>
          ) : (
            <div className="flex flex-col divide-y divide-[var(--bg)]">
              {sortedBests.map((pb, idx) => (
                <div
                  key={pb.language}
                  className="py-2 flex items-center justify-between gap-4 text-sm"
                >
                  <span className="text-[var(--text)] truncate">
                    {LANGUAGE_MAP[pb.language]?.name || pb.language}
                  </span>
                  <div className="flex items-baseline gap-4 shrink-0 tabular-nums">
                    <span
                      className={`font-medium ${
                        idx === 0 ? "text-[var(--main)]" : "text-[var(--text)]"
                      }`}
                    >
                      {Math.round(pb.wpm)} wpm
                    </span>
                    <span className="w-12 text-right text-xs text-[var(--sub)]">
                      {pb.accuracy.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </section>
      )}

      {/* Signature detail: Weak code symbol keycaps */}
      {vis.showStats && data.weakSymbols.length > 0 && (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-medium text-[var(--text)]">Weak symbols</h2>
            <span className="text-xs text-[var(--sub)]">Accuracy and mean latency</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.weakSymbols.map((s) => (
              <div
                key={s.symbol}
                className="px-3 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--sub-alt)]/60 text-xs flex items-center gap-3 tabular-nums"
              >
                <span className="text-[var(--text)] font-medium">{s.symbol}</span>
                <span className={s.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                  {Math.round(s.accuracy)}%
                </span>
                <span className="text-[var(--sub)]">{s.avgLatencyMs}ms</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Achievements */}
      {vis.showAchievements && (
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="text-sm font-medium text-[var(--text)]">Achievements</h2>
            <span className="text-xs text-[var(--sub)] tabular-nums">
              {unlockedCount} / {achievements.length} unlocked
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[var(--bg)] p-1 text-xs">
            {(["all", "unlocked", "locked"] as AchievementFilter[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAchFilter(opt)}
                className={`px-3 py-1 rounded-[6px] capitalize transition-colors duration-150 cursor-pointer ${
                  achFilter === opt
                    ? "bg-[var(--bg-alt)] text-[var(--text)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {visibleAchievements.length === 0 ? (
          <p className="text-xs text-[var(--sub)] py-4">No achievements in this filter</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleAchievements.map((ach) => {
              const ratio = Math.min(1, Math.max(0, ach.progress / Math.max(1, ach.target)));
              const isCreatorBadge = ach.unlocked && ach.id === "creator";

              return (
                <div
                  key={ach.id}
                  className={`rounded-lg bg-[var(--bg)] p-4 flex items-start gap-3 border transition-opacity duration-150 ${
                    ach.unlocked
                      ? isCreatorBadge
                        ? "border-[var(--main)]/40 opacity-100"
                        : "border-[var(--sub-alt)]/70 opacity-100"
                      : "border-transparent opacity-60"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-[6px] flex items-center justify-center shrink-0 bg-[var(--bg-alt)] ${
                      !ach.unlocked
                        ? "text-[var(--sub)]"
                        : isCreatorBadge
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
                            : isCreatorBadge
                            ? "text-[var(--main)]"
                            : "text-[var(--text)]"
                        }`}
                      >
                        {ach.title}
                      </span>
                      <span className="text-xs text-[var(--sub)] shrink-0 tabular-nums">
                        {ach.source === "granted"
                          ? "Granted"
                          : ach.unlocked
                          ? "Done"
                          : `${ach.progress}/${ach.target}`}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--sub)] leading-snug">{ach.description}</p>
                    {!ach.unlocked && (
                      <div className="w-full h-1 rounded-full bg-[var(--bg-alt)] overflow-hidden mt-1">
                        <div
                          className="h-full w-full origin-left rounded-full bg-[var(--sub)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{ transform: `scaleX(${ratio})` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Recent runs */}
      {vis.showActivity && (
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-x-auto">
        <div className="px-6 pt-5 pb-3 flex items-baseline justify-between gap-4">
          <h2 className="text-sm font-medium text-[var(--text)]">Recent runs</h2>
          <span className="text-xs text-[var(--sub)] tabular-nums">
            {data.recentTests.length} {data.recentTests.length === 1 ? "run" : "runs"}
          </span>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
              <th className="py-3 px-6 font-normal">Wpm</th>
              <th className="hidden sm:table-cell py-3 px-4 font-normal">Raw</th>
              <th className="py-3 px-4 font-normal">Acc</th>
              <th className="hidden sm:table-cell py-3 px-4 font-normal">Cons</th>
              <th className="py-3 px-4 font-normal">Language</th>
              <th className="py-3 px-4 font-normal">Mode</th>
              <th className="py-3 px-6 font-normal text-right">Date</th>
            </tr>
          </thead>
          <tbody>
            {data.recentTests.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[var(--sub)]">
                  No runs saved yet
                </td>
              </tr>
            ) : (
              data.recentTests.map((t, idx) => (
                <tr
                  key={t.id}
                  className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/45 transition-colors duration-150"
                >
                  <td
                    className={`py-3 px-6 font-medium tabular-nums ${
                      t.isFlagged
                        ? "text-[var(--error)]"
                        : idx === 0
                        ? "text-[var(--main)]"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {Math.round(t.wpm)}
                    {t.isFlagged && (
                      <span className="ml-2 text-xs font-normal text-[var(--error)]">Flagged</span>
                    )}
                  </td>
                  <td className="hidden sm:table-cell py-3 px-4 text-[var(--sub)] tabular-nums">
                    {Math.round(t.rawWpm)}
                  </td>
                  <td className="py-3 px-4 text-[var(--text)] tabular-nums">
                    {t.accuracy.toFixed(1)}%
                  </td>
                  <td className="hidden sm:table-cell py-3 px-4 text-[var(--sub)] tabular-nums">
                    {Math.round(t.consistency)}%
                  </td>
                  <td className="py-3 px-4 text-[var(--text)]">
                    {LANGUAGE_MAP[t.language]?.name || t.language}
                  </td>
                  <td className="py-3 px-4 text-[var(--sub)]">
                    {t.mode} {t.subMode}
                  </td>
                  <td className="py-3 px-6 text-right text-[var(--sub)] tabular-nums">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
      )}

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
