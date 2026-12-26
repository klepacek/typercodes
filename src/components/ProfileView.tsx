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
  Globe,
  Keyboard,
  Lock,
  Palette,
  Quote,
  Shield,
  Target,
  Terminal,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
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
import {
  DEFAULT_PROFILE_CUSTOMIZATION,
  DEFAULT_PROFILE_PRIVACY,
  type LanguageId,
  type ProfileAvatarRing,
  type ProfileBannerPreset,
  type ProfileCustomization,
  type ProfilePrivacy,
  type PublicUser,
} from "@/lib/types";

interface SyntaxDnaHistoryBucket {
  label: string;
  tests: number;
  accuracy: number;
  latencyMs: number;
  symbols: Record<string, { accuracy: number; latencyMs: number; attempts: number }>;
}

interface ProfilePayload {
  privateProfile?: boolean;
  isLeaderboardChampion?: boolean;
  visibility?: {
    showStats: boolean;
    showActivity: boolean;
    showAchievements: boolean;
    showGithub: boolean;
  };
  privacy?: ProfilePrivacy;
  customization?: ProfileCustomization;
  streak?: {
    current: number;
    longest: number;
    lastDay: string;
    activeToday: boolean;
    atRisk: boolean;
    remindersEnabled?: boolean;
  };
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
  syntaxDnaHistory?: {
    buckets: SyntaxDnaHistoryBucket[];
    trackedSymbols: string[];
  };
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
type EditTab = "profile" | "appearance" | "privacy" | "security";

const BANNER_OPTIONS: Array<{ id: ProfileBannerPreset; label: string }> = [
  { id: "none", label: "None" },
  { id: "accent", label: "Glow" },
  { id: "dots", label: "Dots" },
  { id: "grid", label: "Grid" },
  { id: "horizon", label: "Horizon" },
  { id: "code", label: "Code" },
];

const RING_OPTIONS: Array<{ id: ProfileAvatarRing; label: string }> = [
  { id: "subtle", label: "Subtle" },
  { id: "accent", label: "Accent" },
  { id: "double", label: "Double" },
  { id: "none", label: "None" },
];

const ACCENT_SWATCHES = [
  { hex: "", label: "Theme" },
  { hex: "#e2b714", label: "Serika" },
  { hex: "#56f09f", label: "Mint" },
  { hex: "#4facfe", label: "Sky" },
  { hex: "#c471ed", label: "Lavender" },
  { hex: "#ff7e67", label: "Coral" },
  { hex: "#f472b6", label: "Rose" },
  { hex: "#2dd4bf", label: "Teal" },
];

function getBannerStyle(preset: ProfileBannerPreset, accent: string): React.CSSProperties {
  if (preset === "accent") {
    return {
      background: `linear-gradient(115deg, color-mix(in srgb, ${accent} 24%, transparent) 0%, color-mix(in srgb, ${accent} 5%, transparent) 55%, transparent 100%)`,
    };
  }
  if (preset === "dots") {
    return {
      backgroundImage: `radial-gradient(color-mix(in srgb, ${accent} 34%, transparent) 1.25px, transparent 1.25px)`,
      backgroundSize: "16px 16px",
      backgroundColor: `color-mix(in srgb, ${accent} 6%, transparent)`,
    };
  }
  if (preset === "grid") {
    return {
      backgroundImage: `linear-gradient(to right, color-mix(in srgb, ${accent} 16%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, ${accent} 16%, transparent) 1px, transparent 1px)`,
      backgroundSize: "24px 24px",
      backgroundColor: `color-mix(in srgb, ${accent} 5%, transparent)`,
    };
  }
  if (preset === "horizon") {
    return {
      background: `radial-gradient(ellipse 80% 110% at 50% 105%, color-mix(in srgb, ${accent} 32%, transparent) 0%, color-mix(in srgb, ${accent} 8%, transparent) 55%, transparent 100%)`,
    };
  }
  if (preset === "code") {
    return {
      backgroundImage: `repeating-linear-gradient(135deg, color-mix(in srgb, ${accent} 12%, transparent) 0px, color-mix(in srgb, ${accent} 12%, transparent) 2px, transparent 2px, transparent 12px)`,
      backgroundColor: `color-mix(in srgb, ${accent} 6%, transparent)`,
    };
  }
  return {};
}

function getAvatarRingStyle(ring: ProfileAvatarRing, accent: string): React.CSSProperties {
  if (ring === "accent") {
    return { boxShadow: `0 0 0 2px ${accent}` };
  }
  if (ring === "double") {
    return { boxShadow: `0 0 0 2px var(--bg-alt), 0 0 0 4px ${accent}` };
  }
  if (ring === "none") {
    return { border: "none" };
  }
  return {};
}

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
  const [editTab, setEditTab] = useState<EditTab>("profile");
  const [bioDraft, setBioDraft] = useState("");
  const [ghDraft, setGhDraft] = useState("");
  const [styleDraft, setStyleDraft] = useState<ProfileCustomization>(DEFAULT_PROFILE_CUSTOMIZATION);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [privacyDraft, setPrivacyDraft] = useState<ProfilePrivacy>(DEFAULT_PROFILE_PRIVACY);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [styleSaving, setStyleSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [shared, setShared] = useState(false);
  const [dnaSymbol, setDnaSymbol] = useState<string>("all");
  const [dnaHoverIdx, setDnaHoverIdx] = useState<number | null>(null);
  const [reminderSaving, setReminderSaving] = useState(false);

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

  const handleToggleStreakReminders = async () => {
    if (!data?.streak) return;
    const next = !data.streak.remindersEnabled;
    setReminderSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streakReminders: next }),
      });
      const j = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !j.user) {
        setMsg({ kind: "err", text: j.error || "Could not update reminder setting" });
        return;
      }
      setUser(j.user);
      setData((prev) =>
        prev && prev.streak
          ? { ...prev, streak: { ...prev.streak, remindersEnabled: next } }
          : prev
      );
      setMsg({ kind: "ok", text: next ? "Streak reminders enabled" : "Streak reminders disabled" });
    } finally {
      setReminderSaving(false);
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
        setStyleDraft(payload.customization ?? DEFAULT_PROFILE_CUSTOMIZATION);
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
    setStyleSaving(true);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bioDraft,
          githubHandle: ghDraft,
          profileStyle: {
            keyboard: styleDraft.keyboard,
            website: styleDraft.website,
            twitterHandle: styleDraft.twitterHandle,
            favoriteLang: styleDraft.favoriteLang,
            featuredBadgeId: styleDraft.featuredBadgeId,
            pinnedQuote: styleDraft.pinnedQuote,
          },
        }),
      });
      const j = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !j.user) {
        setMsg({ kind: "err", text: j.error || "Could not update profile" });
        return;
      }
      setUser(j.user);
      setStyleDraft(j.user.profileStyle);
      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                bio: j.user!.bio,
                githubHandle: j.user!.githubHandle,
              },
              customization: j.user!.profileStyle,
            }
          : prev
      );
      setMsg({ kind: "ok", text: "Profile updated" });
    } finally {
      setStyleSaving(false);
    }
  };

  const handleSaveAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setStyleSaving(true);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileStyle: {
            bannerPreset: styleDraft.bannerPreset,
            accentColor: styleDraft.accentColor,
            avatarRing: styleDraft.avatarRing,
          },
        }),
      });
      const j = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !j.user) {
        setMsg({ kind: "err", text: j.error || "Could not update appearance" });
        return;
      }
      setUser(j.user);
      setStyleDraft(j.user.profileStyle);
      setData((prev) => (prev ? { ...prev, customization: j.user!.profileStyle } : prev));
      setMsg({ kind: "ok", text: "Appearance saved" });
    } finally {
      setStyleSaving(false);
    }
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
  const isChampion = Boolean(data.isLeaderboardChampion);
  const nextTierRatio = tier.nextWpm
    ? Math.min(1, Math.max(0, (data.stats.bestWpm - tier.minWpm) / (tier.nextWpm - tier.minWpm)))
    : 1;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const unlockedAchievements = achievements.filter((a) => a.unlocked);

  const custom = manageOpen && isOwner
    ? styleDraft
    : (data.customization ?? DEFAULT_PROFILE_CUSTOMIZATION);
  const accent = custom.accentColor || "var(--main)";
  const featuredBadge =
    custom.featuredBadgeId && vis.showAchievements
      ? unlockedAchievements.find((a) => a.id === custom.featuredBadgeId) ?? null
      : null;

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
  const cleanWebsiteHost = (() => {
    if (!custom.website) return "";
    try {
      return new URL(custom.website).hostname.replace(/^www\./, "");
    } catch {
      return custom.website;
    }
  })();

  return (
    <div
      className="w-full max-w-[1040px] mx-auto py-8 flex flex-col gap-8"
      style={{ ["--profile-accent" as string]: accent }}
    >
      {/* Header panel */}
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-hidden flex flex-col">
        {custom.bannerPreset !== "none" && (
          <div
            aria-hidden="true"
            className="h-24 sm:h-28 w-full relative border-b border-[var(--bg)]/70"
            style={getBannerStyle(custom.bannerPreset, accent)}
          >
            {custom.bannerPreset === "code" && (
              <div className="absolute inset-0 flex items-center justify-end px-6 overflow-hidden select-none pointer-events-none">
                <span
                  className="font-mono-code text-xs sm:text-sm tracking-tight opacity-30 whitespace-nowrap"
                  style={{ color: accent }}
                >
                  {`fn main() -> Result<Wpm> { type("${data.profile.username}") }`}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="p-6">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5 min-w-0">
              <div className="relative shrink-0 group">
                <div
                  className={`w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg)] ${
                    custom.avatarRing === "subtle" ? "border border-[var(--sub-alt)]/70" : ""
                  }`}
                  style={getAvatarRingStyle(custom.avatarRing, accent)}
                >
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
                  ) : null}

                  {isChampion ? (
                    <UserTag
                      icon={tier.icon}
                      label={tier.label}
                      size="md"
                      rgb
                      title={`#1 on leaderboard · ${tier.label}`}
                    />
                  ) : !hasRoleTag ? (
                    <UserTag icon={tier.icon} label={tier.label} size="md" />
                  ) : (
                    <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-xs text-[var(--text)] leading-none">
                      {tier.label}
                    </span>
                  )}

                  {data.profile.customTag && (
                    <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-xs text-[var(--sub)] leading-none">
                      {data.profile.customTag}
                    </span>
                  )}

                  {featuredBadge && (
                    <span
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] bg-[var(--bg)] border text-xs text-[var(--text)] leading-none"
                      style={{ borderColor: `color-mix(in srgb, ${accent} 45%, transparent)` }}
                      title={featuredBadge.description}
                    >
                      <span style={{ color: accent }}>
                        <AchievementIcon kind={featuredBadge.icon} />
                      </span>
                      <span>{featuredBadge.title}</span>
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

                {custom.pinnedQuote && (
                  <p className="text-xs italic text-[var(--sub)] flex items-center gap-1.5 max-w-md">
                    <Quote size={11} className="shrink-0 opacity-75" />
                    <span className="truncate">{custom.pinnedQuote}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--sub)]">
                  <span>Joined {joined}</span>
                  {custom.keyboard && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--text)]/80">
                      <Keyboard size={12} className="text-[var(--sub)]" />
                      <span>{custom.keyboard}</span>
                    </span>
                  )}
                  {custom.favoriteLang && (
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 size={12} style={{ color: accent }} />
                      <span>{LANGUAGE_MAP[custom.favoriteLang]?.name || custom.favoriteLang}</span>
                    </span>
                  )}
                  {data.profile.githubHandle && (
                    <a
                      href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--text)] transition-colors duration-150"
                    >
                      github.com/{data.profile.githubHandle}
                    </a>
                  )}
                  {custom.twitterHandle && (
                    <a
                      href={`https://x.com/${encodeURIComponent(custom.twitterHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--text)] transition-colors duration-150"
                    >
                      @{custom.twitterHandle}
                    </a>
                  )}
                  {custom.website && (
                    <a
                      href={custom.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--text)] transition-colors duration-150"
                    >
                      <Globe size={12} />
                      <span>{cleanWebsiteHost}</span>
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-[var(--sub)]">
                  <button
                    type="button"
                    onClick={handleShareProfile}
                    className="inline-grid whitespace-nowrap hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
                  >
                    <span
                      className={`col-start-1 row-start-1 text-left ${shared ? "invisible" : ""}`}
                      aria-hidden={shared}
                    >
                      Share
                    </span>
                    <span
                      className={`col-start-1 row-start-1 text-left ${shared ? "" : "invisible"}`}
                      aria-hidden={!shared}
                    >
                      Link copied
                    </span>
                  </button>
                  <a
                    href={`/api/og/profile/${encodeURIComponent(data.profile.username)}`}
                    download={`typercodes-${data.profile.username}.png`}
                    className="whitespace-nowrap hover:text-[var(--text)] transition-colors duration-150"
                  >
                    Card PNG
                  </a>
                  {isOwner && (
                    <button
                      type="button"
                      aria-expanded={manageOpen}
                      onClick={() => {
                        setManageOpen((v) => !v);
                        setMsg(null);
                      }}
                      className="inline-grid whitespace-nowrap text-[var(--text)] hover:opacity-85 transition-opacity duration-150 cursor-pointer"
                      style={manageOpen ? { color: accent } : undefined}
                    >
                      <span
                        className={`col-start-1 row-start-1 text-left ${manageOpen ? "invisible" : ""}`}
                        aria-hidden={manageOpen}
                      >
                        Edit profile
                      </span>
                      <span
                        className={`col-start-1 row-start-1 text-left ${manageOpen ? "" : "invisible"}`}
                        aria-hidden={!manageOpen}
                      >
                        Close
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {vis.showStats && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 shrink-0">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-[var(--sub)]">Best wpm</span>
                  <span
                    className="text-2xl font-medium tabular-nums leading-none"
                    style={{ color: accent }}
                  >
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
                  <span className="text-xs text-[var(--sub)]">Streak</span>
                  <span
                    className="inline-flex items-center gap-1 text-2xl font-medium tabular-nums leading-none"
                    style={{ color: (data.streak?.current ?? 0) > 0 ? accent : "var(--text)" }}
                    title={
                      data.streak
                        ? `Longest streak: ${data.streak.longest} day${data.streak.longest === 1 ? "" : "s"}${
                            data.streak.atRisk ? " · play today to keep it alive" : ""
                          }`
                        : "Daily typing streak"
                    }
                  >
                    <Flame size={18} strokeWidth={2} />
                    <span>{data.streak?.current ?? 0}d</span>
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
                  {isChampion && <span className="ml-2 text-[var(--text)]">· #1 overall</span>}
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
                  className="h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    backgroundColor: accent,
                    transform: `scaleX(${data.profile.levelOverride ? 1 : nextTierRatio})`,
                  }}
                />
              </div>
            </div>
          )}
          </div>

          {/* Account self-service panel (4 clean tabs) */}
          {isOwner && (
            <div
              className="tc-accordion-content"
              data-open={manageOpen ? "true" : "false"}
              aria-hidden={!manageOpen}
            >
              <div className="tc-accordion-inner">
                <div className="mt-6 pt-5 border-t border-[var(--bg)] flex flex-col gap-5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[var(--bg)] p-1 w-fit">
                {(
                  [
                    { id: "profile", label: "Profile & Links", icon: <User size={13} /> },
                    { id: "appearance", label: "Appearance", icon: <Palette size={13} /> },
                    { id: "privacy", label: "Privacy", icon: <Lock size={13} /> },
                    { id: "security", label: "Security", icon: <Shield size={13} /> },
                  ] as Array<{ id: EditTab; label: string; icon: React.ReactNode }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setEditTab(t.id);
                      setMsg(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] transition-colors duration-150 cursor-pointer ${
                      editTab === t.id
                        ? "bg-[var(--bg-alt)] text-[var(--text)] font-medium"
                        : "text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {editTab === "profile" && (
                <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => setAvatarOpen(true)}
                      className="tc-mt-btn bg-[var(--bg)] border border-[var(--sub-alt)]/60 text-xs py-2 justify-center"
                    >
                      <Camera size={15} strokeWidth={1.5} />
                      <span>Upload & crop avatar</span>
                    </button>
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">Bio</span>
                      <textarea
                        value={bioDraft}
                        onChange={(e) => setBioDraft(e.target.value)}
                        rows={2}
                        maxLength={220}
                        placeholder="Short bio"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">Pinned status / quote</span>
                      <input
                        type="text"
                        value={styleDraft.pinnedQuote}
                        maxLength={80}
                        onChange={(e) =>
                          setStyleDraft((s) => ({ ...s, pinnedQuote: e.target.value }))
                        }
                        placeholder="e.g. shipping clean Rust nightly"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">Keyboard setup</span>
                      <input
                        type="text"
                        value={styleDraft.keyboard}
                        maxLength={60}
                        onChange={(e) =>
                          setStyleDraft((s) => ({ ...s, keyboard: e.target.value }))
                        }
                        placeholder="e.g. HHKB Hybrid · 45g Topre"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">GitHub username</span>
                      <input
                        type="text"
                        value={ghDraft}
                        onChange={(e) => setGhDraft(e.target.value)}
                        placeholder="octocat"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">Website</span>
                      <input
                        type="url"
                        value={styleDraft.website}
                        maxLength={120}
                        onChange={(e) =>
                          setStyleDraft((s) => ({ ...s, website: e.target.value }))
                        }
                        placeholder="https://example.com"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">X / Twitter handle</span>
                      <input
                        type="text"
                        value={styleDraft.twitterHandle}
                        maxLength={32}
                        onChange={(e) =>
                          setStyleDraft((s) => ({ ...s, twitterHandle: e.target.value }))
                        }
                        placeholder="@handle"
                        className="tc-input bg-[var(--bg)] text-xs py-2"
                      />
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-[var(--sub)]">Favorite language</span>
                        <select
                          value={styleDraft.favoriteLang}
                          onChange={(e) =>
                            setStyleDraft((s) => ({
                              ...s,
                              favoriteLang: e.target.value as LanguageId | "",
                            }))
                          }
                          className="tc-input bg-[var(--bg)] text-xs py-2 cursor-pointer"
                        >
                          <option value="">None</option>
                          {LANGUAGES.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[var(--sub)]">Featured badge</span>
                        <select
                          value={styleDraft.featuredBadgeId}
                          onChange={(e) =>
                            setStyleDraft((s) => ({ ...s, featuredBadgeId: e.target.value }))
                          }
                          className="tc-input bg-[var(--bg)] text-xs py-2 cursor-pointer"
                        >
                          <option value="">None</option>
                          {unlockedAchievements.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={styleSaving}
                      className="tc-btn-primary text-xs py-2 px-5"
                    >
                      {styleSaving ? "Saving..." : "Save profile"}
                    </button>
                  </div>
                </form>
              )}

              {editTab === "appearance" && (
                <form onSubmit={handleSaveAppearance} className="flex flex-col gap-5">
                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">Banner preset (live preview above)</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                      {BANNER_OPTIONS.map((opt) => {
                        const active = styleDraft.bannerPreset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setStyleDraft((s) => ({ ...s, bannerPreset: opt.id }))
                            }
                            className={`rounded-lg overflow-hidden border text-left cursor-pointer transition-colors ${
                              active
                                ? "border-[var(--main)] text-[var(--text)]"
                                : "border-[var(--sub-alt)]/50 text-[var(--sub)] hover:text-[var(--text)]"
                            }`}
                          >
                            <div
                              className="h-10 w-full bg-[var(--bg)]"
                              style={getBannerStyle(opt.id, styleDraft.accentColor || "var(--main)")}
                            />
                            <div className="px-2.5 py-1.5 text-[0.72rem] bg-[var(--bg)]">
                              {opt.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-2">
                      <span className="text-[var(--sub)]">Accent color</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {ACCENT_SWATCHES.map((sw) => {
                          const active =
                            styleDraft.accentColor.toLowerCase() === sw.hex.toLowerCase();
                          return (
                            <button
                              key={sw.label}
                              type="button"
                              onClick={() =>
                                setStyleDraft((s) => ({ ...s, accentColor: sw.hex }))
                              }
                              title={sw.label}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border cursor-pointer transition-colors ${
                                active
                                  ? "border-[var(--text)] text-[var(--text)]"
                                  : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: sw.hex || "var(--main)" }}
                              />
                              <span className="text-[0.72rem]">{sw.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-[var(--sub)]">Avatar ring</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {RING_OPTIONS.map((opt) => {
                          const active = styleDraft.avatarRing === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setStyleDraft((s) => ({ ...s, avatarRing: opt.id }))
                              }
                              className={`px-3 py-1.5 rounded-lg bg-[var(--bg)] border cursor-pointer transition-colors ${
                                active
                                  ? "border-[var(--main)] text-[var(--text)]"
                                  : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={styleSaving}
                      className="tc-btn-primary text-xs py-2 px-5"
                    >
                      {styleSaving ? "Saving..." : "Save appearance"}
                    </button>
                  </div>
                </form>
              )}

              {editTab === "privacy" && (
                <div className="flex flex-col gap-3">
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
                  <div className="pt-2 border-t border-[var(--bg)]">
                    <button
                      type="button"
                      disabled={reminderSaving}
                      onClick={() => void handleToggleStreakReminders()}
                      className={`w-full sm:w-auto rounded-lg px-3.5 py-2.5 text-left flex items-center justify-between gap-4 border cursor-pointer transition-colors ${
                        data.streak?.remindersEnabled
                          ? "bg-[var(--bg)] border-[var(--main)]/45 text-[var(--text)]"
                          : "bg-[var(--bg)] border-transparent text-[var(--sub)]"
                      }`}
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-xs font-medium">Daily streak reminder emails</span>
                        <span className="text-[0.68rem] text-[var(--sub)]">
                          Send an email if your active streak is at risk today
                        </span>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded text-[0.65rem] font-medium ${
                          data.streak?.remindersEnabled
                            ? "bg-[var(--main)] text-[var(--bg)]"
                            : "bg-[var(--bg-alt)] text-[var(--sub)]"
                        }`}
                      >
                        {data.streak?.remindersEnabled ? "on" : "off"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {editTab === "security" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                </div>
              )}

              {msg && (
                <div
                  className={`text-xs ${
                    msg.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {msg.text}
                </div>
              )}
                </div>
              </div>
            </div>
          )}
        </div>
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
                      backgroundColor: day.count === 0 ? "var(--sub)" : accent,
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
                    backgroundColor: i === 0 ? "var(--sub)" : accent,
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

      {/* Signature detail: Syntax DNA & progress over time */}
      {vis.showStats && data.weakSymbols.length > 0 && (() => {
        const history = data.syntaxDnaHistory;
        const rawBuckets = history?.buckets ?? [];
        const points = rawBuckets
          .map((b) => {
            if (dnaSymbol === "all") {
              return { label: b.label, tests: b.tests, accuracy: b.accuracy, latencyMs: b.latencyMs };
            }
            const sym = b.symbols[dnaSymbol];
            if (!sym) return null;
            return { label: b.label, tests: b.tests, accuracy: sym.accuracy, latencyMs: sym.latencyMs };
          })
          .filter((p): p is { label: string; tests: number; accuracy: number; latencyMs: number } => Boolean(p));

        const accDelta =
          points.length >= 2 ? Number((points[points.length - 1]!.accuracy - points[0]!.accuracy).toFixed(1)) : 0;
        const latDelta =
          points.length >= 2 ? Math.round(points[points.length - 1]!.latencyMs - points[0]!.latencyMs) : 0;

        const W = 680;
        const H = 152;
        const padL = 38;
        const padR = 44;
        const padT = 14;
        const padB = 24;
        const innerW = W - padL - padR;
        const innerH = H - padT - padB;
        const minAcc = points.length > 0 ? Math.max(0, Math.min(80, Math.floor(Math.min(...points.map((p) => p.accuracy)) / 10) * 10)) : 0;
        const maxLat = points.length > 0 ? Math.max(180, Math.ceil(Math.max(...points.map((p) => p.latencyMs)) / 50) * 50) : 300;
        const xAt = (i: number) => padL + (i / Math.max(1, points.length - 1)) * innerW;
        const yAcc = (v: number) => padT + innerH - ((v - minAcc) / Math.max(1, 100 - minAcc)) * innerH;
        const yLat = (v: number) => padT + innerH - (v / Math.max(1, maxLat)) * innerH;
        const accPath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAcc(p.accuracy).toFixed(1)}`).join(" ");
        const latPath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yLat(p.latencyMs).toFixed(1)}`).join(" ");
        const hovered = dnaHoverIdx !== null && points[dnaHoverIdx] ? points[dnaHoverIdx]! : null;

        return (
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h2 className="text-sm font-medium text-[var(--text)]">Syntax DNA &amp; progress</h2>
                <span className="text-xs text-[var(--sub)]">Accuracy and mean latency</span>
              </div>
              {points.length >= 2 && (
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span
                    className={`px-2 py-0.5 rounded bg-[var(--bg)] ${
                      accDelta >= 0 ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {accDelta >= 0 ? `+${accDelta}` : accDelta}% acc
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded bg-[var(--bg)] ${
                      latDelta <= 0 ? "text-[var(--text)]" : "text-[var(--sub)]"
                    }`}
                  >
                    {latDelta > 0 ? `+${latDelta}` : latDelta}ms
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {data.weakSymbols.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => {
                    setDnaSymbol((prev) => (prev === s.symbol ? "all" : s.symbol));
                    setDnaHoverIdx(null);
                  }}
                  className={`px-3 py-2 rounded-[6px] bg-[var(--bg)] border text-xs flex items-center gap-3 tabular-nums cursor-pointer transition-colors ${
                    dnaSymbol === s.symbol
                      ? "border-[var(--main)]"
                      : "border-[var(--sub-alt)]/60 hover:border-[var(--sub)]"
                  }`}
                >
                  <span className="text-[var(--text)] font-medium">{s.symbol}</span>
                  <span className={s.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                    {Math.round(s.accuracy)}%
                  </span>
                  <span className="text-[var(--sub)]">{s.avgLatencyMs}ms</span>
                </button>
              ))}
            </div>

            {points.length >= 2 && (
              <div className="flex flex-col gap-2 pt-3 border-t border-[var(--bg)]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[0.7rem] text-[var(--sub)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDnaSymbol("all");
                        setDnaHoverIdx(null);
                      }}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        dnaSymbol === "all"
                          ? "bg-[var(--bg)] text-[var(--text)]"
                          : "hover:text-[var(--text)]"
                      }`}
                    >
                      all symbols
                    </button>
                    {(history?.trackedSymbols ?? []).map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => {
                          setDnaSymbol(sym);
                          setDnaHoverIdx(null);
                        }}
                        className={`px-2 py-0.5 rounded font-mono-code cursor-pointer transition-colors ${
                          dnaSymbol === sym
                            ? "bg-[var(--bg)] text-[var(--main)]"
                            : "hover:text-[var(--text)]"
                        }`}
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    {hovered ? (
                      <span className="text-[var(--text)]">
                        {hovered.label}: {hovered.accuracy.toFixed(1)}% · {hovered.latencyMs}ms
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: accent }} />
                          acc %
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-0 inline-block border-t border-dashed border-[var(--sub)]" />
                          latency ms
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full h-36 overflow-visible"
                  onMouseLeave={() => setDnaHoverIdx(null)}
                >
                  {[minAcc, Math.round((minAcc + 100) / 2), 100].map((tick) => (
                    <g key={tick}>
                      <line
                        x1={padL}
                        x2={W - padR}
                        y1={yAcc(tick)}
                        y2={yAcc(tick)}
                        stroke="var(--bg)"
                        strokeWidth={1}
                      />
                      <text x={padL - 6} y={yAcc(tick) + 3} textAnchor="end" fontSize={9} fill="var(--sub)">
                        {tick}%
                      </text>
                    </g>
                  ))}
                  <text x={W - padR + 6} y={yLat(maxLat) + 3} fontSize={9} fill="var(--sub)">
                    {maxLat}ms
                  </text>
                  <text x={W - padR + 6} y={yLat(0) + 3} fontSize={9} fill="var(--sub)">
                    0ms
                  </text>

                  <path d={latPath} fill="none" stroke="var(--sub)" strokeWidth={1.5} strokeDasharray="4 3" />
                  <path d={accPath} fill="none" stroke={accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

                  {points.map((p, i) => (
                    <g
                      key={`${p.label}-${i}`}
                      onMouseEnter={() => setDnaHoverIdx(i)}
                      className="cursor-pointer"
                    >
                      <circle cx={xAt(i)} cy={yAcc(p.accuracy)} r={dnaHoverIdx === i ? 4.5 : 2.8} fill={accent} />
                      <circle cx={xAt(i)} cy={yLat(p.latencyMs)} r={dnaHoverIdx === i ? 3.5 : 2} fill="var(--sub)" />
                      <text
                        x={xAt(i)}
                        y={H - 6}
                        textAnchor="middle"
                        fontSize={9}
                        fill={dnaHoverIdx === i ? "var(--text)" : "var(--sub)"}
                      >
                        {p.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </section>
        );
      })()}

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
