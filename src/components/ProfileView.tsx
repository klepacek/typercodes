"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BellOff,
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
  Link2,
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
  UserCheck,
  UserMinus,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
import { LanguageIcon } from "./LanguageIcon";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { UserAvatar } from "./UserAvatar";
import { ReportModal } from "./ReportModal";
import { CustomCheckbox } from "./ui/CustomCheckbox";
import { CustomTooltip } from "./ui/CustomTooltip";
import { FloatingToast } from "./ui/FloatingToast";
import { formatLastActive, isUserRecentlyActive } from "@/lib/activity";
import {
  getNextStreakMilestone,
  getRecentStreakDays,
  getStreakResetCountdown,
  isStreakUrgent,
} from "@/lib/streaks";
import { getBrowserTzOffsetMinutes } from "@/lib/timezone";
import { formatClockDuration, formatOrdinalRank, getLevelProgress } from "@/lib/xp";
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
  type ProfileCustomization,
  type ProfilePrivacy,
  type PublicUser,
} from "@/lib/types";

interface ModePbSlot {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  language: string;
  createdAt: string;
}

interface ProfilePayload {
  privateProfile?: boolean;
  isLeaderboardChampion?: boolean;
  adminMeta?: ProfileAdminMeta;
  friendship?: "self" | "friends" | "outgoing" | "incoming" | "none";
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
    xp?: number;
    createdAt: string;
  };
  stats: {
    testsStarted?: number;
    testsCompleted?: number;
    totalTests: number;
    totalTimeSec: number;
    avgWpm: number;
    avgAcc: number;
    bestWpm: number;
    maxAccuracy: number;
    distinctLanguages: number;
    githubTests: number;
    perfectRuns?: number;
    maxConsistency?: number;
    dailyTests?: number;
  };
  modePbs?: {
    time: Record<string, ModePbSlot | null>;
    lines: Record<string, ModePbSlot | null>;
  };
  leaderboardRanks?: {
    eligible: boolean;
    totalTimeSec: number;
    time15: number | null;
    time30: number | null;
    time60: number | null;
  } | null;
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
    isPb?: boolean;
    isOverallPb?: boolean;
    flagReason?: string | null;
    createdAt: string;
  }>;
}

type EditTab = "profile" | "appearance" | "privacy" | "security";

const RING_OPTIONS: Array<{ id: ProfileAvatarRing; label: string }> = [
  { id: "subtle", label: "Subtle" },
  { id: "accent", label: "Accent" },
  { id: "double", label: "Double" },
  { id: "none", label: "None" },
];

const ACCENT_SWATCHES = [
  { hex: "", label: "Theme" },
  { hex: "#a78bfa", label: "Violet" },
  { hex: "#56f09f", label: "Mint" },
  { hex: "#4facfe", label: "Sky" },
  { hex: "#c471ed", label: "Lavender" },
  { hex: "#ff7e67", label: "Coral" },
  { hex: "#f472b6", label: "Rose" },
  { hex: "#2dd4bf", label: "Teal" },
];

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

export function ProfileView({
  username,
  viewMode = "stats",
}: {
  username: string;
  viewMode?: "stats" | "public";
}) {
  const router = useRouter();
  const { user, setUser } = useApp();
  const isAccountOwner = Boolean(user && user.username.toLowerCase() === username.toLowerCase());
  const isOwner = isAccountOwner && viewMode !== "public";

  const [data, setData] = useState<ProfilePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);

  const [manageOpen, setManageOpen] = useState(false);
  const [reportUserOpen, setReportUserOpen] = useState(false);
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
  const [showAllAchievements, setShowAllAchievements] = useState(false);
  const [achFilter, setAchFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!msg) return;
    const ms = msg.kind === "ok" ? 3000 : 4500;
    const t = window.setTimeout(() => setMsg(null), ms);
    return () => window.clearTimeout(t);
  }, [msg]);
  const [shared, setShared] = useState(false);
  const [reminderSaving, setReminderSaving] = useState(false);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [friendBusy, setFriendBusy] = useState(false);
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

  const handleFriendAction = async (
    action: "request" | "accept" | "decline" | "remove"
  ) => {
    if (!data) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/u/${data.profile.username}`)}`);
      return;
    }
    setFriendBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, username: data.profile.username }),
      });
      const j = await safeJson<{ status?: ProfilePayload["friendship"]; message?: string; error?: string }>(res, {});
      if (!res.ok) {
        setMsg({ kind: "err", text: j.error || "Could not update friendship" });
        return;
      }
      const nextStatus: ProfilePayload["friendship"] =
        action === "accept"
          ? "friends"
          : action === "request"
          ? (j.status === "friends" ? "friends" : "outgoing")
          : "none";
      setData((prev) => (prev ? { ...prev, friendship: nextStatus } : prev));
      setMsg({
        kind: "ok",
        text:
          j.message ||
          (nextStatus === "friends"
            ? `You are now friends with ${data.profile.username}`
            : nextStatus === "outgoing"
            ? `Friend request sent to ${data.profile.username}`
            : "Friend updated"),
      });
    } finally {
      setFriendBusy(false);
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
      perfectRuns: data.stats.perfectRuns ?? 0,
      maxConsistency: data.stats.maxConsistency ?? 0,
      longestStreak: data.streak?.longest ?? 0,
      dailyTests: data.stats.dailyTests ?? 0,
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
          privacy: privacyDraft,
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
      setPrivacyDraft(j.user.privacy);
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
              privacy: j.user!.privacy,
              visibility: prev.visibility
                ? {
                    ...prev.visibility,
                    showActivity: j.user!.privacy.showActivity,
                    showOgTag: j.user!.privacy.showOgTag,
                  }
                : undefined,
            }
          : prev
      );
      setManageOpen(false);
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
            bannerPreset: "none",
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

  const xpProg = getLevelProgress(data.profile.xp ?? 0);
  const testsStartedVal = data.stats.testsStarted ?? data.stats.totalTests;
  const testsCompletedVal = data.stats.testsCompleted ?? data.stats.totalTests;
  const timeTypingStr = formatClockDuration(data.stats.totalTimeSec);
  const timeSlots = ["15", "30", "60", "120"] as const;
  const linesSlots = ["6", "12", "24", "40"] as const;

  return (
    <div
      className="w-full max-w-[1320px] mx-auto py-8 flex flex-col gap-6"
      style={{ ["--profile-accent" as string]: accent }}
    >
      {isAccountOwner && viewMode === "public" && (
        <div className="rounded-lg bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-[var(--sub)]">
            Viewing your public profile as other visitors see it
          </span>
          <Link
            href="/profile"
            className="text-[var(--main)] hover:underline font-medium"
          >
            open user stats &rarr;
          </Link>
        </div>
      )}
      {/* Monkeytype-style Hero Profile Card */}
      <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 overflow-hidden flex flex-col">
        {data.profile.bannerUrl && (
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
                <Camera size={12} strokeWidth={1.85} />
                <span>Change banner</span>
              </button>
            )}
          </div>
        )}

        <div className="p-5 sm:p-6 flex flex-col gap-5">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_auto] gap-6 items-center">
            {/* Left: Avatar, identity, XP bar & metadata */}
            <div className="flex flex-col gap-3.5 min-w-0">
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative shrink-0 group">
                  <div
                    className={`w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg)] ${
                      custom.avatarRing === "subtle" ? "border border-[var(--sub-alt)]/70" : ""
                    }`}
                    style={getAvatarRingStyle(custom.avatarRing, accent)}
                  >
                    <UserAvatar
                      src={avatarSrc}
                      githubHandle={data.profile.githubHandle}
                      username={data.profile.username}
                      size={80}
                      alt={`${data.profile.username} avatar`}
                    />
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setAvatarOpen(true)}
                      aria-label="Upload profile picture"
                      title="Upload and crop avatar"
                      className="absolute inset-0 rounded-full bg-black/65 opacity-0 group-hover:opacity-100 focus:opacity-100 flex flex-col items-center justify-center gap-1 text-xs text-[var(--text)] transition-opacity duration-150 cursor-pointer"
                    >
                      <Camera size={16} strokeWidth={1.75} />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-medium text-[var(--text)] tracking-[-0.01em] truncate">
                      {data.profile.username}
                    </h1>
                    {isCreator ? (
                      <UserTag icon="crown" label="Creator" size="sm" />
                    ) : data.profile.role === "admin" ? (
                      <UserTag icon="shield" label="Admin" size="sm" />
                    ) : null}
                    {data.profile.isOg && vis.showOgTag !== false && (
                      <UserTag icon="award" label="OG" size="sm" />
                    )}
                    {isChampion ? (
                      <UserTag
                        icon={tier.icon}
                        label={tier.label}
                        size="sm"
                        rgb
                        title={`#1 on leaderboard · ${tier.label}`}
                      />
                    ) : !hasRoleTag ? (
                      <UserTag icon={tier.icon} label={tier.label} size="sm" />
                    ) : null}
                    {data.profile.customTag && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-[var(--bg)] border border-[var(--sub-alt)]/70 text-[0.68rem] text-[var(--sub)] leading-none">
                        {data.profile.customTag}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-[var(--sub)]">Joined {joined}</div>

                  {vis.showStats && (
                    <CustomTooltip
                      className="block w-full max-w-[260px]"
                      heading={`Level ${xpProg.level}`}
                      detail={`${xpProg.totalXp.toLocaleString()} total XP · ${xpProg.xpForNext - xpProg.xpIntoLevel} XP to level ${xpProg.level + 1}`}
                    >
                      <div className="flex items-center gap-2.5 text-xs tabular-nums pt-0.5">
                        <span className="text-[var(--text)] font-medium shrink-0">
                          {xpProg.level}
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                          <div
                            className="h-full w-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out-expo)]"
                            style={{
                              backgroundColor: accent,
                              transform: `scaleX(${Math.max(0.02, xpProg.progressRatio)})`,
                            }}
                          />
                        </div>
                        <span className="text-[0.7rem] text-[var(--sub)] shrink-0">
                          {xpProg.xpIntoLevel}/{xpProg.xpForNext}
                        </span>
                      </div>
                    </CustomTooltip>
                  )}
                </div>
              </div>

              {(data.profile.bio || isCreator || custom.pinnedQuote) && (
                <div className="flex flex-col gap-1">
                  {data.profile.bio ? (
                    <p className="text-xs text-[var(--text)]/85 max-w-xl leading-relaxed">
                      {data.profile.bio}
                    </p>
                  ) : isCreator ? (
                    <p className="text-xs text-[var(--sub)] max-w-xl leading-relaxed">
                      Founder of typer.codes
                    </p>
                  ) : null}
                  {custom.pinnedQuote && (
                    <p className="text-xs italic text-[var(--sub)] flex items-center gap-1.5 max-w-xl">
                      <Quote size={11} className="shrink-0 opacity-75 not-italic" />
                      <span className="truncate">{custom.pinnedQuote}</span>
                    </p>
                  )}
                </div>
              )}

              {(custom.keyboard ||
                custom.favoriteLang ||
                data.profile.githubHandle ||
                data.profile.discordUsername ||
                custom.twitterHandle ||
                custom.website) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--sub)]">
                  {custom.keyboard && (
                    <span className="inline-flex items-center gap-1.5">
                      <Keyboard size={12} strokeWidth={1.85} className="shrink-0" />
                      <span className="text-[var(--text)]/85">{custom.keyboard}</span>
                    </span>
                  )}
                  {custom.favoriteLang && (
                    <span className="inline-flex items-center gap-1.5">
                      <LanguageIcon
                        language={custom.favoriteLang}
                        size={12}
                        style={{ color: accent }}
                      />
                      <span className="text-[var(--text)]/85">
                        {LANGUAGE_MAP[custom.favoriteLang]?.name || custom.favoriteLang}
                      </span>
                    </span>
                  )}
                  {data.profile.githubHandle && (
                    <a
                      href={`https://github.com/${encodeURIComponent(data.profile.githubHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[var(--text)]/85 hover:text-[var(--main)] transition-colors"
                    >
                      <GithubIcon size={12} className="shrink-0" />
                      <span>{data.profile.githubHandle}</span>
                    </a>
                  )}
                  {data.profile.discordUsername && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--text)]/85">
                      <DiscordIcon size={12} className="shrink-0" />
                      <span>@{data.profile.discordUsername}</span>
                    </span>
                  )}
                  {custom.twitterHandle && (
                    <a
                      href={`https://x.com/${encodeURIComponent(custom.twitterHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text)]/85 hover:text-[var(--main)] transition-colors"
                    >
                      <span>x/{custom.twitterHandle}</span>
                    </a>
                  )}
                  {custom.website && (
                    <a
                      href={custom.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text)]/85 hover:text-[var(--main)] transition-colors"
                    >
                      <Globe size={12} strokeWidth={1.85} />
                      <span>{cleanWebsiteHost}</span>
                    </a>
                  )}
                </div>
              )}

              {isAdminViewer && data.adminMeta && (() => {
                const online = isUserRecentlyActive(data.adminMeta.lastActiveAt);
                const rel = formatLastActive(data.adminMeta.lastActiveAt);
                const exact = data.adminMeta.lastActiveAt
                  ? `Last seen ${new Date(data.adminMeta.lastActiveAt).toLocaleString()}`
                  : "No recorded activity yet.";
                return (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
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
                        banned{data.adminMeta.banReason ? `: ${data.adminMeta.banReason}` : ""}
                      </span>
                    )}
                    {data.adminMeta.isPrivate && (
                      <span className="text-[var(--sub)]">private profile</span>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Middle: Monkeytype 3-metric block */}
            {vis.showStats && (
              <div className="grid grid-cols-3 gap-6 sm:gap-10 lg:border-l lg:border-[var(--bg)] lg:pl-8 py-1">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-[var(--sub)]">tests started</span>
                  <span className="text-2xl sm:text-[1.75rem] font-medium text-[var(--text)] tabular-nums leading-none">
                    {testsStartedVal}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-[var(--sub)]">tests completed</span>
                  <span className="text-2xl sm:text-[1.75rem] font-medium text-[var(--text)] tabular-nums leading-none">
                    {testsCompletedVal}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-[var(--sub)]">time typing</span>
                  <span className="text-2xl sm:text-[1.75rem] font-medium text-[var(--text)] tabular-nums leading-none">
                    {timeTypingStr}
                  </span>
                </div>
              </div>
            )}

            {/* Right: Minimal icon rail matching Monkeytype */}
            <div className="flex flex-row lg:flex-col items-center justify-end gap-2 lg:border-l lg:border-[var(--bg)] lg:pl-5 shrink-0">
              {isOwner ? (
                <CustomTooltip heading="edit profile" detail="Edit bio, keyboard, links, badge, and visibility.">
                  <button
                    type="button"
                    aria-label="Edit profile"
                    onClick={() => {
                      setEditTab("profile");
                      setManageOpen(true);
                      setMsg(null);
                    }}
                    className="tc-icon-btn p-2 rounded-lg text-[var(--sub)] hover:text-[var(--main)] hover:bg-[var(--bg)] cursor-pointer"
                  >
                    <Pencil size={16} strokeWidth={1.85} />
                  </button>
                </CustomTooltip>
              ) : (
                <CustomTooltip
                  heading={
                    data.friendship === "friends"
                      ? "remove friend"
                      : data.friendship === "outgoing"
                      ? "cancel request"
                      : data.friendship === "incoming"
                      ? "accept friend request"
                      : "add friend"
                  }
                  detail="Connect on friends list and friends leaderboard."
                >
                  <button
                    type="button"
                    disabled={friendBusy}
                    aria-label="Friend action"
                    onClick={() =>
                      void handleFriendAction(
                        data.friendship === "friends" || data.friendship === "outgoing"
                          ? "remove"
                          : data.friendship === "incoming"
                          ? "accept"
                          : "request"
                      )
                    }
                    className={`tc-icon-btn p-2 rounded-lg hover:bg-[var(--bg)] cursor-pointer ${
                      data.friendship === "friends"
                        ? "text-[var(--main)] hover:text-[var(--error)]"
                        : "text-[var(--sub)] hover:text-[var(--main)]"
                    }`}
                  >
                    {data.friendship === "friends" ? (
                      <UserCheck size={16} strokeWidth={1.85} />
                    ) : data.friendship === "outgoing" ? (
                      <UserMinus size={16} strokeWidth={1.85} />
                    ) : (
                      <UserPlus size={16} strokeWidth={1.85} />
                    )}
                  </button>
                </CustomTooltip>
              )}

              {!isAccountOwner && (
                <CustomTooltip heading="report user" detail="Flag suspicious scores or profile content for review.">
                  <button
                    type="button"
                    aria-label="Report user"
                    onClick={() => setReportUserOpen(true)}
                    className="tc-icon-btn p-2 rounded-lg text-[var(--sub)] hover:text-[var(--error)] hover:bg-[var(--bg)] cursor-pointer"
                  >
                    <Flag size={16} strokeWidth={1.85} />
                  </button>
                </CustomTooltip>
              )}

              <CustomTooltip heading="copy profile link" detail="Share direct URL to this profile.">
                <button
                  type="button"
                  aria-label="Copy profile link"
                  onClick={handleShareProfile}
                  className="tc-icon-btn p-2 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)] cursor-pointer"
                >
                  {shared ? (
                    <Check size={16} strokeWidth={1.85} className="text-[var(--main)]" />
                  ) : (
                    <Link2 size={16} strokeWidth={1.85} />
                  )}
                </button>
              </CustomTooltip>

              <CustomTooltip heading="download png card" detail="Download profile summary image.">
                <a
                  href={`/api/og/profile/${encodeURIComponent(data.profile.username)}?v=9`}
                  download={`typercodes-${data.profile.username}.png`}
                  aria-label="Download profile PNG card"
                  className="tc-icon-btn p-2 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
                >
                  <Download size={16} strokeWidth={1.85} />
                </a>
              </CustomTooltip>
            </div>
          </div>

          {isAdminViewer && data.adminMeta && user && (
            <div className="pt-3 border-t border-[var(--bg)] flex justify-end">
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
            </div>
          )}
        </div>
      </section>

      {/* Leaderboard Ranks Banner */}
      {vis.showStats && data.leaderboardRanks && (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[var(--sub)]">
            <Crown size={14} strokeWidth={1.85} className="text-[var(--main)]" />
            <span>All-Time Code Leaderboards</span>
          </div>
          {data.leaderboardRanks.eligible ? (
            <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
              <span>
                <span className="text-[var(--sub)]">time 15: </span>
                <span className="text-[var(--text)] font-medium">
                  {data.leaderboardRanks.time15 ? formatOrdinalRank(data.leaderboardRanks.time15) : "-"}
                </span>
              </span>
              <span>
                <span className="text-[var(--sub)]">time 30: </span>
                <span className="text-[var(--text)] font-medium">
                  {data.leaderboardRanks.time30 ? formatOrdinalRank(data.leaderboardRanks.time30) : "-"}
                </span>
              </span>
              <span>
                <span className="text-[var(--sub)]">time 60: </span>
                <span className="text-[var(--text)] font-medium">
                  {data.leaderboardRanks.time60 ? formatOrdinalRank(data.leaderboardRanks.time60) : "-"}
                </span>
              </span>
            </div>
          ) : (
            <span className="text-xs text-[var(--sub)] tabular-nums">
              Type {formatClockDuration(Math.max(0, 600 - data.leaderboardRanks.totalTimeSec))} more to reach 10m eligibility
            </span>
          )}
        </section>
      )}

      {/* 2-Column Mode Personal Bests Grid */}
      {vis.showStats && data.modePbs && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[
            { title: "seconds", slots: timeSlots, map: data.modePbs.time },
            { title: "lines", slots: linesSlots, map: data.modePbs.lines },
          ].map((group) => (
            <div
              key={group.title}
              className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-5 sm:px-6 sm:py-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center"
            >
              {group.slots.map((slot) => {
                const pb = group.map[slot];
                const langName = pb ? LANGUAGE_MAP[pb.language as LanguageId]?.name || pb.language : "";
                const dateStr = pb
                  ? new Date(pb.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "";
                return (
                  <CustomTooltip
                    key={slot}
                    heading={`${slot} ${group.title}`}
                    detail={
                      pb
                        ? `${pb.wpm.toFixed(2)} wpm · ${pb.accuracy.toFixed(2)}% acc · ${pb.rawWpm.toFixed(2)} raw · ${langName} · ${dateStr}`
                        : "No ranked test completed in this mode yet"
                    }
                  >
                    <div className="flex flex-col items-center gap-1 cursor-default py-1">
                      <span className="text-[0.72rem] text-[var(--sub)]">
                        {slot} {group.title}
                      </span>
                      <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-tight">
                        {pb ? Math.round(pb.wpm) : "-"}
                      </span>
                      <span className="text-xs text-[var(--sub)] tabular-nums">
                        {pb ? `${Math.round(pb.accuracy)}%` : "-"}
                      </span>
                    </div>
                  </CustomTooltip>
                );
              })}
            </div>
          ))}
        </section>
      )}

      {/* Compact Horizontal Streak Bar */}
      {vis.showStats && data.streak && (() => {
        const streakUrgent = isStreakUrgent(Boolean(data.streak.atRisk), new Date(), tzOffset);
        const resetCountdown = getStreakResetCountdown(new Date(), tzOffset);
        const currentStreak = data.streak.current;

        return (
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 px-5 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <span
                className={`inline-flex items-center gap-1.5 text-base font-medium tabular-nums ${
                  streakUrgent
                    ? "text-[var(--error)]"
                    : currentStreak > 0
                    ? "text-[var(--main)]"
                    : "text-[var(--text)]"
                }`}
              >
                <Flame size={16} strokeWidth={1.85} />
                <span>{currentStreak}d streak</span>
              </span>
              <span className="text-xs text-[var(--sub)] tabular-nums">
                best {data.streak.longest}d
              </span>
              <span
                className={`text-xs ${
                  streakUrgent
                    ? "text-[var(--error)]"
                    : data.streak.activeToday
                    ? "text-[var(--main)]"
                    : "text-[var(--sub)]"
                }`}
              >
                {streakUrgent
                  ? `at risk (${resetCountdown} left)`
                  : data.streak.atRisk && currentStreak > 0
                  ? "type today to extend"
                  : data.streak.activeToday
                  ? "secured today"
                  : "complete a ranked test today"}
              </span>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <div className="flex items-center gap-1">
                {recentStreakDays.map((day) => (
                  <CustomTooltip
                    key={day.date}
                    heading={day.date}
                    detail={day.active ? "Active typing day" : day.isToday ? "Today" : "No activity"}
                  >
                    <span
                      className={`w-6 h-6 rounded-md text-[0.66rem] font-medium flex items-center justify-center border cursor-default ${
                        day.active
                          ? "bg-[var(--main)]/15 border-[var(--main)]/45 text-[var(--main)]"
                          : day.isToday
                          ? "bg-[var(--bg)] border-[var(--sub)]/60 text-[var(--text)]"
                          : "bg-[var(--bg)] border-[var(--sub-alt)]/40 text-[var(--sub)]"
                      }`}
                    >
                      {day.label}
                    </span>
                  </CustomTooltip>
                ))}
              </div>
              {isOwner && (
                <CustomTooltip
                  heading={data.streak.remindersEnabled ? "Streak reminders on" : "Streak reminders off"}
                  detail={
                    data.streak.remindersEnabled
                      ? "Click to disable daily streak email reminders"
                      : "Click to enable daily streak email reminders"
                  }
                >
                  <button
                    type="button"
                    disabled={reminderSaving}
                    onClick={() => void handleToggleStreakReminders()}
                    aria-label="Toggle daily streak email reminders"
                    className={`tc-icon-btn p-1.5 rounded-lg cursor-pointer disabled:opacity-50 ${
                      data.streak.remindersEnabled
                        ? "text-[var(--main)] hover:bg-[var(--bg)]"
                        : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
                    }`}
                  >
                    {data.streak.remindersEnabled ? (
                      <Bell size={14} strokeWidth={1.85} />
                    ) : (
                      <BellOff size={14} strokeWidth={1.85} />
                    )}
                  </button>
                </CustomTooltip>
              )}
            </div>
          </section>
        );
      })()}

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
          <div className="flex items-center gap-2">
            {visibleAchievements.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAllAchievements((v) => !v)}
                className="text-xs text-[var(--main)] hover:underline cursor-pointer mr-1"
              >
                {showAllAchievements ? "show less" : `show all (${visibleAchievements.length})`}
              </button>
            )}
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(showAllAchievements ? visibleAchievements : visibleAchievements.slice(0, 12)).map((ach) => {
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
              data.recentTests.map((t) => (
                <tr
                  key={t.id}
                  className={
                    t.isFlagged
                      ? "bg-[var(--error)]/16 hover:bg-[var(--error)]/22 border-b border-[var(--error)]/20 last:border-b-0 transition-colors duration-150"
                      : t.isPb
                      ? "bg-[var(--main)]/[0.06] hover:bg-[var(--main)]/[0.1] border-l-2 border-l-[var(--main)] border-b border-[var(--bg)]/60 last:border-b-0 transition-colors duration-150"
                      : "border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/45 transition-colors duration-150"
                  }
                >
                  <td
                    className={`py-3 px-6 font-medium tabular-nums ${
                      t.isFlagged
                        ? "text-[var(--error)]"
                        : t.isPb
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
                        title={t.isPb ? "Personal best, open shared result" : "Open shared result"}
                      >
                        <span>{Math.round(t.wpm)}</span>
                        {t.isPb && (
                          <span className="text-[0.65rem] font-medium px-1.5 py-0.5 rounded bg-[var(--main)] text-[var(--bg)] leading-none">
                            PB
                          </span>
                        )}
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
                    {(t.mode === "custom" ||
                      t.mode === "zen" ||
                      (t.mode === "time" && !["15", "30", "60", "120"].includes(t.subMode))) && (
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

      {isOwner && manageOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 tc-modal-backdrop"
          onMouseDown={() => setManageOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit Profile"
            className="w-full max-w-[480px] max-h-[86vh] rounded-2xl bg-[var(--bg)] border border-[var(--sub-alt)] flex flex-col overflow-hidden tc-modal-panel"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[var(--sub-alt)]/60 flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-[var(--text)]">Edit Profile</h2>
              <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-alt)] p-0.5 text-[0.7rem]">
                {(
                  [
                    { id: "profile", label: "profile" },
                    { id: "appearance", label: "style" },
                    { id: "privacy", label: "privacy" },
                    { id: "security", label: "security" },
                  ] as Array<{ id: EditTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEditTab(t.id)}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      editTab === t.id
                        ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                        : "text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setManageOpen(false)}
                className="tc-icon-btn p-1 rounded-lg text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
              >
                <X size={16} strokeWidth={1.85} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {editTab === "profile" && (
                <form onSubmit={handleSaveProfile} className="flex flex-col gap-4 text-xs">
                  <div className="flex flex-col gap-1">
                    <span className="text-[var(--sub)]">name</span>
                    <p className="text-[var(--text)]/90 leading-relaxed">
                      To update your name, go to{" "}
                      <Link
                        href="/settings#account"
                        onClick={() => setManageOpen(false)}
                        className="text-[var(--main)] hover:underline"
                      >
                        Account Settings &gt; Account
                      </Link>
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">avatar</span>
                    <p className="text-[var(--text)]/90 leading-relaxed">
                      Upload a custom cropped avatar or sync your profile picture from Discord.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setManageOpen(false);
                        setAvatarOpen(true);
                      }}
                      className="tc-mt-btn bg-[var(--bg-alt)] w-fit text-xs py-1.5 px-3"
                    >
                      <Camera size={13} strokeWidth={1.85} />
                      <span>Upload &amp; crop avatar</span>
                    </button>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">bio</span>
                    <textarea
                      value={bioDraft}
                      onChange={(e) => setBioDraft(e.target.value.slice(0, 250))}
                      rows={3}
                      maxLength={250}
                      placeholder="Short bio..."
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2.5 resize-y"
                    />
                    <span className="text-[0.7rem] text-[var(--sub)] tabular-nums">
                      {bioDraft.length}/250
                    </span>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">keyboard</span>
                    <textarea
                      value={styleDraft.keyboard}
                      onChange={(e) =>
                        setStyleDraft((s) => ({ ...s, keyboard: e.target.value.slice(0, 75) }))
                      }
                      rows={2}
                      maxLength={75}
                      placeholder="e.g. HHKB Hybrid, 45g Topre"
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2.5 resize-y"
                    />
                    <span className="text-[0.7rem] text-[var(--sub)] tabular-nums">
                      {styleDraft.keyboard.length}/75
                    </span>
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">github</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--sub)] shrink-0">https://github.com/</span>
                      <input
                        type="text"
                        value={ghDraft}
                        onChange={(e) => setGhDraft(e.target.value)}
                        placeholder="username"
                        className="tc-input bg-[var(--bg-alt)] text-xs py-2 flex-1"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">twitter</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--sub)] shrink-0">https://x.com/</span>
                      <input
                        type="text"
                        value={styleDraft.twitterHandle}
                        maxLength={32}
                        onChange={(e) =>
                          setStyleDraft((s) => ({
                            ...s,
                            twitterHandle: e.target.value.replace(/^@/, ""),
                          }))
                        }
                        placeholder="handle"
                        className="tc-input bg-[var(--bg-alt)] text-xs py-2 flex-1"
                      />
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">website</span>
                    <input
                      type="url"
                      value={styleDraft.website}
                      maxLength={120}
                      onChange={(e) =>
                        setStyleDraft((s) => ({ ...s, website: e.target.value }))
                      }
                      placeholder="https://example.com"
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                    />
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">badge</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {data.profile.isOg ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPrivacyDraft((p) => ({ ...p, showOgTag: false }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                              !privacyDraft.showOgTag
                                ? "bg-[var(--sub-alt)] text-[var(--text)] font-medium"
                                : "bg-[var(--bg-alt)] text-[var(--sub)]"
                            }`}
                          >
                            none
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPrivacyDraft((p) => ({ ...p, showOgTag: true }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                              privacyDraft.showOgTag
                                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                                : "bg-[var(--bg-alt)] text-[var(--sub)]"
                            }`}
                          >
                            OG
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-alt)] text-[var(--sub)] text-xs w-fit">
                          none
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[var(--sub)]">favorite language</span>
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

                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="text-[var(--sub)]">public activity</span>
                    <CustomCheckbox
                      checked={privacyDraft.showActivity}
                      onChange={(checked) =>
                        setPrivacyDraft((p) => ({ ...p, showActivity: checked }))
                      }
                      label="Include test activity graph on your public profile."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={styleSaving}
                    className="tc-btn-primary w-full py-2.5 text-xs mt-2"
                  >
                    {styleSaving ? "saving..." : "save"}
                  </button>
                </form>
              )}

              {editTab === "appearance" && (
                <form onSubmit={handleSaveAppearance} className="flex flex-col gap-5 text-xs">
                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">custom banner (1500x300)</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setManageOpen(false);
                          setBannerOpen(true);
                        }}
                        className="tc-mt-btn bg-[var(--bg-alt)] text-xs py-2 px-3.5"
                      >
                        <Upload size={13} strokeWidth={1.85} />
                        <span>{data.profile.bannerUrl ? "Change banner" : "Upload banner"}</span>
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
                          className="tc-btn-subtle bg-[var(--bg-alt)] text-[var(--error)] text-xs py-2 px-3.5"
                        >
                          Remove banner
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">accent color</span>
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
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-alt)] border cursor-pointer transition-colors ${
                              active
                                ? "border-[var(--text)] text-[var(--text)]"
                                : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: sw.hex || "var(--main)" }}
                            />
                            <span>{sw.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[var(--sub)]">avatar ring</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {RING_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setStyleDraft((s) => ({ ...s, avatarRing: opt.id }))
                          }
                          className={`px-3 py-1.5 rounded-lg bg-[var(--bg-alt)] border cursor-pointer transition-colors ${
                            styleDraft.avatarRing === opt.id
                              ? "border-[var(--main)] text-[var(--text)]"
                              : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={styleSaving}
                    className="tc-btn-primary w-full py-2.5 text-xs"
                  >
                    {styleSaving ? "saving..." : "save appearance"}
                  </button>
                </form>
              )}

              {editTab === "privacy" && (
                <div className="flex flex-col gap-3 text-xs">
                  {(
                    [
                      { key: "isPrivate", label: "Private profile", desc: "Hide your profile from others" },
                      { key: "showStats", label: "Show stats & bests", desc: "Display WPM, rank & PBs" },
                      { key: "showActivity", label: "Show activity & runs", desc: "Display heatmap & recent runs" },
                      { key: "showAchievements", label: "Show achievements", desc: "Display unlocked badges" },
                      { key: "showGithub", label: "Show GitHub handle", desc: "Link your GitHub account" },
                      { key: "showOnLeaderboard", label: "Appear on leaderboards", desc: "Include scores on global boards" },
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
                            ? "bg-[var(--bg-alt)] border-[var(--main)]/45 text-[var(--text)]"
                            : "bg-[var(--bg-alt)] border-transparent text-[var(--sub)]"
                        }`}
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-medium">{item.label}</span>
                          <span className="text-[0.68rem] text-[var(--sub)]">{item.desc}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[0.65rem] font-medium shrink-0 ${
                            active ? "bg-[var(--main)] text-[var(--bg)]" : "bg-[var(--bg)] text-[var(--sub)]"
                          }`}
                        >
                          {active ? "on" : "off"}
                        </span>
                      </button>
                    );
                  })}

                  <div className="rounded-lg bg-[var(--bg-alt)] p-3.5 flex flex-col gap-2.5 mt-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text)]">
                        <DiscordIcon size={13} />
                        <span>Discord integration</span>
                      </span>
                      {data.profile.discordLinked && data.profile.discordUsername && (
                        <span className="text-[0.7rem] text-[var(--sub)]">
                          @{data.profile.discordUsername}
                        </span>
                      )}
                    </div>
                    {data.profile.discordLinked ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={discordBusy}
                          onClick={handleDiscordSync}
                          className="tc-mt-btn bg-[var(--bg)] text-xs py-1.5 px-3"
                        >
                          {discordBusy ? "Syncing..." : "Sync roles"}
                        </button>
                        <button
                          type="button"
                          disabled={discordBusy}
                          onClick={() =>
                            setConfirmState({
                              title: "disconnect discord?",
                              description: "Stop syncing Discord roles.",
                              confirmLabel: "disconnect",
                              danger: true,
                              onConfirm: handleDiscordDisconnect,
                            })
                          }
                          className="px-3 py-1.5 rounded-md border border-[var(--error)]/40 text-[var(--error)] text-xs cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </div>
                    ) : (
                      <a
                        href="/api/auth/discord/connect"
                        className="tc-btn-primary text-xs py-1.5 px-3.5 w-fit inline-flex items-center gap-1.5"
                      >
                        <DiscordIcon size={13} />
                        <span>Connect Discord</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {editTab === "security" && (
                <div className="flex flex-col gap-6 text-xs">
                  <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
                    <div className="text-sm font-medium text-[var(--text)]">Change password</div>
                    <input
                      type="password"
                      value={curPw}
                      onChange={(e) => setCurPw(e.target.value)}
                      placeholder="Current password"
                      required
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                    />
                    <input
                      type="password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="New password (min 8 chars)"
                      minLength={8}
                      required
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                    />
                    <button type="submit" className="tc-btn-subtle bg-[var(--bg-alt)] text-xs py-2">
                      Update password
                    </button>
                  </form>

                  <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3 pt-4 border-t border-[var(--sub-alt)]/50">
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
                      className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                    />
                    <button
                      type="submit"
                      className="py-2 px-3 rounded-lg bg-[var(--bg-alt)] text-[var(--error)] border border-[var(--error)]/30 hover:bg-[var(--error)] hover:text-white transition-colors duration-150 cursor-pointer"
                    >
                      Delete my account
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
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
      <FloatingToast toast={msg} onDismiss={() => setMsg(null)} />
      <ReportModal
        open={reportUserOpen}
        targetType="user"
        targetId={data.profile.username}
        targetUsername={data.profile.username}
        title={`Report ${data.profile.username}`}
        onClose={() => setReportUserOpen(false)}
      />
    </div>
  );
}
