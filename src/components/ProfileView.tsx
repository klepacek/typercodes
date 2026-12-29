"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Camera,
  Check,
  Clock,
  Code2,
  Crown,
  Download,
  ExternalLink,
  Flag,
  Flame,
  GitBranch,
  Globe,
  Keyboard,
  Lock,
  Palette,
  Pencil,
  Plus,
  Quote,
  Share2,
  Shield,
  Target,
  Terminal,
  Trash2,
  Trophy,
  Upload,
  User,
  X,
  Zap,
} from "lucide-react";
import { LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
import { LanguageIcon } from "./LanguageIcon";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { CustomTooltip } from "./ui/CustomTooltip";
import { formatLastActive, isUserRecentlyActive } from "@/lib/activity";
import {
  getNextStreakMilestone,
  getRecentStreakDays,
  getStreakResetCountdown,
} from "@/lib/streaks";
import { getBrowserTzOffsetMinutes } from "@/lib/timezone";
import { AdminScoreModal, type AdminScoreInitial } from "./ui/AdminScoreModal";
import { ProfileAdminBar, type ProfileAdminMeta } from "./ProfileAdminBar";
import { ActivityHeatmap } from "./ActivityHeatmap";
import {
  computeAchievements,
  isCreatorUsername,
  resolveTypingTier,
  type AchievementItem,
} from "@/lib/gamification";
import { UserTag } from "./UserTag";
import { CustomSelect } from "./ui/CustomSelect";
import { GithubIcon } from "./GithubIcon";
import { DiscordIcon } from "./SocialIcons";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { BannerCropperModal } from "./BannerCropperModal";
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

interface ProfilePayload {
  privateProfile?: boolean;
  isLeaderboardChampion?: boolean;
  adminMeta?: ProfileAdminMeta;
  visibility?: {
    showStats: boolean;
    showActivity: boolean;
    showAchievements: boolean;
    showGithub: boolean;
    showOgTag?: boolean;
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
    isOg?: boolean;
    bio: string;
    githubHandle: string;
    discordUsername?: string;
    discordLinked?: boolean;
    discordRolesSyncedAt?: string;
    avatarUrl: string;
    bannerUrl?: string;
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
  heatmapTotal?: number;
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
    flagReason?: string | null;
    createdAt: string;
  }>;
}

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
      background: `
        radial-gradient(ellipse 55% 130% at 88% 15%, color-mix(in srgb, ${accent} 16%, transparent) 0%, transparent 70%),
        linear-gradient(118deg, color-mix(in srgb, ${accent} 26%, transparent) 0%, color-mix(in srgb, ${accent} 8%, transparent) 48%, transparent 100%)
      `,
    };
  }
  if (preset === "dots") {
    return {
      background: `radial-gradient(ellipse 65% 130% at 75% 50%, color-mix(in srgb, ${accent} 14%, transparent) 0%, color-mix(in srgb, ${accent} 3%, transparent) 100%)`,
    };
  }
  if (preset === "grid") {
    return {
      background: `radial-gradient(ellipse 60% 130% at 55% 50%, color-mix(in srgb, ${accent} 12%, transparent) 0%, color-mix(in srgb, ${accent} 3%, transparent) 100%)`,
    };
  }
  if (preset === "horizon") {
    return {
      background: `
        radial-gradient(ellipse 75% 125% at 50% 112%, color-mix(in srgb, ${accent} 34%, transparent) 0%, color-mix(in srgb, ${accent} 10%, transparent) 52%, transparent 82%),
        radial-gradient(ellipse 35% 95% at 18% 18%, color-mix(in srgb, ${accent} 10%, transparent) 0%, transparent 70%),
        color-mix(in srgb, ${accent} 3%, transparent)
      `,
    };
  }
  if (preset === "code") {
    return {
      background: `linear-gradient(125deg, color-mix(in srgb, ${accent} 14%, transparent) 0%, color-mix(in srgb, ${accent} 3%, transparent) 50%, color-mix(in srgb, ${accent} 8%, transparent) 100%)`,
    };
  }
  return {};
}

function ProfileBannerOverlay({
  preset,
  accent,
  username,
  compact = false,
}: {
  preset: ProfileBannerPreset;
  accent: string;
  username?: string;
  compact?: boolean;
}) {
  if (preset === "horizon") {
    return (
      <>
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent ${compact ? 7 : 19}px, color-mix(in srgb, ${accent} 8%, transparent) ${compact ? 8 : 20}px)`,
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] pointer-events-none"
          style={{
            background: `linear-gradient(90deg, transparent 0%, color-mix(in srgb, ${accent} 65%, transparent) 50%, transparent 100%)`,
          }}
        />
      </>
    );
  }
  if (preset === "accent") {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[2px] pointer-events-none"
        style={{
          background: `linear-gradient(90deg, color-mix(in srgb, ${accent} 60%, transparent) 0%, color-mix(in srgb, ${accent} 16%, transparent) 55%, transparent 100%)`,
        }}
      />
    );
  }
  if (preset === "dots") {
    const gap = compact ? 8 : 16;
    const size = compact ? 1 : 1.5;
    return (
      <>
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(color-mix(in srgb, ${accent} 42%, transparent) ${size}px, transparent ${size}px)`,
            backgroundSize: `${gap}px ${gap}px`,
            maskImage: "radial-gradient(ellipse 85% 130% at 74% 50%, black 20%, rgba(0,0,0,0.22) 85%)",
            WebkitMaskImage: "radial-gradient(ellipse 85% 130% at 74% 50%, black 20%, rgba(0,0,0,0.22) 85%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px pointer-events-none"
          style={{ backgroundColor: `color-mix(in srgb, ${accent} 24%, transparent)` }}
        />
      </>
    );
  }
  if (preset === "grid") {
    const minor = compact ? 8 : 18;
    const major = compact ? 24 : 54;
    return (
      <>
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, color-mix(in srgb, ${accent} 18%, transparent) 1px, transparent 1px),
              linear-gradient(to bottom, color-mix(in srgb, ${accent} 18%, transparent) 1px, transparent 1px),
              linear-gradient(to right, color-mix(in srgb, ${accent} 8%, transparent) 1px, transparent 1px),
              linear-gradient(to bottom, color-mix(in srgb, ${accent} 8%, transparent) 1px, transparent 1px)
            `,
            backgroundSize: `${major}px ${major}px, ${major}px ${major}px, ${minor}px ${minor}px, ${minor}px ${minor}px`,
            maskImage: "radial-gradient(ellipse 90% 130% at 55% 50%, black 25%, rgba(0,0,0,0.18) 95%)",
            WebkitMaskImage: "radial-gradient(ellipse 90% 130% at 55% 50%, black 25%, rgba(0,0,0,0.18) 95%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px pointer-events-none"
          style={{ backgroundColor: `color-mix(in srgb, ${accent} 28%, transparent)` }}
        />
      </>
    );
  }
  if (preset === "code") {
    return (
      <>
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `repeating-linear-gradient(135deg, color-mix(in srgb, ${accent} 7%, transparent) 0px, color-mix(in srgb, ${accent} 7%, transparent) 1px, transparent 1px, transparent ${compact ? 6 : 14}px)`,
          }}
        />
        {!compact && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col justify-center items-end px-8 overflow-hidden select-none pointer-events-none font-mono-code text-[0.72rem] sm:text-[0.78rem] leading-relaxed"
            style={{
              maskImage: "linear-gradient(to left, black 35%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to left, black 35%, transparent 100%)",
            }}
          >
            <div className="opacity-35 whitespace-nowrap">
              <span style={{ color: "var(--syn-kw, var(--main))" }}>const</span>{" "}
              <span style={{ color: "var(--text)" }}>pace</span> ={" "}
              <span style={{ color: "var(--syn-fn, var(--main))" }}>measure</span>
              <span style={{ color: "var(--sub)" }}>(stream);</span>
            </div>
            <div className="opacity-30 whitespace-nowrap">
              <span style={{ color: "var(--syn-kw, var(--main))" }}>fn</span>{" "}
              <span style={{ color: "var(--syn-fn, var(--main))" }}>main</span>
              <span style={{ color: "var(--sub)" }}>() -&gt;</span>{" "}
              <span style={{ color: "var(--syn-type, var(--main))" }}>Result</span>
              <span style={{ color: "var(--sub)" }}>&lt;Wpm&gt; {"{"}</span>{" "}
              <span style={{ color: "var(--syn-str, var(--main))" }}>
                {`"${username || "dev"}"`}
              </span>{" "}
              <span style={{ color: "var(--sub)" }}>{"}"}</span>
            </div>
            <div className="opacity-22 whitespace-nowrap text-[var(--sub)]">
              {"// typer.codes benchmark"}
            </div>
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] pointer-events-none"
          style={{
            background: `linear-gradient(90deg, color-mix(in srgb, ${accent} 32%, transparent) 0%, color-mix(in srgb, ${accent} 8%, transparent) 50%, color-mix(in srgb, ${accent} 32%, transparent) 100%)`,
          }}
        />
      </>
    );
  }
  return null;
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

const PROFILE_CLIENT_TTL_MS = 25_000;
const profileCache = new Map<string, { data: ProfilePayload; ts: number }>();

export function ProfileView({ username }: { username: string }) {
  const router = useRouter();
  const { user, setUser } = useApp();
  const isOwner = Boolean(user && user.username.toLowerCase() === username.toLowerCase());

  const [data, setData] = useState<ProfilePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);

  const [manageOpen, setManageOpen] = useState(false);
  const [editTab, setEditTab] = useState<EditTab>("profile");
  const [bioDraft, setBioDraft] = useState("");
  const [ghDraft, setGhDraft] = useState("");
  const [styleDraft, setStyleDraft] = useState<ProfileCustomization>(DEFAULT_PROFILE_CUSTOMIZATION);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [privacyDraft, setPrivacyDraft] = useState<ProfilePrivacy>(DEFAULT_PROFILE_PRIVACY);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [styleSaving, setStyleSaving] = useState(false);
  const [showAllBests, setShowAllBests] = useState(false);
  const [achFilter, setAchFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [shared, setShared] = useState(false);
  const [reminderSaving, setReminderSaving] = useState(false);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [scoreModalMode, setScoreModalMode] = useState<"create" | "edit" | null>(null);
  const [scoreModalInitial, setScoreModalInitial] = useState<AdminScoreInitial | null>(null);
  const [flagTargetId, setFlagTargetId] = useState<string | null>(null);
  const [flagReasonDraft, setFlagReasonDraft] = useState("suspected macro / bot");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const status = sp.get("discord");
    if (!status) return;
    const messages: Record<string, { kind: "ok" | "err"; text: string }> = {
      connected: { kind: "ok", text: "Discord connected and roles synced" },
      not_in_guild: {
        kind: "ok",
        text: "Discord connected — join discord.gg/tvscv9AXXz then click sync roles",
      },
      already_linked: {
        kind: "err",
        text: "That Discord account is already linked to another typer.codes profile.",
      },
      unconfigured: {
        kind: "err",
        text: "Discord OAuth is not configured yet on the server.",
      },
      error: { kind: "err", text: "Could not link Discord account. Please try again." },
    };
    setMsg(messages[status] ?? { kind: "err", text: "Discord connection update failed." });
    setManageOpen(true);
    setEditTab("profile");
    sp.delete("discord");
    const nextUrl = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
  }, []);

  const handleDiscordSync = async () => {
    setDiscordBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/discord/sync", { method: "POST" });
      const j = await safeJson<{
        ok?: boolean;
        synced?: boolean;
        inGuild?: boolean;
        roles?: string[];
        syncedAt?: string;
        error?: string;
      }>(res, {});
      if (!res.ok) {
        setMsg({ kind: "err", text: j.error || "Could not sync Discord roles" });
        return;
      }
      if (!j.inGuild) {
        setMsg({
          kind: "err",
          text: "You aren't in the typer.codes Discord server yet — join via discord.gg/tvscv9AXXz first.",
        });
        return;
      }
      if (j.syncedAt) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                profile: { ...prev.profile, discordRolesSyncedAt: j.syncedAt },
              }
            : prev
        );
      }
      const list = j.roles && j.roles.length > 0 ? j.roles.join(", ") : "no special roles yet";
      setMsg({ kind: "ok", text: `Discord roles synced: ${list}` });
    } finally {
      setDiscordBusy(false);
    }
  };

  const handleDiscordDisconnect = async () => {
    setDiscordBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/discord/disconnect", { method: "POST" });
      if (!res.ok) {
        setMsg({ kind: "err", text: "Could not disconnect Discord" });
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                discordLinked: false,
                discordUsername: "",
                discordRolesSyncedAt: "",
              },
            }
          : prev
      );
      if (user) {
        setUser({ ...user, discordId: "", discordUsername: "", discordRolesSyncedAt: "" });
      }
      setMsg({ kind: "ok", text: "Discord disconnected and synced roles removed." });
    } finally {
      setDiscordBusy(false);
    }
  };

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

  const applyProfilePayload = useCallback(
    (payload: ProfilePayload) => {
      setData(payload);
      setBioDraft(payload.profile.bio);
      setGhDraft(payload.profile.githubHandle);
      setStyleDraft(payload.customization ?? DEFAULT_PROFILE_CUSTOMIZATION);
      if (payload.privacy) setPrivacyDraft(payload.privacy);
      else if (user?.privacy && user.username.toLowerCase() === payload.profile.username.toLowerCase()) {
        setPrivacyDraft(user.privacy);
      }
    },
    [user]
  );

  const reloadProfile = useCallback(async () => {
    const key = username.toLowerCase();
    profileCache.delete(key);
    try {
      const tz = getBrowserTzOffsetMinutes();
      const res = await fetch(`/api/profile/${encodeURIComponent(username)}?tzOffset=${tz}`, { cache: "no-store" });
      if (!res.ok) return;
      const payload = await safeJson<ProfilePayload | null>(res, null);
      if (!payload) return;
      profileCache.set(key, { data: payload, ts: Date.now() });
      applyProfilePayload(payload);
    } catch {
      // ignore reload errors
    }
  }, [username, applyProfilePayload]);

  useEffect(() => {
    const key = username.toLowerCase();
    const cached = profileCache.get(key);
    let cancelled = false;

    const applyPayload = (payload: ProfilePayload) => {
      applyProfilePayload(payload);
    };

    if (cached) {
      applyPayload(cached.data);
      setLoading(false);
      setError(null);
      if (Date.now() - cached.ts < PROFILE_CLIENT_TTL_MS) {
        return;
      }
    } else {
      setLoading(true);
      setError(null);
    }

    const tz = getBrowserTzOffsetMinutes();
    fetch(`/api/profile/${encodeURIComponent(username)}?tzOffset=${tz}`, { cache: "no-store" })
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
        profileCache.set(key, { data: payload, ts: Date.now() });
        if (!cancelled) applyPayload(payload);
      })
      .catch((err: Error) => {
        if (!cancelled && !cached) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [username]);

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
    return [...filtered].sort((a, b) => {
      if (a.unlocked !== b.unlocked) return Number(b.unlocked) - Number(a.unlocked);
      if (a.unlocked && b.unlocked) {
        if (a.id === "creator") return -1;
        if (b.id === "creator") return 1;
        return 0;
      }
      const ratioA = a.progress / Math.max(1, a.target);
      const ratioB = b.progress / Math.max(1, b.target);
      return ratioB - ratioA;
    });
  }, [achFilter, achievements]);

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

  const executeDeleteAccount = async () => {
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

  const handleDeleteAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!delPw) return;
    setConfirmState({
      title: "delete account permanently?",
      description:
        "This permanently deletes your account, results, streaks, personal bests, and active sessions. This cannot be undone.",
      confirmLabel: "delete account",
      danger: true,
      onConfirm: executeDeleteAccount,
    });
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
      setData((prev) =>
        prev
          ? {
              ...prev,
              privacy: j.user!.privacy,
              visibility: prev.visibility
                ? { ...prev.visibility, showOgTag: j.user!.privacy.showOgTag }
                : undefined,
            }
          : prev
      );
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
    showOgTag: true,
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

  const isAdminViewer = Boolean(user?.role === "admin" && data.adminMeta);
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

  const allSortedBests = [...data.personalBests].sort((a, b) => b.wpm - a.wpm);
  const topBestLang = allSortedBests[0]?.language ?? null;
  const sortedBests = showAllBests ? allSortedBests : allSortedBests.slice(0, 6);
  const tzOffset = getBrowserTzOffsetMinutes();
  const recentStreakDays = getRecentStreakDays(data.heatmap, new Date(), 7, tzOffset);
  const nextMilestone = data.streak ? getNextStreakMilestone(data.streak.current) : null;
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
      className="w-full max-w-[1360px] mx-auto py-8 flex flex-col gap-8"
      style={{ ["--profile-accent" as string]: accent }}
    >
      {/* Header panel */}
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-hidden flex flex-col">
        {data.profile.bannerUrl ? (
          <div className="w-full aspect-[5/1] relative border-b border-[var(--bg)]/70 group overflow-hidden">
            <img
              src={data.profile.bannerUrl}
              alt={`${data.profile.username} banner`}
              className="w-full h-full object-cover block"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-12 pointer-events-none bg-gradient-to-t from-black/35 to-transparent"
            />
            {isOwner && (
              <button
                type="button"
                onClick={() => setBannerOpen(true)}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-black/65 text-xs text-[var(--text)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
              >
                <Camera size={12} />
                <span>Change banner</span>
              </button>
            )}
          </div>
        ) : custom.bannerPreset !== "none" ? (
          <div
            aria-hidden="true"
            className="h-28 sm:h-32 w-full relative border-b border-[var(--bg)]/70 group overflow-hidden"
            style={getBannerStyle(custom.bannerPreset, accent)}
          >
            <ProfileBannerOverlay
              preset={custom.bannerPreset}
              accent={accent}
              username={data.profile.username}
            />
            {isOwner && (
              <button
                type="button"
                onClick={() => setBannerOpen(true)}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-black/55 text-xs text-[var(--text)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer pointer-events-auto"
              >
                <Upload size={12} />
                <span>Upload banner</span>
              </button>
            )}
          </div>
        ) : null}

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

                  {data.profile.isOg && vis.showOgTag !== false && (
                    <UserTag icon="award" label="OG" size="md" />
                  )}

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
                  <p className="text-xs text-[var(--sub)] flex items-center gap-1.5 max-w-md">
                    <Quote size={11} className="shrink-0 opacity-75" />
                    <span className="truncate">{custom.pinnedQuote}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--sub)]">
                  <span>Joined {joined}</span>
                  {custom.keyboard && (
                    <span className="inline-flex items-center gap-1.5">
                      <Keyboard size={12} />
                      <span>{custom.keyboard}</span>
                    </span>
                  )}
                  {custom.favoriteLang && (
                    <span className="inline-flex items-center gap-1.5">
                      <LanguageIcon
                        language={custom.favoriteLang}
                        size={13}
                        style={{ color: accent }}
                      />
                      <span>{LANGUAGE_MAP[custom.favoriteLang]?.name || custom.favoriteLang}</span>
                    </span>
                  )}
                  {data.profile.githubHandle && (
                    <a
                      href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[var(--text)]/85 underline decoration-[var(--sub-alt)] underline-offset-4 hover:text-[var(--text)] hover:decoration-[var(--main)] transition-colors duration-150"
                    >
                      <GithubIcon size={12} className="shrink-0" />
                      <span>github.com/{data.profile.githubHandle}</span>
                    </a>
                  )}
                  {data.profile.discordUsername && (
                    <a
                      href="https://discord.gg/tvscv9AXXz"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[var(--text)]/85 underline decoration-[var(--sub-alt)] underline-offset-4 hover:text-[var(--text)] hover:decoration-[var(--main)] transition-colors duration-150"
                      title="Linked Discord account"
                    >
                      <DiscordIcon size={12} className="shrink-0" />
                      <span>@{data.profile.discordUsername}</span>
                    </a>
                  )}
                  {custom.twitterHandle && (
                    <a
                      href={`https://x.com/${encodeURIComponent(custom.twitterHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text)]/85 underline decoration-[var(--sub-alt)] underline-offset-4 hover:text-[var(--text)] hover:decoration-[var(--main)] transition-colors duration-150"
                    >
                      <span>@{custom.twitterHandle}</span>
                    </a>
                  )}
                  {custom.website && (
                    <a
                      href={custom.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text)]/85 underline decoration-[var(--sub-alt)] underline-offset-4 hover:text-[var(--text)] hover:decoration-[var(--main)] transition-colors duration-150"
                    >
                      <Globe size={12} />
                      <span>{cleanWebsiteHost}</span>
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
                  <button
                    type="button"
                    onClick={handleShareProfile}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-[var(--text)]/85 hover:border-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    {shared ? <Check size={12} className="text-[var(--main)]" /> : <Share2 size={12} />}
                    <span>{shared ? "Copied" : "Share"}</span>
                  </button>
                  <a
                    href={`/api/og/profile/${encodeURIComponent(data.profile.username)}`}
                    download={`typercodes-${data.profile.username}.png`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-[var(--text)]/85 hover:border-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap"
                  >
                    <Download size={12} />
                    <span>Card PNG</span>
                  </a>
                  {isOwner && (
                    <button
                      type="button"
                      aria-expanded={manageOpen}
                      onClick={() => {
                        setManageOpen((v) => !v);
                        setMsg(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-[var(--text)] hover:border-[var(--sub)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                      style={manageOpen ? { borderColor: accent, color: accent } : undefined}
                    >
                      {manageOpen ? <X size={12} /> : <Pencil size={12} />}
                      <span className="inline-grid">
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
                          Close editor
                        </span>
                      </span>
                    </button>
                  )}
                  {isAdminViewer && data.adminMeta && user && (
                    <ProfileAdminBar
                      adminMeta={data.adminMeta}
                      currentAdminId={user.id}
                      username={data.profile.username}
                      isOg={Boolean(data.profile.isOg)}
                      bio={data.profile.bio}
                      githubHandle={data.profile.githubHandle}
                      customTag={data.profile.customTag}
                      levelOverride={data.profile.levelOverride ?? ""}
                      streakCurrent={data.streak?.current ?? 0}
                      streakLongest={data.streak?.longest ?? 0}
                      discordLinked={Boolean(data.profile.discordLinked)}
                      privacy={data.privacy}
                      onAddScore={() => {
                        setScoreModalInitial(null);
                        setScoreModalMode("create");
                      }}
                      onRefresh={reloadProfile}
                      onNotice={(kind, text) => setMsg({ kind, text })}
                    />
                  )}
                </div>
                {isAdminViewer && data.adminMeta && (() => {
                  const online = isUserRecentlyActive(data.adminMeta.lastActiveAt);
                  const rel = formatLastActive(data.adminMeta.lastActiveAt);
                  const exact = data.adminMeta.lastActiveAt
                    ? `Last seen ${new Date(data.adminMeta.lastActiveAt).toLocaleString()}`
                    : "No recorded activity yet.";
                  return (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                      <CustomTooltip
                        heading="user activity (admin only)"
                        detail={online ? `Online within the last 5 minutes. ${exact}` : exact}
                      >
                        <span className={online ? "text-[#56f09f]" : "text-[var(--sub)]"}>
                          {online ? "active now" : `last active ${rel}`}
                        </span>
                      </CustomTooltip>
                      {data.adminMeta.isBanned && (
                        <span className="text-[var(--error)]">
                          banned account{data.adminMeta.banReason ? `: ${data.adminMeta.banReason}` : ""}
                        </span>
                      )}
                      {data.adminMeta.isPrivate && (
                        <span className="text-[var(--sub)]">
                          private profile (visible to admins)
                        </span>
                      )}
                    </div>
                  );
                })()}
                {msg && !manageOpen && (
                  <div
                    className={`text-xs pt-1 ${
                      msg.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {msg.text}
                  </div>
                )}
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
                  {topBestLang && (
                    <span className="text-[0.68rem] text-[var(--sub)] truncate">
                      {LANGUAGE_MAP[topBestLang]?.name || topBestLang}
                    </span>
                  )}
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
                  <CustomTooltip
                    heading={`${data.streak?.current ?? 0}-day streak`}
                    detail={
                      data.streak
                        ? data.streak.atRisk
                          ? `Best ${data.streak.longest}d. At risk — ${getStreakResetCountdown(new Date(), tzOffset)} left today to keep it.`
                          : `Best ${data.streak.longest}d.${
                              data.streak.activeToday ? " Secured today." : " Complete a ranked test today to start."
                            }`
                        : "Daily typing streak"
                    }
                  >
                    <span
                      className="inline-flex items-center gap-1 text-2xl font-medium tabular-nums leading-none"
                      style={{
                        color: data.streak?.atRisk
                          ? "var(--error)"
                          : (data.streak?.current ?? 0) > 0
                          ? accent
                          : "var(--text)",
                      }}
                    >
                      <Flame size={18} strokeWidth={2} />
                      <span>{data.streak?.current ?? 0}d</span>
                    </span>
                  </CustomTooltip>
                  <span className="text-[0.68rem] text-[var(--sub)] tabular-nums">
                    best {data.streak?.longest ?? 0}d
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
                  {/* Dedicated full-width Avatar row matching Discord role sync bar */}
                  <div className="md:col-span-2 rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/55 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-[var(--bg-alt)] border border-[var(--sub-alt)]/60 overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)]">
                        {avatarSrc ? (
                          <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <User size={16} />
                        )}
                      </span>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[var(--text)] font-medium">Profile avatar</span>
                        <span className="text-[0.68rem] text-[var(--sub)]">
                          PNG, JPEG, or WebP cropped to 1:1
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAvatarOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 hover:bg-[var(--text)] hover:text-[var(--bg)] px-3.5 py-2 text-xs text-[var(--text)] transition-colors duration-150 cursor-pointer shrink-0"
                    >
                      <Camera size={14} strokeWidth={1.6} />
                      <span>Upload &amp; crop</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--sub)]">Bio</span>
                      <textarea
                        value={bioDraft}
                        onChange={(e) => setBioDraft(e.target.value)}
                        rows={3}
                        maxLength={220}
                        placeholder="Short bio"
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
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
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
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
                        placeholder="e.g. HHKB Hybrid, 45g Topre"
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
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
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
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
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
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
                        className="tc-input bg-[var(--bg)] border border-[var(--sub-alt)]/55 text-xs py-2"
                      />
                    </label>
                    <div className={`grid grid-cols-1 ${data.profile.isOg ? "sm:grid-cols-2" : ""} gap-3`}>
                      <div className="flex flex-col gap-1">
                        <span className="text-[var(--sub)]">Favorite language</span>
                        <CustomSelect
                          ariaLabel="Favorite language"
                          value={styleDraft.favoriteLang}
                          searchable
                          searchPlaceholder="search language..."
                          onChange={(val) =>
                            setStyleDraft((s) => ({
                              ...s,
                              favoriteLang: val as LanguageId | "",
                            }))
                          }
                          options={[
                            { value: "", label: "None" },
                            ...LANGUAGES.map((l) => ({
                              value: l.id,
                              label: l.name,
                              hint: `.${l.short}`,
                              icon: <LanguageIcon language={l.id} size={13} />,
                            })),
                          ]}
                        />
                      </div>
                      {data.profile.isOg && (
                        <div className="flex flex-col gap-1">
                          <span className="text-[var(--sub)]">OG tag</span>
                          <button
                            type="button"
                            disabled={privacySaving}
                            onClick={() => void handleTogglePrivacy("showOgTag")}
                            className={`rounded-lg px-3 py-2 text-left flex items-center justify-between gap-2 border cursor-pointer transition-colors ${
                              privacyDraft.showOgTag
                                ? "bg-[var(--bg)] border-[var(--main)]/45 text-[var(--text)]"
                                : "bg-[var(--bg)] border-[var(--sub-alt)]/55 text-[var(--sub)]"
                            }`}
                          >
                            <span className="text-xs truncate">
                              {privacyDraft.showOgTag ? "Visible on profile" : "Hidden from profile"}
                            </span>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded text-[0.65rem] font-medium ${
                                privacyDraft.showOgTag
                                  ? "bg-[var(--main)] text-[var(--bg)]"
                                  : "bg-[var(--bg-alt)] text-[var(--sub)]"
                              }`}
                            >
                              {privacyDraft.showOgTag ? "on" : "off"}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2 rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/55 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text)] font-medium">
                        <DiscordIcon size={14} className="shrink-0" />
                        <span>Discord role sync</span>
                      </span>
                      <span className="text-[0.68rem] text-[var(--sub)]">
                        {data.profile.discordLinked && data.profile.discordUsername
                          ? `Linked as @${data.profile.discordUsername} — auto-syncs in background`
                          : "Auto-sync your WPM tier, #1 Champion, and Supporter roles on the typer.codes Discord."}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {data.profile.discordLinked ? (
                        <>
                          <button
                            type="button"
                            disabled={discordBusy}
                            onClick={handleDiscordSync}
                            className="tc-mt-btn bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 text-xs py-1.5 px-3"
                          >
                            {discordBusy ? "Syncing..." : "Sync roles"}
                          </button>
                          <a
                            href="https://discord.gg/tvscv9AXXz"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tc-mt-btn bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 text-xs py-1.5 px-3"
                          >
                            Join server
                          </a>
                          <button
                            type="button"
                            disabled={discordBusy}
                            onClick={() =>
                              setConfirmState({
                                title: "disconnect discord?",
                                description:
                                  "Your Discord account will be unlinked and automatic role syncing will stop until you reconnect.",
                                confirmLabel: "disconnect",
                                danger: true,
                                onConfirm: handleDiscordDisconnect,
                              })
                            }
                            className="px-3 py-1.5 rounded-md border border-[var(--error)]/40 text-[var(--error)] hover:bg-[var(--error)]/10 text-xs transition-colors duration-150 cursor-pointer"
                          >
                            Disconnect
                          </button>
                        </>
                      ) : (
                        <a
                          href="/api/auth/discord/connect"
                          className="tc-btn-primary text-xs py-1.5 px-3.5 inline-flex items-center gap-1.5"
                        >
                          <DiscordIcon size={13} />
                          <span>Connect Discord</span>
                        </a>
                      )}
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[var(--sub)]">Custom banner image</span>
                      <span className="text-[0.68rem] text-[var(--sub)]">
                        Cropped to 1500×300 (5:1) · sharp WebP under ~225 KB
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBannerOpen(true)}
                        className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] border border-[var(--sub-alt)]/60 text-xs py-2 px-3.5"
                      >
                        <Upload size={13} />
                        <span>{data.profile.bannerUrl ? "Change banner image" : "Upload custom banner"}</span>
                      </button>
                      {data.profile.bannerUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch("/api/profile/me", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ bannerUrl: "" }),
                            });
                            if (res.ok) {
                              setData((prev) =>
                                prev ? { ...prev, profile: { ...prev.profile, bannerUrl: "" } } : prev
                              );
                              setMsg({ kind: "ok", text: "Banner removed" });
                            }
                          }}
                          className="tc-btn-subtle bg-[var(--bg)] text-[var(--error)] text-xs py-2 px-3.5"
                        >
                          Remove banner
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">Banner preset (used when no custom image is uploaded)</span>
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
                              className="h-10 w-full bg-[var(--bg)] relative overflow-hidden"
                              style={getBannerStyle(opt.id, styleDraft.accentColor || "var(--main)")}
                            >
                              <ProfileBannerOverlay
                                preset={opt.id}
                                accent={styleDraft.accentColor || "var(--main)"}
                                compact
                              />
                            </div>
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
                        ...(data.profile.isOg
                          ? [{ key: "showOgTag" as const, label: "Show OG tag", desc: "Display OG badge on your profile" }]
                          : []),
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

      {/* Dedicated Streak Card */}
      {vis.showStats && data.streak && (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[0.7rem] text-[var(--sub)]">Current streak</span>
                <span
                  className="inline-flex items-center gap-1.5 text-2xl font-medium tabular-nums leading-none"
                  style={{
                    color: data.streak.atRisk
                      ? "var(--error)"
                      : data.streak.current > 0
                      ? accent
                      : "var(--text)",
                  }}
                >
                  <Flame size={18} strokeWidth={2} />
                  <span>{data.streak.current}d</span>
                </span>
              </div>
              <div className="h-8 w-px bg-[var(--sub-alt)]/55" />
              <div className="flex flex-col gap-0.5">
                <span className="text-[0.7rem] text-[var(--sub)]">Longest streak</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {data.streak.longest}d
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span
                className={
                  data.streak.atRisk
                    ? "text-[var(--error)]"
                    : data.streak.activeToday
                    ? "text-[var(--main)]"
                    : "text-[var(--sub)]"
                }
              >
                {data.streak.atRisk
                  ? `at risk — ${getStreakResetCountdown(new Date(), tzOffset)} left today`
                  : data.streak.activeToday
                  ? "secured today"
                  : "complete a ranked test today"}
              </span>
              {isOwner && (
                <button
                  type="button"
                  disabled={reminderSaving}
                  onClick={() => void handleToggleStreakReminders()}
                  className={`rounded-md px-2.5 py-1 border text-[0.7rem] cursor-pointer transition-colors ${
                    data.streak.remindersEnabled
                      ? "bg-[var(--bg)] border-[var(--main)]/45 text-[var(--text)]"
                      : "bg-[var(--bg)] border-[var(--sub-alt)]/55 text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  reminders: {data.streak.remindersEnabled ? "on" : "off"}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-center pt-3 border-t border-[var(--bg)]">
            {/* Last 7 local days mini strip */}
            <div className="flex items-center gap-2">
              {recentStreakDays.map((day) => (
                <CustomTooltip
                  key={day.date}
                  heading={day.date}
                  detail={day.active ? "Active typing day" : day.isToday ? "No test yet today" : "No activity"}
                >
                  <div className="flex flex-col items-center gap-1">
                    <span
                      className={`w-7 h-7 rounded-[6px] border flex items-center justify-center text-[0.68rem] font-medium ${
                        day.active
                          ? "border-transparent text-[var(--bg)]"
                          : day.isToday
                          ? "bg-[var(--bg)] border-[var(--main)]/65 text-[var(--text)]"
                          : "bg-[var(--bg)] border-[var(--sub-alt)]/45 text-[var(--sub)]"
                      }`}
                      style={day.active ? { backgroundColor: accent } : undefined}
                    >
                      {day.label}
                    </span>
                  </div>
                </CustomTooltip>
              ))}
            </div>

            {/* Next milestone progress */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--sub)]">
                <span>
                  {nextMilestone ? `Next milestone: ${nextMilestone.target} days` : "All streak milestones reached"}
                </span>
                <span className="tabular-nums">
                  {nextMilestone
                    ? `${data.streak.current} / ${nextMilestone.target}d`
                    : `${data.streak.current}d`}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                <div
                  className="h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    backgroundColor: data.streak.atRisk ? "var(--error)" : accent,
                    transform: `scaleX(${nextMilestone ? nextMilestone.progress : 1})`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Primary visual moment: Full-width 12-month local activity heatmap & Personal bests */}
      {vis.showActivity && (
        <section>
          <ActivityHeatmap
            heatmap={data.heatmap}
            accent={accent}
            totalTests={data.heatmapTotal}
          />
        </section>
      )}

      {vis.showStats && (
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-sm font-medium text-[var(--text)]">Personal bests</h2>
          <div className="flex items-center gap-3 text-xs text-[var(--sub)]">
            {allSortedBests.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllBests((v) => !v)}
                className="text-[var(--main)] hover:underline cursor-pointer"
              >
                {showAllBests ? "show less" : `show all (${allSortedBests.length})`}
              </button>
            )}
            <span className="tabular-nums">
              {data.personalBests.length} {data.personalBests.length === 1 ? "language" : "languages"}
            </span>
          </div>
        </div>

        {sortedBests.length === 0 ? (
          <p className="text-xs text-[var(--sub)] py-4">No tests recorded yet</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-0 divide-y divide-[var(--bg)] sm:divide-y-0">
            {sortedBests.map((pb, idx) => (
              <div
                key={pb.language}
                className="py-2 flex items-center justify-between gap-4 text-sm border-b border-[var(--bg)]/80"
              >
                <span className="inline-flex items-center gap-2 text-[var(--text)] min-w-0 truncate">
                  <LanguageIcon
                    language={pb.language}
                    size={14}
                    className={idx === 0 ? "text-[var(--main)] shrink-0" : "text-[var(--sub)] shrink-0"}
                  />
                  <span className="truncate">{LANGUAGE_MAP[pb.language]?.name || pb.language}</span>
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
      </section>
      )}

      {/* Achievements */}
      {vis.showAchievements && (
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-sm font-medium text-[var(--text)]">Achievements</h2>
            <span className="text-xs text-[var(--sub)] tabular-nums">
              {unlockedCount} / {achievements.length} unlocked
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[var(--bg)] p-0.5 text-[0.7rem]">
            {(["all", "unlocked", "locked"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setAchFilter(f)}
                className={`px-2.5 py-1 rounded-[5px] cursor-pointer transition-colors ${
                  achFilter === f
                    ? "bg-[var(--bg-alt)] text-[var(--text)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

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
      </section>
      )}

      {/* Recent runs */}
      {vis.showActivity && (
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-x-auto">
        <div className="px-6 pt-5 pb-3 flex items-baseline justify-between gap-4">
          <h2 className="text-sm font-medium text-[var(--text)]">Recent runs</h2>
          <div className="flex items-center gap-3">
            {isAdminViewer && (
              <button
                type="button"
                onClick={() => {
                  setScoreModalInitial(null);
                  setScoreModalMode("create");
                }}
                className="inline-flex items-center gap-1 text-xs text-[var(--main)] hover:underline cursor-pointer"
              >
                <Plus size={12} />
                <span>Add score</span>
              </button>
            )}
            <span className="text-xs text-[var(--sub)] tabular-nums">
              {data.recentTests.length} {data.recentTests.length === 1 ? "run" : "runs"}
            </span>
          </div>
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
              {isAdminViewer && <th className="py-3 px-4 font-normal text-right">Admin</th>}
            </tr>
          </thead>
          <tbody>
            {data.recentTests.length === 0 ? (
              <tr>
                <td colSpan={isAdminViewer ? 8 : 7} className="py-8 text-center text-[var(--sub)]">
                  No runs saved yet
                </td>
              </tr>
            ) : (
              data.recentTests.map((t, idx) => (
                <tr
                  key={t.id}
                  className={
                    t.isFlagged
                      ? "bg-[var(--error)]/16 hover:bg-[var(--error)]/22 border-b border-[var(--error)]/20 last:border-b-0 transition-colors duration-150"
                      : "border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/45 transition-colors duration-150"
                  }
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
                    {t.isFlagged ? (
                      <>
                        {Math.round(t.wpm)}
                        <span className="ml-2 text-[0.7rem] font-medium px-1.5 py-0.5 rounded bg-[var(--error)]/20 text-[var(--error)]">
                          Flagged
                        </span>
                      </>
                    ) : (
                      <Link
                        href={`/r/${encodeURIComponent(t.id)}`}
                        className="inline-flex items-center gap-1.5 hover:underline underline-offset-4"
                        title="Open shared result"
                      >
                        <span>{Math.round(t.wpm)}</span>
                        <ExternalLink size={11} className="opacity-55" />
                      </Link>
                    )}
                  </td>
                  <td
                    className={`hidden sm:table-cell py-3 px-4 tabular-nums ${
                      t.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                    }`}
                  >
                    {Math.round(t.rawWpm)}
                  </td>
                  <td
                    className={`py-3 px-4 tabular-nums ${
                      t.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                    }`}
                  >
                    {t.accuracy.toFixed(1)}%
                  </td>
                  <td
                    className={`hidden sm:table-cell py-3 px-4 tabular-nums ${
                      t.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                    }`}
                  >
                    {Math.round(t.consistency)}%
                  </td>
                  <td
                    className={`py-3 px-4 ${
                      t.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <LanguageIcon
                        language={t.language}
                        size={13}
                        className={t.isFlagged ? "text-[var(--error)] shrink-0" : "text-[var(--sub)] shrink-0"}
                      />
                      <span>{LANGUAGE_MAP[t.language]?.name || t.language}</span>
                    </span>
                  </td>
                  <td
                    className={`py-3 px-4 ${
                      t.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                    }`}
                  >
                    {t.mode} {t.subMode}
                    {(t.mode === "custom" || t.mode === "zen") && (
                      <span className="ml-2 text-[0.65rem] px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                        unranked
                      </span>
                    )}
                  </td>
                  <td
                    className={`py-3 px-6 text-right tabular-nums ${
                      t.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                    }`}
                  >
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                  {isAdminViewer && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          title="Edit score"
                          aria-label="Edit score"
                          onClick={() => {
                            setScoreModalInitial({
                              id: t.id,
                              userId: data.adminMeta?.userId,
                              username: data.profile.username,
                              language: t.language,
                              mode: t.mode,
                              subMode: t.subMode,
                              wpm: t.wpm,
                              rawWpm: t.rawWpm,
                              accuracy: t.accuracy,
                              consistency: t.consistency,
                              durationSec: t.durationSec,
                              isFlagged: t.isFlagged,
                              flagReason: t.flagReason ?? null,
                            });
                            setScoreModalMode("edit");
                          }}
                          className="p-1 text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          title={t.isFlagged ? "Approve run" : "Flag run"}
                          aria-label={t.isFlagged ? "Approve run" : "Flag run"}
                          onClick={async () => {
                            if (t.isFlagged) {
                              const res = await fetch(
                                `/api/admin/results/${encodeURIComponent(t.id)}`,
                                {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ isFlagged: false }),
                                }
                              );
                              if (res.ok) {
                                setMsg({ kind: "ok", text: "Run approved." });
                                await reloadProfile();
                              } else {
                                setMsg({ kind: "err", text: "Could not approve run." });
                              }
                            } else {
                              setFlagReasonDraft("suspected macro / bot");
                              setFlagTargetId(t.id);
                            }
                          }}
                          className={`p-1 cursor-pointer ${
                            t.isFlagged
                              ? "text-[var(--main)] hover:opacity-80"
                              : "text-[var(--sub)] hover:text-[var(--error)]"
                          }`}
                        >
                          {t.isFlagged ? <Check size={12} /> : <Flag size={12} />}
                        </button>
                        <button
                          type="button"
                          title="Delete run"
                          aria-label="Delete run"
                          onClick={() =>
                            setConfirmState({
                              title: "delete this test result?",
                              description: `Permanently delete this ${Math.round(t.wpm)} wpm ${t.language} run and any stored replay.`,
                              confirmLabel: "delete",
                              danger: true,
                              onConfirm: async () => {
                                const res = await fetch(
                                  `/api/admin/results/${encodeURIComponent(t.id)}`,
                                  { method: "DELETE" }
                                );
                                if (res.ok) {
                                  setMsg({ kind: "ok", text: "Run deleted." });
                                  await reloadProfile();
                                } else {
                                  setMsg({ kind: "err", text: "Could not delete run." });
                                }
                              },
                            })
                          }
                          className="p-1 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
      )}

      {isOwner && (
        <>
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
          <BannerCropperModal
            open={bannerOpen}
            currentBannerUrl={data.profile.bannerUrl ?? ""}
            onClose={() => setBannerOpen(false)}
            onSaved={(nextBannerUrl) => {
              setData((prev) =>
                prev ? { ...prev, profile: { ...prev.profile, bannerUrl: nextBannerUrl } } : prev
              );
              setMsg({ kind: "ok", text: nextBannerUrl ? "Banner updated" : "Banner removed" });
            }}
          />
        </>
      )}

      {isAdminViewer && data.adminMeta && (
        <AdminScoreModal
          open={scoreModalMode !== null}
          mode={scoreModalMode ?? "create"}
          initial={scoreModalInitial}
          lockedUser={{ id: data.adminMeta.userId, username: data.profile.username }}
          onClose={() => setScoreModalMode(null)}
          onSaved={async (notice) => {
            setMsg({ kind: "ok", text: notice });
            await reloadProfile();
          }}
        />
      )}

      {flagTargetId &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[65] flex items-center justify-center px-4 bg-black/70 tc-modal-backdrop"
            onMouseDown={() => setFlagTargetId(null)}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch(`/api/admin/results/${encodeURIComponent(flagTargetId)}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    isFlagged: true,
                    flagReason: flagReasonDraft.trim() || "flagged by admin",
                  }),
                });
                if (res.ok) {
                  setMsg({ kind: "ok", text: "Run flagged." });
                  setFlagTargetId(null);
                  await reloadProfile();
                } else {
                  setMsg({ kind: "err", text: "Could not flag run." });
                }
              }}
              role="dialog"
              aria-modal="true"
              aria-label="Flag run"
              className="w-full max-w-md rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-5 flex flex-col gap-3 tc-modal-panel"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-[var(--text)]">flag test result</h2>
                <button
                  type="button"
                  onClick={() => setFlagTargetId(null)}
                  className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <input
                type="text"
                maxLength={180}
                value={flagReasonDraft}
                onChange={(e) => setFlagReasonDraft(e.target.value)}
                placeholder="reason for flagging"
                className="tc-input bg-[var(--bg-alt)] text-xs py-2"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFlagTargetId(null)}
                  className="tc-btn-subtle text-xs py-1.5 px-3"
                >
                  cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-[var(--error)] text-white text-xs font-medium cursor-pointer"
                >
                  flag run
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "confirm"}
        danger={confirmState?.danger}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </div>
  );
}
