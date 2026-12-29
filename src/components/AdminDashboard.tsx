"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Ban,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Eraser,
  Eye,
  Flag,
  Flower2,
  Ghost,
  GitBranch,
  Heart,
  LogOut,
  Megaphone,
  Monitor,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Smartphone,
  Smile,
  Snowflake,
  Sparkles,
  Sun,
  Tablet,
  Tag,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { AdminMfaCard } from "./AdminMfaCard";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { AdminScoreModal, type AdminScoreInitial } from "./ui/AdminScoreModal";
import { ReplayPlayer } from "./ReplayPlayer";
import type { ReplayFrame } from "@/lib/replay";
import { safeJson } from "@/lib/http";
import { APP_VERSION } from "@/lib/changelog";
import { LANGUAGES } from "@/lib/languages";
import {
  formatMonthDay,
  getScheduledSeason,
  getUtcMonthDay,
  isValidMonthDay,
  resolveEffectiveSeason,
  SEASONS,
  SEASON_MAP,
} from "@/lib/seasons";
import { getSeasonalThemesFor, getVisibleThemes, THEMES } from "@/lib/themes";
import {
  ALL_ACHIEVEMENT_DEFS,
  TYPING_TIERS,
  inferCustomTagIcon,
  isCreatorUsername,
  resolveTypingTier,
} from "@/lib/gamification";
import { parseFlagReason, type FlagSeverity } from "@/lib/scoring";
import { UserTag } from "./UserTag";
import { CustomSelect } from "./ui/CustomSelect";
import { CustomCheckbox } from "./ui/CustomCheckbox";
import { CustomNumberInput } from "./ui/CustomNumberInput";
import { PlayerPicker } from "./ui/PlayerPicker";
import {
  DEFAULT_PROFILE_CUSTOMIZATION,
  DEFAULT_PROFILE_PRIVACY,
  DEFAULT_SEASONAL_SCHEDULE,
  type AnnouncementCategory,
  type AnnouncementDTO,
  type AnnouncementPlacement,
  type AnnouncementVariant,
  type GithubSourceDTO,
  type LanguageId,
  type ProfileAvatarRing,
  type ProfileBannerPreset,
  type ProfileCustomization,
  type ProfilePrivacy,
  type SeasonalSchedule,
  type SeasonId,
  type SiteSettingsDTO,
  type TrollConfig,
} from "@/lib/types";

type TabId =
  | "overview"
  | "users"
  | "sessions"
  | "troll"
  | "announcements"
  | "sources"
  | "results"
  | "moderation"
  | "settings"
  | "system"
  | "backups";

interface SystemInfoData {
  version: string;
  driver: "d1" | "sqlite";
  dbPingMs: number;
  caches: {
    settingsCached: boolean;
    announcementsCached: boolean;
    ttlSec: number;
  };
  counts: {
    users: number;
    bannedUsers: number;
    sessions: number;
    activeSessions: number;
    expiredSessions: number;
    testResults: number;
    guestResults: number;
    flaggedResults: number;
    emailVerificationCodes: number;
    analyticsEvents: number;
    announcements: number;
    activeAnnouncements: number;
    githubSources: number;
    snippetCache: number;
    rateLimits: number;
    expiredRateLimits: number;
    passwordResetTokens: number;
    expiredResetTokens: number;
    auditLogs: number;
    oauthAccounts: number;
    userNotifications?: number;
    resultReplays?: number;
  };
}

interface AdminSessionRow {
  id: string;
  userId: string;
  username: string;
  role: "user" | "admin";
  avatarUrl?: string;
  githubHandle?: string;
  userAgent: string;
  browser?: string;
  os?: string;
  deviceType?: "desktop" | "mobile" | "tablet";
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

function formatRelPast(iso: string): string {
  const ms = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatRelFuture(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "expired";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `in ${Math.max(1, mins)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `in ${days}d`;
}

function SessionDeviceIcon({ type }: { type?: "desktop" | "mobile" | "tablet" }) {
  if (type === "mobile") return <Smartphone size={14} className="text-[var(--sub)] shrink-0" />;
  if (type === "tablet") return <Tablet size={14} className="text-[var(--sub)] shrink-0" />;
  return <Monitor size={14} className="text-[var(--sub)] shrink-0" />;
}

interface AdminResultRow {
  id: string;
  userId?: string | null;
  username: string;
  isGuest: boolean;
  language: string;
  mode: string;
  subMode: string;
  source: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  isFlagged: boolean;
  flagReason: string | null;
  createdAt: string;
}

interface TrollOverviewData {
  globalTroll: TrollConfig | null;
  activeUserTrolls: Array<{ id: string; username: string; troll: TrollConfig }>;
  users: Array<{
    id: string;
    username: string;
    role: string;
    avatarUrl?: string;
    githubHandle?: string;
  }>;
}

type AnalyticsRange = "24h" | "7d" | "14d" | "30d" | "all";
type DeviceFilter = "all" | "desktop" | "mobile" | "tablet";
type PlayerFilter = "all" | "users" | "guests";

interface OverviewData {
  driver?: "d1" | "sqlite";
  filters?: {
    range: AnalyticsRange;
    device: DeviceFilter;
    country: string;
    language: string;
    playerType: PlayerFilter;
    excludeAdmin: boolean;
  };
  filterOptions?: {
    countries: string[];
    languages: string[];
  };
  metrics: {
    uniqueVisitors: number;
    returningVisitors: number;
    sessions: number;
    pageViews: number;
    pagesPerSession: number;
    bounceRate: number;
    engagementRate: number;
    testsStarted: number;
    testsCompleted: number;
    completionRate: number;
    signedInTests: number;
    guestTests: number;
    avgWpm: number;
    avgAccuracy: number;
    totalTypingSec: number;
    totalUsers: number;
    newUsersInRange: number;
    activeAnnouncements: number;
    flaggedCount: number;
    cachedSnippets: number;
  };
  funnel: {
    visited: number;
    started: number;
    completed: number;
    signedUp: number;
  };
  trendGranularity: "hour" | "day";
  trend: Array<{
    bucket: string;
    label: string;
    visitors: number;
    pageViews: number;
    started: number;
    completed: number;
    signups: number;
  }>;
  topPages: Array<{ path: string; views: number; visitors: number }>;
  topReferrers: Array<{ host: string; views: number; visitors: number }>;
  topCountries: Array<{ country: string; visitors: number; views: number }>;
  byDevice: Array<{ device: string; visitors: number }>;
  byBrowser: Array<{ browser: string; visitors: number }>;
  byLanguage: Array<{ language: string; count: number; avgWpm: number; guestCount?: number }>;
  byMode: Array<{ mode: string; count: number }>;
  bySource: Array<{ source: string; count: number }>;
  recentTests: Array<{
    id: string;
    username: string;
    isGuest: boolean;
    language: string;
    mode: string;
    subMode: string;
    source: string;
    wpm: number;
    accuracy: number;
    durationSec: number;
    isFlagged: boolean;
    createdAt: string;
  }>;
  flaggedResults: Array<{
    id: string;
    userId: string | null;
    username: string;
    language: string;
    mode: string;
    subMode: string;
    wpm: number;
    rawWpm: number;
    accuracy: number;
    consistency: number;
    charsCorrect: number;
    charsIncorrect: number;
    charsExtra: number;
    charsMissed: number;
    durationSec: number;
    flagReason: string;
    cleanAvgWpm: number | null;
    flaggedCount: number;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    adminUsername: string;
    action: string;
    targetType: string;
    targetId: string | null;
    details: string;
    createdAt: string;
  }>;
}

interface AdminMessageRow {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string;
  role: "user" | "admin";
  category: "inbox" | "notification";
  tag: string;
  title: string;
  message: string;
  linkText: string | null;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  isBanned: boolean;
  banReason?: string;
  customTag?: string;
  bio?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  githubHandle?: string;
  levelOverride?: string;
  grantedAchievements?: string[];
  revokedAchievements?: string[];
  streakCurrent?: number;
  streakLongest?: number;
  streakLastDay?: string;
  discordId?: string;
  discordUsername?: string;
  discordRolesSyncedAt?: string;
  privacy?: ProfilePrivacy;
  customization?: ProfileCustomization;
  totpEnabled?: boolean;
  activeSessions?: number;
  flaggedCount?: number;
  messageCount?: number;
  hasTroll?: boolean;
  testCount: number;
  bestWpm: number;
  createdAt: string;
  lastLoginAt: string | null;
}

let regionDisplayNames: Intl.DisplayNames | null = null;
function formatCountryName(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!upper) return "Unknown";
  try {
    if (!regionDisplayNames && typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      regionDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
    }
    return regionDisplayNames?.of(upper) || upper;
  } catch {
    return upper;
  }
}

function round1Pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.min(100, Math.round((num / den) * 1000) / 10);
}

function previewBannerColors(variant: AnnouncementVariant) {
  switch (variant) {
    case "info": return { bg: "#3b82f6", fg: "#0f172a" };
    case "warning": return { bg: "#ca4754", fg: "#fdf6f6" };
    case "release": return { bg: "#5fa886", fg: "#0e1e17" };
    default: return { bg: "var(--main)", fg: "var(--bg-alt)" };
  }
}

export function AdminDashboard({ currentAdminId }: { currentAdminId: string }) {
  const { refreshAnnouncements, refreshAuth } = useApp();
  const [tab, setTab] = useState<TabId>("overview");
  const [trendMetric, setTrendMetric] = useState<"visitors" | "started" | "completed" | "pageViews">("visitors");
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>("all");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [langFilter, setLangFilter] = useState<string>("all");
  const [playerFilter, setPlayerFilter] = useState<PlayerFilter>("all");
  const [excludeAdmin, setExcludeAdmin] = useState<boolean>(true);
  const [overviewLoading, setOverviewLoading] = useState<boolean>(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>("");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Trolling & Fun state
  const [trollData, setTrollData] = useState<TrollOverviewData | null>(null);
  const [trollTarget, setTrollTarget] = useState<string>("global");
  const [trollDuration, setTrollDuration] = useState<string>("15");
  const [trollDraft, setTrollDraft] = useState<TrollConfig>({
    forceFunbox: "",
    forceTheme: "",
    upsideDown: false,
    comicFont: false,
    tinyText: false,
    giantText: false,
    runawayRestart: false,
    swapKeys: false,
    flashbang: false,
    dvdLogo: false,
    blurPulse: false,
    rainbowChaos: false,
    fakeLag: false,
    bannerText: "",
    popupMessage: "",
  });

  // Users create & bulk selection state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPw, setNewUserPw] = useState("");
  const [newUserRole, setNewUserRole] = useState<"user" | "admin">("user");
  const [newUserTag, setNewUserTag] = useState("");

  // System, Sessions & Results Explorer state
  const [systemInfo, setSystemInfo] = useState<SystemInfoData | null>(null);
  const [systemLoading, setSystemLoading] = useState(false);
  const [pruneDays, setPruneDays] = useState(60);
  const [supporterDraft, setSupporterDraft] = useState("");
  const [donationUrlDraft, setDonationUrlDraft] = useState("");
  const [scheduleDraft, setScheduleDraft] = useState<SeasonalSchedule>(DEFAULT_SEASONAL_SCHEDULE);
  const [modSearch, setModSearch] = useState("");
  const [modSeverity, setModSeverity] = useState<"all" | FlagSeverity>("all");
  const [modPlayerType, setModPlayerType] = useState<"all" | "users" | "guests">("all");
  const [reviewResultId, setReviewResultId] = useState<string | null>(null);
  const [reviewQueueIds, setReviewQueueIds] = useState<string[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewReasonDraft, setReviewReasonDraft] = useState("");
  const [confirmBanInReview, setConfirmBanInReview] = useState(false);
  const [reviewData, setReviewData] = useState<{
    result: {
      id: string;
      userId: string | null;
      username: string;
      isGuest: boolean;
      language: string;
      mode: string;
      subMode: string;
      source: string;
      wpm: number;
      rawWpm: number;
      cpm: number;
      accuracy: number;
      consistency: number;
      charsCorrect: number;
      charsIncorrect: number;
      charsExtra: number;
      charsMissed: number;
      durationSec: number;
      isFlagged: boolean;
      flagReason: string | null;
      createdAt: string;
    };
    replay?: {
      targetCode: string;
      frames: ReplayFrame[];
    } | null;
    player: {
      id: string;
      username: string;
      role: string;
      isBanned: boolean;
      createdAt: string;
      cleanTests: number;
      cleanAvgWpm: number;
      cleanBestWpm: number;
      cleanAvgAcc: number;
      flaggedCount: number;
      recentClean: Array<{
        id: string;
        language: string;
        mode: string;
        subMode: string;
        wpm: number;
        accuracy: number;
        consistency: number;
        durationSec: number;
        createdAt: string;
      }>;
    } | null;
  } | null>(null);
  const [flagModalTarget, setFlagModalTarget] = useState<{
    id: string;
    username: string;
    wpm: number;
    language: string;
  } | null>(null);
  const [flagReasonDraft, setFlagReasonDraft] = useState("suspected macro / bot");
  const [sessionsList, setSessionsList] = useState<AdminSessionRow[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionSearch, setSessionSearch] = useState("");
  const [sessionRoleFilter, setSessionRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [sessionDeviceFilter, setSessionDeviceFilter] = useState<"all" | "desktop" | "mobile" | "tablet">("all");
  const [sessionViewMode, setSessionViewMode] = useState<"grouped" | "timeline">("grouped");
  const [collapsedSessionUsers, setCollapsedSessionUsers] = useState<Record<string, boolean>>({});
  const [explorerResults, setExplorerResults] = useState<AdminResultRow[]>([]);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [expSearch, setExpSearch] = useState("");
  const [expLang, setExpLang] = useState("all");
  const [expMode, setExpMode] = useState("all");
  const [expPlayer, setExpPlayer] = useState<PlayerFilter>("all");
  const [expFlagged, setExpFlagged] = useState<"all" | "flagged" | "clean">("all");
  const [expMinWpm, setExpMinWpm] = useState("");

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>([]);
  const [sources, setSources] = useState<GithubSourceDTO[]>([]);
  const [cacheCount, setCacheCount] = useState(0);
  const [settings, setSettings] = useState<SiteSettingsDTO | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<"all" | "active" | "banned" | "admins">("all");
  const [managedUser, setManagedUser] = useState<AdminUserRow | null>(null);
  const [manageTab, setManageTab] = useState<
    "profile" | "appearance" | "badges" | "scores" | "messages" | "moderation"
  >("profile");
  const [dmUserId, setDmUserId] = useState("");
  const [dmTargetMode, setDmTargetMode] = useState<"single" | "all" | "admins" | "linked_discord">("single");
  const [dmCategory, setDmCategory] = useState<"inbox" | "notification">("inbox");
  const [dmTitle, setDmTitle] = useState("");
  const [dmMessage, setDmMessage] = useState("");
  const [dmTag, setDmTag] = useState("admin");
  const [dmLinkText, setDmLinkText] = useState("");
  const [dmLinkUrl, setDmLinkUrl] = useState("");
  const [dmSending, setDmSending] = useState(false);
  const [adminMessages, setAdminMessages] = useState<AdminMessageRow[]>([]);
  const [adminMessagesLoading, setAdminMessagesLoading] = useState(false);
  const [msgSearch, setMsgSearch] = useState("");
  const [msgCategoryFilter, setMsgCategoryFilter] = useState<"all" | "inbox" | "notification">("all");
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [managedUserMsgs, setManagedUserMsgs] = useState<AdminMessageRow[]>([]);
  const [managedUserMsgsLoading, setManagedUserMsgsLoading] = useState(false);
  const [managedUserScores, setManagedUserScores] = useState<AdminResultRow[]>([]);
  const [managedUserScoresLoading, setManagedUserScoresLoading] = useState(false);
  const [scoreModalState, setScoreModalState] = useState<{
    mode: "create" | "edit";
    initial?: AdminScoreInitial | null;
    lockedUser?: { id: string; username: string };
  } | null>(null);
  const [emailDraft, setEmailDraft] = useState("");
  const [streakCurDraft, setStreakCurDraft] = useState("0");
  const [streakLongDraft, setStreakLongDraft] = useState("0");
  const [streakLastDraft, setStreakLastDraft] = useState("");
  const [privDraft, setPrivDraft] = useState<ProfilePrivacy>({ ...DEFAULT_PROFILE_PRIVACY });
  const [styleDraft, setStyleDraft] = useState<ProfileCustomization>({ ...DEFAULT_PROFILE_CUSTOMIZATION });
  const [wipeLangDraft, setWipeLangDraft] = useState<string>("typescript");
  const [pendingDeepLinkUser, setPendingDeepLinkUser] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const askConfirm = (spec: {
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  }) => setConfirmState(spec);
  const [banReasonDraft, setBanReasonDraft] = useState("");
  const [tagDraft, setTagDraft] = useState("");
  const [renameDraft, setRenameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [githubDraft, setGithubDraft] = useState("");
  const [tempPwDraft, setTempPwDraft] = useState("");
  const [adminAvatarOpen, setAdminAvatarOpen] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(false);

  // Announcement form state
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annLinkText, setAnnLinkText] = useState("");
  const [annLinkUrl, setAnnLinkUrl] = useState("");
  const [annPlacement, setAnnPlacement] = useState<AnnouncementPlacement>("both");
  const [annVariant, setAnnVariant] = useState<AnnouncementVariant>("accent");
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>("announcement");
  const [annTag, setAnnTag] = useState("");
  const [annPriority, setAnnPriority] = useState(0);
  const [annDismissible, setAnnDismissible] = useState(true);
  const [annActive, setAnnActive] = useState(true);
  const [annStartsAt, setAnnStartsAt] = useState("");
  const [annEndsAt, setAnnEndsAt] = useState("");
  const [selectedFlagged, setSelectedFlagged] = useState<string[]>([]);

  // GitHub source form state
  const [srcLang, setSrcLang] = useState<LanguageId>("typescript");
  const [srcRepo, setSrcRepo] = useState("");
  const [srcBranch, setSrcBranch] = useState("main");
  const [srcPrefix, setSrcPrefix] = useState("");
  const [testPreview, setTestPreview] = useState<{ repo: string; filePath: string; code: string } | null>(null);

  const notify = useCallback((kind: "ok" | "err", msg: string) => {
    setToast({ kind, msg });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const qs = new URLSearchParams({
        range,
        device: deviceFilter,
        country: countryFilter,
        language: langFilter,
        playerType: playerFilter,
        excludeAdmin: excludeAdmin ? "1" : "0",
      });
      const res = await fetch(`/api/admin/overview?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await safeJson<OverviewData | null>(res, null);
        if (data) {
          setOverview(data);
          setLastRefreshedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        }
      }
    } finally {
      setOverviewLoading(false);
    }
  }, [countryFilter, deviceFilter, excludeAdmin, langFilter, playerFilter, range]);

  const loadAnnouncements = useCallback(async () => {
    const res = await fetch("/api/admin/announcements", { cache: "no-store" });
    if (res.ok) {
      const data = await safeJson<{ announcements?: AnnouncementDTO[] }>(res, {});
      setAnnouncements(data.announcements ?? []);
    }
  }, []);

  const loadSources = useCallback(async () => {
    const res = await fetch("/api/admin/sources", { cache: "no-store" });
    if (res.ok) {
      const data = await safeJson<{ sources?: GithubSourceDTO[]; cacheCount?: number }>(res, {});
      setSources(data.sources ?? []);
      setCacheCount(data.cacheCount ?? 0);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    const res = await fetch("/api/admin/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await safeJson<{ settings?: SiteSettingsDTO }>(res, {});
      if (data.settings) {
        setSettings(data.settings);
        if (data.settings.seasonal?.schedule) {
          setScheduleDraft(data.settings.seasonal.schedule);
        }
      }
    }
  }, []);

  const loadUsers = useCallback(async (q = "", filter: "all" | "active" | "banned" | "admins" = "all") => {
    const res = await fetch(
      `/api/admin/users?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(filter)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await safeJson<{ users?: AdminUserRow[] }>(res, {});
      setUsers(data.users ?? []);
    }
  }, []);

  const loadTroll = useCallback(async () => {
    const res = await fetch("/api/admin/troll", { cache: "no-store" });
    if (res.ok) {
      const data = await safeJson<TrollOverviewData | null>(res, null);
      if (data) setTrollData(data);
    }
  }, []);

  const handleApplyTroll = async (overrideTroll?: TrollConfig) => {
    const payload = overrideTroll ?? trollDraft;
    const durationMinutes = trollDuration === "forever" ? null : Number(trollDuration);
    const res = await fetch("/api/admin/troll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: trollTarget, troll: payload, durationMinutes }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Could not apply troll.");
      return;
    }
    notify("ok", trollTarget === "global" ? "Global troll active." : "Troll applied to user.");
    await Promise.all([loadTroll(), loadUsers(userSearch, userFilter), refreshAuth()]);
  };

  const handleClearTroll = async (params: { scope?: "global" | "all"; userId?: string }) => {
    const qs = new URLSearchParams();
    if (params.scope) qs.set("scope", params.scope);
    if (params.userId) qs.set("userId", params.userId);
    const res = await fetch(`/api/admin/troll?${qs.toString()}`, { method: "DELETE" });
    if (res.ok) {
      notify("ok", params.scope === "all" ? "All trolls cleared." : "Troll cleared.");
      await Promise.all([loadTroll(), loadUsers(userSearch, userFilter), refreshAuth()]);
    } else {
      notify("err", "Failed to clear troll.");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUserName,
        email: newUserEmail,
        password: newUserPw,
        role: newUserRole,
        customTag: newUserTag,
      }),
    });
    const data = await safeJson<{ ok?: boolean; error?: string }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Could not create user.");
      return;
    }
    setNewUserName("");
    setNewUserEmail("");
    setNewUserPw("");
    setNewUserRole("user");
    setNewUserTag("");
    setCreateUserOpen(false);
    notify("ok", "User created.");
    await Promise.all([loadUsers(userSearch, userFilter), loadOverview(), loadTroll()]);
  };

  const handleBulkUserAction = async (
    bulkAction: "ban" | "unban" | "kick_sessions" | "clear_trolls"
  ) => {
    if (selectedUserIds.length === 0) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedUserIds, bulkAction }),
    });
    const data = await safeJson<{ ok?: boolean; affected?: number; error?: string }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Bulk action failed.");
      return;
    }
    notify("ok", `Updated ${data.affected ?? 0} user(s).`);
    setSelectedUserIds([]);
    await Promise.all([loadUsers(userSearch, userFilter), loadTroll(), loadOverview()]);
  };

  useEffect(() => {
    void loadAnnouncements();
    void loadSources();
    void loadSettings();
    void loadUsers();
    void loadTroll();
  }, [loadAnnouncements, loadSources, loadSettings, loadUsers, loadTroll]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const loadSystemInfo = useCallback(async () => {
    setSystemLoading(true);
    try {
      const res = await fetch("/api/admin/system", { cache: "no-store" });
      if (res.ok) {
        const data = await safeJson<SystemInfoData | null>(res, null);
        if (data) setSystemInfo(data);
      }
    } finally {
      setSystemLoading(false);
    }
  }, []);

  const runSystemAction = async (
    action:
      | "purge_expired_sessions"
      | "clear_rate_limits"
      | "purge_reset_tokens"
      | "purge_verification_codes"
      | "prune_analytics"
      | "prune_guest_runs"
      | "purge_read_notifications"
      | "purge_orphan_replays"
      | "flush_caches"
  ) => {
    const res = await fetch("/api/admin/system", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, olderThanDays: pruneDays }),
    });
    const data = await safeJson<{ ok?: boolean; message?: string; error?: string }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "System action failed.");
      return;
    }
    notify("ok", data.message || "Done.");
    await Promise.all([loadSystemInfo(), loadOverview()]);
  };

  const handleSendStreakReminders = async () => {
    const res = await fetch("/api/cron/streak-reminders", { method: "POST" });
    const data = await safeJson<{ ok?: boolean; checked?: number; sent?: number; error?: string }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Could not send streak reminders.");
      return;
    }
    notify("ok", `Checked ${data.checked ?? 0} at-risk users · sent ${data.sent ?? 0} reminders.`);
  };

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await fetch("/api/admin/sessions", { cache: "no-store" });
      if (res.ok) {
        const data = await safeJson<{ sessions?: AdminSessionRow[] }>(res, {});
        setSessionsList(data.sessions ?? []);
      }
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  const handleRevokeSession = async (id: string) => {
    const res = await fetch(`/api/admin/sessions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify("ok", "Session revoked.");
      await Promise.all([loadSessions(), loadSystemInfo()]);
    } else {
      notify("err", "Could not revoke session.");
    }
  };

  const handleRevokeUserSessions = async (
    userId: string,
    username: string,
    keepCurrent: boolean
  ) => {
    const qs = new URLSearchParams({ userId });
    if (keepCurrent) qs.set("keepCurrent", "1");
    const res = await fetch(`/api/admin/sessions?${qs.toString()}`, { method: "DELETE" });
    if (res.ok) {
      const data = await safeJson<{ deleted?: number }>(res, {});
      notify(
        "ok",
        keepCurrent
          ? `Revoked ${data.deleted ?? 0} other session(s) for ${username}.`
          : `Revoked ${data.deleted ?? 0} session(s) for ${username}.`
      );
      await Promise.all([loadSessions(), loadSystemInfo()]);
    } else {
      notify("err", "Could not revoke user sessions.");
    }
  };

  const handleRevokeNonAdminSessions = async () => {
    const res = await fetch("/api/admin/sessions?scope=non_admin", { method: "DELETE" });
    if (res.ok) {
      const data = await safeJson<{ deleted?: number }>(res, {});
      notify("ok", `Revoked ${data.deleted ?? 0} non-admin sessions.`);
      await Promise.all([loadSessions(), loadSystemInfo()]);
    } else {
      notify("err", "Could not revoke sessions.");
    }
  };

  const loadExplorerResults = useCallback(async () => {
    setExplorerLoading(true);
    try {
      const qs = new URLSearchParams({
        q: expSearch.trim(),
        language: expLang,
        mode: expMode,
        playerType: expPlayer,
        flagged: expFlagged,
        minWpm: expMinWpm.trim() || "0",
      });
      const res = await fetch(`/api/admin/results?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await safeJson<{ results?: AdminResultRow[] }>(res, {});
        setExplorerResults(data.results ?? []);
      }
    } finally {
      setExplorerLoading(false);
    }
  }, [expFlagged, expLang, expMinWpm, expMode, expPlayer, expSearch]);

  const handleToggleFlagResult = async (
    id: string,
    nextFlag: boolean,
    reason?: string
  ) => {
    const res = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isFlagged: nextFlag,
        flagReason: nextFlag ? reason?.trim() || "flagged by admin" : null,
      }),
    });
    if (res.ok) {
      notify("ok", nextFlag ? "Result flagged" : "Result approved");
      await Promise.all([loadExplorerResults(), loadOverview()]);
    } else {
      notify("err", "Failed to update result");
    }
  };

  const openResultReview = useCallback(async (id: string, queueIds: string[] = []) => {
    setReviewResultId(id);
    if (queueIds.length > 0) setReviewQueueIds(queueIds);
    setReviewLoading(true);
    setConfirmBanInReview(false);
    try {
      const res = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!res.ok) {
        notify("err", "Could not load result details");
        setReviewResultId(null);
        return;
      }
      const data = await safeJson<typeof reviewData>(res, null);
      if (!data) {
        setReviewResultId(null);
        return;
      }
      setReviewData(data);
      setReviewReasonDraft(
        data.result.flagReason ? parseFlagReason(data.result.flagReason).summary : ""
      );
    } catch {
      notify("err", "Network error loading result");
      setReviewResultId(null);
    } finally {
      setReviewLoading(false);
    }
  }, [notify]);

  const navigateReviewQueue = useCallback(
    (delta: number) => {
      if (!reviewResultId || reviewQueueIds.length < 2) return;
      const idx = reviewQueueIds.indexOf(reviewResultId);
      if (idx === -1) return;
      const nextIdx = (idx + delta + reviewQueueIds.length) % reviewQueueIds.length;
      const nextId = reviewQueueIds[nextIdx];
      if (nextId) void openResultReview(nextId);
    },
    [openResultReview, reviewQueueIds, reviewResultId]
  );

  useEffect(() => {
    if (!reviewResultId) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "Escape") {
        setReviewResultId(null);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigateReviewQueue(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigateReviewQueue(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigateReviewQueue, reviewResultId]);

  const handleReviewAction = async (
    action: "approve" | "delete" | "update_reason" | "delete_and_ban"
  ) => {
    if (!reviewData) return;
    const id = reviewData.result.id;

    if (action === "update_reason") {
      const reason = reviewReasonDraft.trim();
      if (!reason) {
        notify("err", "Enter a flag reason");
        return;
      }
      const res = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFlagged: true, flagReason: reason }),
      });
      if (res.ok) {
        notify("ok", "Flag reason updated");
        await Promise.all([loadOverview(), openResultReview(id)]);
      } else {
        notify("err", "Failed to update flag reason");
      }
      return;
    }

    if (action === "approve") {
      const res = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFlagged: false, notifyUser: true }),
      });
      if (!res.ok) {
        notify("err", "Failed to approve result");
        return;
      }
      notify("ok", "Result approved");
    } else if (action === "delete" || action === "delete_and_ban") {
      const delRes = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!delRes.ok) {
        notify("err", "Failed to delete result");
        return;
      }
      if (action === "delete_and_ban" && reviewData.player && reviewData.player.role !== "admin") {
        await fetch("/api/admin/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: reviewData.player.id,
            isBanned: true,
            banReason: reviewReasonDraft.trim() || "anti-cheat violation",
          }),
        });
        notify("ok", `Deleted result and banned ${reviewData.player.username}`);
      } else {
        notify("ok", "Result deleted");
      }
    }

    const remaining = reviewQueueIds.filter((qId) => qId !== id);
    setReviewQueueIds(remaining);
    setSelectedFlagged((prev) => prev.filter((x) => x !== id));
    await Promise.all([loadOverview(), ...(tab === "results" ? [loadExplorerResults()] : [])]);
    if (remaining.length > 0) {
      const prevIdx = reviewQueueIds.indexOf(id);
      const nextId = remaining[Math.min(Math.max(0, prevIdx), remaining.length - 1)];
      if (nextId) void openResultReview(nextId, remaining);
    } else {
      setReviewResultId(null);
      setReviewData(null);
    }
  };

  const handleDeleteExplorerResult = async (id: string) => {
    const res = await fetch(`/api/admin/results/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify("ok", "Result deleted.");
      await Promise.all([loadExplorerResults(), loadOverview(), loadSystemInfo()]);
    } else {
      notify("err", "Failed to delete result.");
    }
  };

  const loadAdminMessages = useCallback(async () => {
    setAdminMessagesLoading(true);
    try {
      const qs = new URLSearchParams({ limit: "80", category: msgCategoryFilter });
      if (msgSearch.trim()) qs.set("q", msgSearch.trim());
      const res = await fetch(`/api/admin/messages?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{ messages?: AdminMessageRow[] }>(res, {});
      setAdminMessages(data.messages ?? []);
      setSelectedMsgIds([]);
    } finally {
      setAdminMessagesLoading(false);
    }
  }, [msgCategoryFilter, msgSearch]);

  const loadManagedUserMsgs = useCallback(async (userId: string) => {
    setManagedUserMsgsLoading(true);
    try {
      const res = await fetch(
        `/api/admin/messages?userId=${encodeURIComponent(userId)}&limit=60`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await safeJson<{ messages?: AdminMessageRow[] }>(res, {});
      setManagedUserMsgs(data.messages ?? []);
    } finally {
      setManagedUserMsgsLoading(false);
    }
  }, []);

  const loadManagedUserScores = useCallback(async (userId: string) => {
    setManagedUserScoresLoading(true);
    try {
      const res = await fetch(
        `/api/admin/results?userId=${encodeURIComponent(userId)}&limit=100`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await safeJson<{ results?: AdminResultRow[] }>(res, {});
      setManagedUserScores(data.results ?? []);
    } finally {
      setManagedUserScoresLoading(false);
    }
  }, []);

  const handleDeleteAdminMessage = async (id: string, alsoRefreshUser?: string) => {
    const res = await fetch(`/api/admin/messages?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      notify("err", "Could not delete message.");
      return;
    }
    setAdminMessages((prev) => prev.filter((m) => m.id !== id));
    setManagedUserMsgs((prev) => prev.filter((m) => m.id !== id));
    setSelectedMsgIds((prev) => prev.filter((x) => x !== id));
    notify("ok", "Message deleted.");
    if (alsoRefreshUser) void loadManagedUserMsgs(alsoRefreshUser);
  };

  const handleBulkDeleteAdminMessages = async () => {
    if (selectedMsgIds.length === 0) return;
    const res = await fetch("/api/admin/messages", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedMsgIds }),
    });
    const data = await safeJson<{ deleted?: number; error?: string }>(res, {});
    if (!res.ok) {
      notify("err", data.error || "Could not delete selected messages.");
      return;
    }
    notify("ok", `Deleted ${data.deleted ?? 0} message(s).`);
    setSelectedMsgIds([]);
    await loadAdminMessages();
  };

  const handleClearUserMessages = async (userId: string) => {
    const res = await fetch(
      `/api/admin/messages?userId=${encodeURIComponent(userId)}&clearAll=1`,
      { method: "DELETE" }
    );
    const data = await safeJson<{ deleted?: number; error?: string }>(res, {});
    if (!res.ok) {
      notify("err", data.error || "Could not clear user messages.");
      return;
    }
    setManagedUserMsgs([]);
    notify("ok", `Cleared ${data.deleted ?? 0} message(s).`);
    await Promise.all([loadAdminMessages(), loadUsers(userSearch, userFilter)]);
  };

  useEffect(() => {
    if (tab === "system") void loadSystemInfo();
    else if (tab === "results") void loadExplorerResults();
    else if (tab === "sessions") void loadSessions();
    else if (tab === "troll") void loadTroll();
    else if (tab === "announcements") void loadAdminMessages();
  }, [loadAdminMessages, loadExplorerResults, loadSessions, loadSystemInfo, loadTroll, tab]);

  useEffect(() => {
    if (!managedUser) return;
    if (manageTab === "messages") void loadManagedUserMsgs(managedUser.id);
    else if (manageTab === "scores") void loadManagedUserScores(managedUser.id);
  }, [manageTab, managedUser?.id, loadManagedUserMsgs, loadManagedUserScores]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tab") as TabId | null;
    const validTabs: TabId[] = [
      "overview",
      "users",
      "sessions",
      "troll",
      "announcements",
      "sources",
      "results",
      "moderation",
      "settings",
      "system",
      "backups",
    ];
    if (t && validTabs.includes(t)) {
      setTab(t);
    }
    const targetUser = sp.get("user");
    if (targetUser) {
      setUserSearch(targetUser);
      setPendingDeepLinkUser(targetUser.toLowerCase());
    }
  }, []);

  const handleSendDirectMessage = async (
    targetUserId: string,
    opts?: {
      targetGroup?: "all" | "admins" | "linked_discord";
      category?: "inbox" | "notification";
      onSuccess?: () => void;
    }
  ) => {
    const title = dmTitle.trim();
    const message = dmMessage.trim();
    if (!opts?.targetGroup && !targetUserId) {
      notify("err", "Select a recipient user.");
      return;
    }
    if (!title || !message) {
      notify("err", "Title and message are required.");
      return;
    }
    setDmSending(true);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(opts?.targetGroup
            ? { targetGroup: opts.targetGroup }
            : { userId: targetUserId }),
          category: opts?.category ?? dmCategory,
          title,
          message,
          tag: dmTag.trim() || "admin",
          linkText: dmLinkText.trim() || undefined,
          linkUrl: dmLinkUrl.trim() || undefined,
        }),
      });
      const data = await safeJson<{
        username?: string;
        sentCount?: number;
        error?: string;
      }>(res, {});
      if (!res.ok) {
        notify("err", data.error || "Could not send message.");
        return;
      }
      setDmTitle("");
      setDmMessage("");
      setDmLinkText("");
      setDmLinkUrl("");
      if (opts?.targetGroup) {
        notify("ok", `Broadcast delivered to ${data.sentCount ?? 0} user(s).`);
      } else {
        notify("ok", `Message delivered to ${data.username || "user"}'s ${opts?.category ?? dmCategory}.`);
      }
      opts?.onSuccess?.();
      if (tab === "announcements") void loadAdminMessages();
      if (managedUser && manageTab === "messages") void loadManagedUserMsgs(managedUser.id);
    } catch {
      notify("err", "Network error sending message.");
    } finally {
      setDmSending(false);
    }
  };

  const resetAnnForm = () => {
    setEditingAnnId(null);
    setAnnTitle("");
    setAnnMessage("");
    setAnnLinkText("");
    setAnnLinkUrl("");
    setAnnPlacement("both");
    setAnnVariant("accent");
    setAnnCategory("announcement");
    setAnnTag("");
    setAnnPriority(0);
    setAnnDismissible(true);
    setAnnActive(true);
    setAnnStartsAt("");
    setAnnEndsAt("");
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      id: editingAnnId ?? undefined,
      title: annTitle,
      message: annMessage,
      linkText: annLinkText || null,
      linkUrl: annLinkUrl || null,
      placement: annPlacement,
      variant: annVariant,
      category: annCategory,
      tag: annTag.trim(),
      priority: annPriority,
      dismissible: annDismissible,
      isActive: annActive,
      startsAt: annStartsAt ? new Date(annStartsAt).toISOString() : null,
      endsAt: annEndsAt ? new Date(annEndsAt).toISOString() : null,
    };
    const res = await fetch("/api/admin/announcements", {
      method: editingAnnId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await safeJson<{ error?: string }>(res, {});
      notify("err", err.error || "Failed to save announcement.");
      return;
    }
    notify("ok", editingAnnId ? "Announcement updated." : "Announcement published.");
    resetAnnForm();
    await Promise.all([loadAnnouncements(), loadOverview(), refreshAnnouncements()]);
  };

  const handleToggleAnnouncement = async (a: AnnouncementDTO) => {
    const res = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, isActive: !a.isActive }),
    });
    if (res.ok) {
      notify("ok", a.isActive ? "Announcement paused." : "Announcement activated.");
      await Promise.all([loadAnnouncements(), loadOverview(), refreshAnnouncements()]);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const res = await fetch(`/api/admin/announcements?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("ok", "Announcement deleted.");
      await Promise.all([loadAnnouncements(), loadOverview(), refreshAnnouncements()]);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: srcLang,
        repo: srcRepo,
        branch: srcBranch,
        pathPrefix: srcPrefix,
      }),
    });
    if (!res.ok) {
      const err = await safeJson<{ error?: string }>(res, {});
      notify("err", err.error || "Could not add GitHub source.");
      return;
    }
    setSrcRepo("");
    setSrcPrefix("");
    notify("ok", "GitHub source added.");
    await loadSources();
  };

  const handleTestSource = async (source: GithubSourceDTO) => {
    notify("ok", `Testing ${source.repo}...`);
    const res = await fetch("/api/admin/sources?action=test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: source.id }),
    });
    const data = await safeJson<{
      ok?: boolean;
      code?: string;
      filePath?: string;
      error?: string;
    }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Test fetch failed.");
      return;
    }
    setTestPreview({ repo: source.repo, filePath: data.filePath || "", code: data.code || "" });
    await loadSources();
  };

  const handleClearCache = async () => {
    const res = await fetch("/api/admin/sources?action=clear-cache", { method: "POST" });
    if (res.ok) {
      const data = await safeJson<{ deleted?: number }>(res, {});
      notify("ok", `Cleared ${data.deleted ?? 0} cached snippets.`);
      await Promise.all([loadSources(), loadOverview()]);
    }
  };

  const handleSaveSettings = async (patch: Partial<SiteSettingsDTO>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const errData = await safeJson<{ error?: string }>(res, {});
      notify("err", errData.error || "Failed to save site settings.");
      return;
    }
    const data = await safeJson<{ settings?: SiteSettingsDTO }>(res, {});
    if (data.settings) {
      setSettings(data.settings);
      setDonationUrlDraft(data.settings.donationUrl ?? "");
      if (data.settings.seasonal?.schedule) {
        setScheduleDraft(data.settings.seasonal.schedule);
      }
    }
    notify("ok", "Site settings saved.");
    await Promise.all([refreshAuth(), refreshAnnouncements(), loadOverview()]);
  };

  const openManageUser = useCallback((u: AdminUserRow) => {
    setManagedUser(u);
    setManageTab("profile");
    setBanReasonDraft(u.banReason ?? "");
    setTagDraft(u.customTag ?? "");
    setRenameDraft(u.username);
    setEmailDraft(u.email);
    setBioDraft(u.bio ?? "");
    setGithubDraft(u.githubHandle ?? "");
    setStreakCurDraft(String(u.streakCurrent ?? 0));
    setStreakLongDraft(String(u.streakLongest ?? 0));
    setStreakLastDraft(u.streakLastDay ?? "");
    setPrivDraft(u.privacy ?? { ...DEFAULT_PROFILE_PRIVACY });
    setStyleDraft(u.customization ?? { ...DEFAULT_PROFILE_CUSTOMIZATION });
    setTempPwDraft("");
    setConfirmDeleteUser(false);
  }, []);

  useEffect(() => {
    if (!pendingDeepLinkUser || users.length === 0) return;
    const match = users.find((u) => u.username.toLowerCase() === pendingDeepLinkUser);
    if (match) {
      openManageUser(match);
      setPendingDeepLinkUser(null);
    }
  }, [pendingDeepLinkUser, users, openManageUser]);

  const handleUpdateUser = async (
    targetId: string,
    patch: {
      role?: "user" | "admin";
      isBanned?: boolean;
      banReason?: string;
      customTag?: string;
      bio?: string;
      githubHandle?: string;
      avatarUrl?: string;
      bannerUrl?: string;
      newUsername?: string;
      newEmail?: string;
      newPassword?: string;
      streakCurrent?: number;
      streakLongest?: number;
      streakLastDay?: string;
      privacy?: Partial<ProfilePrivacy>;
      customization?: Partial<ProfileCustomization>;
      language?: string;
      levelOverride?: string;
      achievementId?: string;
      action?:
        | "kick_sessions"
        | "clear_profile"
        | "clear_banner"
        | "reset_appearance"
        | "reset_privacy"
        | "reset_streak"
        | "unlink_discord"
        | "sync_discord"
        | "wipe_scores"
        | "wipe_flagged_scores"
        | "wipe_language_scores"
        | "grant_achievement"
        | "revoke_achievement"
        | "grant_all_achievements"
        | "clear_achievements"
        | "reset_preferences"
        | "disable_mfa"
        | "clear_messages"
        | "level_up"
        | "generate_reset_link";
    }
  ): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: targetId, ...patch }),
    });
    const data = await safeJson<Record<string, unknown> & { error?: string }>(res, {});
    if (!res.ok) {
      notify("err", data.error || "Could not update user");
      return { ok: false, error: data.error };
    }
    notify("ok", patch.action ? `Done: ${patch.action.replace(/_/g, " ")}` : "User updated");
    await Promise.all([loadUsers(userSearch, userFilter), loadOverview()]);
    if (targetId === currentAdminId) {
      await refreshAuth();
    }
    return { ok: true, data };
  };

  const handleDeleteUser = async (targetId: string) => {
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(targetId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const err = await safeJson<{ error?: string }>(res, {});
      notify("err", err.error || "Could not delete user.");
      return;
    }
    notify("ok", "User deleted permanently.");
    setManagedUser(null);
    await Promise.all([loadUsers(userSearch, userFilter), loadOverview()]);
  };

  const handleModerateResult = async (id: string, action: "approve" | "delete") => {
    const res =
      action === "approve"
        ? await fetch(`/api/admin/results/${encodeURIComponent(id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isFlagged: false }),
          })
        : await fetch(`/api/admin/results/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify("ok", action === "approve" ? "Result approved." : "Result deleted.");
      setSelectedFlagged((prev) => prev.filter((x) => x !== id));
      await loadOverview();
    }
  };

  const handleBulkModerate = async (action: "approve" | "delete", overrideIds?: string[]) => {
    const ids = overrideIds ?? selectedFlagged;
    if (ids.length === 0) return;
    const res = await fetch("/api/admin/results/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ids }),
    });
    if (res.ok) {
      const data = await safeJson<{ count?: number }>(res, {});
      notify("ok", `${action === "approve" ? "Approved" : "Deleted"} ${data.count ?? 0} results`);
      setSelectedFlagged((prev) => prev.filter((id) => !ids.includes(id)));
      await loadOverview();
    }
  };

  const exportAuditJson = () => {
    if (!overview) return;
    const blob = new Blob([JSON.stringify(overview.auditLogs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "typercodes-audit-logs.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeTrollCount =
    (trollData?.globalTroll ? 1 : 0) + (trollData?.activeUserTrolls.length ?? 0);

  const navGroups: Array<{
    title: string;
    items: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number; warn?: boolean }>;
  }> = [
    {
      title: "analytics",
      items: [{ id: "overview", label: "overview", icon: <Activity size={14} /> }],
    },
    {
      title: "people",
      items: [
        { id: "users", label: "users", icon: <Users size={14} /> },
        { id: "sessions", label: "sessions", icon: <LogOut size={14} /> },
        {
          id: "troll",
          label: "trolling & fun",
          icon: <Smile size={14} />,
          badge: activeTrollCount || undefined,
        },
      ],
    },
    {
      title: "content",
      items: [
        { id: "announcements", label: "announcements", icon: <Megaphone size={14} /> },
        { id: "sources", label: "github sources", icon: <GitBranch size={14} /> },
        { id: "results", label: "results", icon: <Search size={14} /> },
      ],
    },
    {
      title: "moderation",
      items: [
        {
          id: "moderation",
          label: "flagged & logs",
          icon: <Shield size={14} />,
          badge: overview?.metrics.flaggedCount || undefined,
          warn: true,
        },
      ],
    },
    {
      title: "system",
      items: [
        { id: "settings", label: "site settings", icon: <Settings size={14} /> },
        { id: "system", label: "system & cleanup", icon: <Wrench size={14} /> },
        { id: "backups", label: "backups", icon: <Download size={14} /> },
      ],
    },
  ];

  const previewColors = previewBannerColors(annVariant);

  return (
    <div className="w-full max-w-[1480px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Shield size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">admin panel</h1>
          <span className="px-2 py-0.5 rounded bg-[var(--bg-alt)] text-[0.68rem] text-[var(--main)] tabular-nums">
            {APP_VERSION}
          </span>
          {overview?.driver && (
            <span className="px-2 py-0.5 rounded bg-[var(--bg-alt)] text-[0.68rem] text-[var(--sub)]">
              {overview.driver === "d1" ? "Cloudflare D1" : "Local SQLite"}
            </span>
          )}
        </div>
        {toast && (
          <div
            className={`px-3 py-1.5 rounded-lg text-xs ${
              toast.kind === "ok"
                ? "bg-[var(--main)]/15 text-[var(--main)]"
                : "bg-[var(--error)]/15 text-[var(--error)]"
            }`}
          >
            {toast.msg}
          </div>
        )}
      </div>

      {/* 2-column organized admin workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[216px_1fr] gap-6 items-start">
        <aside className="rounded-xl bg-[var(--bg-alt)] p-3 flex flex-col gap-4 lg:sticky lg:top-6">
          <div className="flex flex-row lg:flex-col gap-2 lg:gap-4 overflow-x-auto tc-no-scrollbar pb-1 lg:pb-0">
            {navGroups.map((group) => (
              <div key={group.title} className="flex flex-row lg:flex-col gap-1 shrink-0">
                <div className="hidden lg:block px-2.5 pb-0.5 text-[0.68rem] text-[var(--sub)]/80">
                  {group.title}
                </div>
                {group.items.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs whitespace-nowrap cursor-pointer transition-colors ${
                      tab === t.id
                        ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                        : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {t.icon}
                      <span>{t.label}</span>
                    </span>
                    {t.badge && t.badge > 0 ? (
                      <span
                        className={`text-[0.68rem] tabular-nums ${
                          t.warn ? "text-[var(--error)]" : "text-[var(--main)]"
                        }`}
                      >
                        {t.badge}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Quick switches */}
          <div className="hidden lg:flex flex-col gap-1.5 pt-3 border-t border-[var(--bg)] text-[0.72rem]">
            <div className="px-2.5 text-[0.68rem] text-[var(--sub)]/80">
              quick controls
            </div>
            {settings && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveSettings({ maintenanceMode: !settings.maintenanceMode })}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg)]/60 hover:bg-[var(--bg)] text-[var(--text)] cursor-pointer"
                >
                  <span>maintenance</span>
                  <span className={settings.maintenanceMode ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                    {settings.maintenanceMode ? "on" : "off"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSettings({ registrationOpen: !settings.registrationOpen })}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg)]/60 hover:bg-[var(--bg)] text-[var(--text)] cursor-pointer"
                >
                  <span>signups</span>
                  <span className={settings.registrationOpen ? "text-[var(--main)]" : "text-[var(--error)]"}>
                    {settings.registrationOpen ? "open" : "closed"}
                  </span>
                </button>
              </>
            )}
            {activeTrollCount > 0 && (
              <button
                type="button"
                onClick={() => void handleClearTroll({ scope: "all" })}
                className="flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] hover:opacity-85 cursor-pointer"
              >
                clear all trolls ({activeTrollCount})
              </button>
            )}
          </div>
        </aside>

        <div className="min-w-0 flex flex-col gap-5">

      {/* OVERVIEW TAB */}
      {tab === "overview" && overview && (() => {
        const m = overview.metrics;
        const fmtTime = (sec: number) => {
          if (sec >= 3600) return `${(sec / 3600).toFixed(1)}h`;
          if (sec >= 60) return `${Math.round(sec / 60)}m`;
          return `${sec}s`;
        };
        const trend = overview.trend ?? [];
        const trendMax = Math.max(1, ...trend.map((d) => d[trendMetric]));
        const trendTotal = trend.reduce((a, b) => a + b[trendMetric], 0);
        const totalSignupsTrend = trend.reduce((a, b) => a + b.signups, 0);
        const returningPct =
          m.uniqueVisitors > 0 ? Math.round((m.returningVisitors / m.uniqueVisitors) * 100) : 0;
        const deviceTotal = Math.max(
          1,
          (overview.byDevice ?? []).reduce((a, b) => a + b.visitors, 0)
        );
        const browserTotal = Math.max(
          1,
          (overview.byBrowser ?? []).reduce((a, b) => a + b.visitors, 0)
        );
        const hasNonDefaultFilter =
          range !== "7d" ||
          deviceFilter !== "all" ||
          countryFilter !== "all" ||
          langFilter !== "all" ||
          playerFilter !== "all" ||
          !excludeAdmin;

        const exportAnalyticsCsv = () => {
          const lines: string[] = [];
          lines.push("section,key,value");
          lines.push(`filter,range,${range}`);
          lines.push(`filter,device,${deviceFilter}`);
          lines.push(`filter,country,${countryFilter}`);
          lines.push(`filter,language,${langFilter}`);
          lines.push(`filter,playerType,${playerFilter}`);
          lines.push(`filter,excludeAdmin,${excludeAdmin}`);
          lines.push(`metric,uniqueVisitors,${m.uniqueVisitors}`);
          lines.push(`metric,returningVisitors,${m.returningVisitors}`);
          lines.push(`metric,sessions,${m.sessions}`);
          lines.push(`metric,pageViews,${m.pageViews}`);
          lines.push(`metric,pagesPerSession,${m.pagesPerSession}`);
          lines.push(`metric,bounceRate,${m.bounceRate}`);
          lines.push(`metric,engagementRate,${m.engagementRate}`);
          lines.push(`metric,testsStarted,${m.testsStarted}`);
          lines.push(`metric,testsCompleted,${m.testsCompleted}`);
          lines.push(`metric,completionRate,${m.completionRate}`);
          lines.push(`metric,avgWpm,${m.avgWpm}`);
          lines.push(`metric,avgAccuracy,${m.avgAccuracy}`);
          lines.push("");
          lines.push("player,isGuest,language,mode,subMode,source,wpm,accuracy,durationSec,flagged,createdAt");
          for (const r of overview.recentTests ?? []) {
            lines.push(
              [
                `"${r.username.replace(/"/g, '""')}"`,
                r.isGuest,
                r.language,
                r.mode,
                r.subMode,
                r.source,
                r.wpm,
                r.accuracy,
                r.durationSec,
                r.isFlagged,
                r.createdAt,
              ].join(",")
            );
          }
          const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `typercodes-analytics-${range}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        };

        const funnelSteps = [
          { label: "visited", value: overview.funnel.visited },
          { label: "started test", value: overview.funnel.started },
          { label: "completed", value: overview.funnel.completed },
          { label: "signed up", value: overview.funnel.signedUp },
        ];
        const funnelBase = Math.max(1, overview.funnel.visited);

        return (
          <div className="flex flex-col gap-5">
            {/* Filter toolbar */}
            <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1 bg-[var(--bg)] p-1 rounded-lg">
                  {(["24h", "7d", "14d", "30d", "all"] as AnalyticsRange[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setRange(opt)}
                      className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                        range === opt
                          ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                          : "text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExcludeAdmin((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-[0.7rem] cursor-pointer transition-colors ${
                      excludeAdmin
                        ? "bg-[var(--main)]/15 text-[var(--main)]"
                        : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    hide admin: {excludeAdmin ? "on" : "off"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadOverview()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
                    title="Refresh analytics"
                  >
                    <RefreshCw size={12} className={overviewLoading ? "animate-spin" : ""} />
                    <span>refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportAnalyticsCsv}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
                  >
                    <Download size={12} />
                    <span>csv</span>
                  </button>
                  {hasNonDefaultFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setRange("7d");
                        setDeviceFilter("all");
                        setCountryFilter("all");
                        setLangFilter("all");
                        setPlayerFilter("all");
                        setExcludeAdmin(true);
                      }}
                      className="px-2 py-1.5 text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                    >
                      reset
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[0.7rem]">
                <CustomSelect
                  ariaLabel="Filter by device"
                  value={deviceFilter}
                  onChange={(v) => setDeviceFilter(v as DeviceFilter)}
                  className="min-w-[140px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "device: all" },
                    { value: "desktop", label: "desktop" },
                    { value: "mobile", label: "mobile" },
                    { value: "tablet", label: "tablet" },
                  ]}
                />

                <CustomSelect
                  ariaLabel="Filter by country"
                  value={countryFilter}
                  searchable
                  searchPlaceholder="country..."
                  onChange={setCountryFilter}
                  className="min-w-[155px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "country: all" },
                    ...(overview.filterOptions?.countries ?? []).map((c) => ({
                      value: c,
                      label: formatCountryName(c),
                    })),
                  ]}
                />

                <CustomSelect
                  ariaLabel="Filter by language"
                  value={langFilter}
                  searchable
                  searchPlaceholder="language..."
                  onChange={setLangFilter}
                  className="min-w-[150px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "language: all" },
                    ...(overview.filterOptions?.languages ?? []).map((l) => ({
                      value: l,
                      label: l,
                    })),
                  ]}
                />

                <CustomSelect
                  ariaLabel="Filter by player type"
                  value={playerFilter}
                  onChange={(v) => setPlayerFilter(v as PlayerFilter)}
                  className="min-w-[145px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "players: all" },
                    { value: "users", label: "signed-in users" },
                    { value: "guests", label: "guests only" },
                  ]}
                />

                {lastRefreshedAt && (
                  <span className="ml-auto text-[0.65rem] text-[var(--sub)] tabular-nums">
                    updated {lastRefreshedAt}
                  </span>
                )}
              </div>
            </div>

            {/* Row 1: Traffic & engagement KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  label: "unique visitors",
                  value: m.uniqueVisitors,
                  sub: `${m.returningVisitors} returning (${returningPct}%)`,
                },
                {
                  label: "sessions",
                  value: m.sessions,
                  sub: `${m.pageViews} views · ${m.pagesPerSession}/sess`,
                },
                {
                  label: "bounce rate",
                  value: `${m.bounceRate}%`,
                  sub: `${m.engagementRate}% started a test`,
                },
                {
                  label: "tests started",
                  value: m.testsStarted,
                  sub: `${overview.funnel.started} unique starters`,
                },
                {
                  label: "tests completed",
                  value: m.testsCompleted,
                  sub: `${m.signedInTests} user · ${m.guestTests} guest`,
                },
                {
                  label: "completion rate",
                  value: `${m.completionRate}%`,
                  sub: `${m.totalUsers} users (+${m.newUsersInRange})`,
                },
              ].map((card) => (
                <div key={card.label} className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
                  <div className="text-[0.68rem] text-[var(--sub)]">{card.label}</div>
                  <div className="text-2xl font-medium text-[var(--main)] tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-[0.64rem] text-[var(--sub)] truncate">{card.sub}</div>
                </div>
              ))}
            </div>

            {/* Row 2: Performance & ops KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                { label: "avg wpm", value: m.avgWpm },
                { label: "avg accuracy", value: `${m.avgAccuracy}%` },
                { label: "typing time", value: fmtTime(m.totalTypingSec) },
                { label: "flagged", value: m.flaggedCount, err: m.flaggedCount > 0 },
                { label: "cached snippets", value: m.cachedSnippets },
              ].map((card) => (
                <div key={card.label} className="rounded-xl bg-[var(--bg-alt)] px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[0.7rem] text-[var(--sub)]">{card.label}</span>
                  <span
                    className={`text-sm font-medium tabular-nums ${
                      card.err ? "text-[var(--error)]" : "text-[var(--text)]"
                    }`}
                  >
                    {card.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Conversion Funnel */}
            <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--sub)]">conversion funnel ({range})</span>
                <span className="text-[var(--sub)] tabular-nums">
                  unique visitors → started → completed → signed up
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {funnelSteps.map((step, i) => {
                  const pctOfTop = overview.funnel.visited > 0 ? round1Pct(step.value, funnelBase) : 0;
                  const prevVal = i > 0 ? funnelSteps[i - 1]!.value : step.value;
                  const stepPct = i > 0 && prevVal > 0 ? round1Pct(step.value, prevVal) : 100;
                  return (
                    <div key={step.label} className="flex flex-col gap-1.5 bg-[var(--bg)] rounded-lg p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[0.68rem] text-[var(--sub)]">{step.label}</span>
                        {i > 0 && (
                          <span className="text-[0.64rem] text-[var(--sub)] tabular-nums">
                            {stepPct}% step
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-medium text-[var(--text)] tabular-nums">
                        {step.value}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-alt)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--main)] transition-[opacity,background-color] duration-150"
                          style={{ width: `${step.value > 0 ? Math.max(4, pctOfTop) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Trend chart (hourly for 24h, daily otherwise) */}
            {trend.length > 0 && (
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[var(--sub)]">
                      {overview.trendGranularity === "hour" ? "24h hourly trend" : `${trend.length}-day trend`}
                    </span>
                    <div className="flex items-center gap-1 bg-[var(--bg)] p-0.5 rounded-md">
                      {(
                        [
                          { id: "visitors", label: "visitors" },
                          { id: "pageViews", label: "views" },
                          { id: "started", label: "started" },
                          { id: "completed", label: "completed" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTrendMetric(opt.id)}
                          className={`px-2 py-0.5 rounded text-[0.66rem] cursor-pointer transition-colors ${
                            trendMetric === opt.id
                              ? "bg-[var(--bg-alt)] text-[var(--main)]"
                              : "text-[var(--sub)] hover:text-[var(--text)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="text-[var(--main)] tabular-nums">
                    {trendTotal} {trendMetric === "pageViews" ? "views" : trendMetric} · {totalSignupsTrend} signups
                  </span>
                </div>

                <div className="flex items-end gap-1 h-28 pt-3">
                  {trend.map((d) => {
                    const val = d[trendMetric];
                    const pct = val > 0 ? Math.max(10, Math.round((val / trendMax) * 100)) : 4;
                    return (
                      <div
                        key={d.bucket}
                        title={`${d.label} — visitors: ${d.visitors}, views: ${d.pageViews}, started: ${d.started}, completed: ${d.completed}, signups: ${d.signups}`}
                        className="flex-1 flex flex-col items-center justify-end gap-1 h-full min-w-0"
                      >
                        {val > 0 && trend.length <= 16 && (
                          <span className="text-[0.6rem] text-[var(--sub)] tabular-nums leading-none">
                            {val}
                          </span>
                        )}
                        <div
                          className="w-full rounded-sm transition-[opacity,background-color] duration-150"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: val > 0 ? "var(--main)" : "var(--bg)",
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[0.65rem] text-[var(--sub)] tabular-nums">
                  <span>{trend[0]?.label}</span>
                  <span>{trend[Math.floor(trend.length / 2)]?.label}</span>
                  <span>{trend[trend.length - 1]?.label}</span>
                </div>
              </div>
            )}

            {/* Traffic breakdown: top pages, referrers, countries, devices & browsers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">top pages (views)</h2>
                {overview.topPages.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">no page views yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.topPages.map((p) => {
                      const maxVal = Math.max(1, ...overview.topPages.map((x) => x.visitors));
                      const pct = Math.max(6, Math.round((p.visitors / maxVal) * 100));
                      return (
                        <div
                          key={p.path}
                          title={`${p.path}: ${p.visitors} visitors, ${p.views} views`}
                          className="flex items-center gap-3 text-xs"
                        >
                          <span className="w-28 sm:w-32 text-[var(--text)] truncate font-mono-code text-[0.72rem]">
                            {p.path}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--main)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                            {p.visitors} ({p.views})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">top referrers (views)</h2>
                {overview.topReferrers.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">waiting for page views...</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.topReferrers.map((r) => {
                      const maxVal = Math.max(1, ...overview.topReferrers.map((x) => x.visitors));
                      const pct = Math.max(6, Math.round((r.visitors / maxVal) * 100));
                      return (
                        <div
                          key={r.host}
                          title={`${r.host}: ${r.visitors} visitors, ${r.views} views`}
                          className="flex items-center gap-3 text-xs"
                        >
                          <span className="w-28 sm:w-32 text-[var(--text)] truncate">{r.host}</span>
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--main)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                            {r.visitors} ({r.views})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">top countries (views)</h2>
                {overview.topCountries.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">waiting for edge traffic...</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.topCountries.map((c) => {
                      const maxVal = Math.max(1, ...overview.topCountries.map((x) => x.visitors));
                      const pct = Math.max(6, Math.round((c.visitors / maxVal) * 100));
                      const countryName = formatCountryName(c.country);
                      return (
                        <div
                          key={c.country}
                          title={`${countryName}: ${c.visitors} visitors, ${c.views} views`}
                          className="flex items-center gap-3 text-xs"
                        >
                          <span className="w-28 sm:w-32 text-[var(--text)] truncate">
                            {countryName}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--main)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                            {c.visitors} ({c.views})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">devices &amp; browsers</h2>
                {overview.byDevice.length === 0 && overview.byBrowser.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">waiting for visits...</p>
                ) : (
                  <div className="flex flex-col gap-4">
                    {overview.byDevice.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[0.68rem] text-[var(--sub)]">devices</div>
                        {overview.byDevice.map((d) => {
                          const maxVal = Math.max(1, ...overview.byDevice.map((x) => x.visitors));
                          const barPct = Math.max(6, Math.round((d.visitors / maxVal) * 100));
                          const sharePct = Math.round((d.visitors / deviceTotal) * 100);
                          return (
                            <div key={d.device} className="flex items-center gap-3 text-xs">
                              <span className="w-28 sm:w-32 text-[var(--text)] truncate">
                                {d.device}
                              </span>
                              <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--main)]"
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
                              <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                                {d.visitors} ({sharePct}%)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {overview.byBrowser.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[0.68rem] text-[var(--sub)]">browsers</div>
                        {overview.byBrowser.map((b) => {
                          const maxVal = Math.max(1, ...overview.byBrowser.map((x) => x.visitors));
                          const barPct = Math.max(6, Math.round((b.visitors / maxVal) * 100));
                          const sharePct = Math.round((b.visitors / browserTotal) * 100);
                          return (
                            <div key={b.browser} className="flex items-center gap-3 text-xs">
                              <span className="w-28 sm:w-32 text-[var(--text)] truncate">
                                {b.browser}
                              </span>
                              <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--main)]"
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
                              <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                                {b.visitors} ({sharePct}%)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Gameplay breakdown: languages + modes & sources */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">tests by language (avg wpm)</h2>
                {overview.byLanguage.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">no completed tests yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.byLanguage.map((row) => {
                      const maxCount = Math.max(1, ...overview.byLanguage.map((r) => r.count));
                      const pct = Math.max(6, Math.round((row.count / maxCount) * 100));
                      return (
                        <div key={row.language} className="flex items-center gap-3 text-xs">
                          <span className="w-20 text-[var(--text)] truncate">{row.language}</span>
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--main)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-24 text-right text-[var(--sub)] tabular-nums">
                            {row.count} ({Math.round(row.avgWpm)})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <h2 className="text-xs text-[var(--sub)]">modes</h2>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {(overview.byMode ?? []).length === 0 ? (
                      <span className="text-[var(--sub)]">no runs yet.</span>
                    ) : (
                      (overview.byMode ?? []).map((row) => (
                        <span
                          key={row.mode}
                          className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--text)] tabular-nums"
                        >
                          {row.mode}: <span className="text-[var(--main)]">{row.count}</span>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <h2 className="text-xs text-[var(--sub)]">snippet sources</h2>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {(overview.bySource ?? []).length === 0 ? (
                      <span className="text-[var(--sub)]">no runs yet.</span>
                    ) : (
                      (overview.bySource ?? []).map((row) => (
                        <span
                          key={row.source}
                          className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--text)] tabular-nums"
                        >
                          {row.source}: <span className="text-[var(--main)]">{row.count}</span>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent completed runs + recent admin actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">recent completed runs (users + guests)</h2>
                {!overview.recentTests || overview.recentTests.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">no completed runs yet.</p>
                ) : (
                  <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="text-[0.66rem] text-[var(--sub)] border-b border-[var(--bg)] sticky top-0 bg-[var(--bg-alt)]">
                        <tr>
                          <th className="text-left py-2 pr-3 font-normal">player</th>
                          <th className="text-left py-2 pr-3 font-normal">lang</th>
                          <th className="text-left py-2 pr-3 font-normal">mode</th>
                          <th className="text-right py-2 pr-3 font-normal">wpm</th>
                          <th className="text-right py-2 pr-3 font-normal">acc</th>
                          <th className="text-right py-2 font-normal">when</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.recentTests.map((r) => (
                          <tr
                            key={r.id}
                            className={
                              r.isFlagged
                                ? "bg-[var(--error)]/14 hover:bg-[var(--error)]/20 border-b border-[var(--error)]/20 last:border-b-0 transition-colors"
                                : "border-b border-[var(--bg)]/60 last:border-b-0"
                            }
                          >
                            <td className="py-2 pr-3 whitespace-nowrap">
                              <span
                                className={
                                  r.isFlagged
                                    ? "text-[var(--error)]"
                                    : r.isGuest
                                    ? "text-[var(--sub)]"
                                    : "text-[var(--text)]"
                                }
                              >
                                {r.username}
                              </span>
                            </td>
                            <td
                              className={`py-2 pr-3 ${
                                r.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                              }`}
                            >
                              {r.language}
                            </td>
                            <td
                              className={`py-2 pr-3 ${
                                r.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                              }`}
                            >
                              {r.mode} {r.subMode !== r.mode ? r.subMode : ""}
                            </td>
                            <td
                              className={`py-2 pr-3 text-right tabular-nums ${
                                r.isFlagged ? "text-[var(--error)]" : "text-[var(--main)]"
                              }`}
                            >
                              {Math.round(r.wpm)}
                            </td>
                            <td
                              className={`py-2 pr-3 text-right tabular-nums ${
                                r.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                              }`}
                            >
                              {Math.round(r.accuracy)}%
                            </td>
                            <td
                              className={`py-2 text-right text-[0.66rem] whitespace-nowrap ${
                                r.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                              }`}
                            >
                              {new Date(r.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <h2 className="text-xs text-[var(--sub)]">recent admin actions</h2>
                {overview.auditLogs.length === 0 ? (
                  <p className="text-xs text-[var(--sub)] py-4">no admin changes logged yet.</p>
                ) : (
                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                    {overview.auditLogs.slice(0, 12).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[var(--bg)]/70 last:border-b-0"
                      >
                        <div className="truncate">
                          <span className="text-[var(--main)]">{log.action}</span>{" "}
                          <span className="text-[var(--sub)]">by {log.adminUsername}</span>
                        </div>
                        <span className="text-[0.65rem] text-[var(--sub)] shrink-0">
                          {new Date(log.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TROLLING & FUN TAB */}
      {tab === "troll" && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">trolling &amp; pranks</h2>
                <p className="text-xs text-[var(--sub)]">
                  apply temporary visual/typing pranks to everyone (non-admins) or one user.
                </p>
              </div>
              {activeTrollCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearTroll({ scope: "all" })}
                  className="px-3 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] text-xs cursor-pointer hover:opacity-85"
                >
                  clear all ({activeTrollCount})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">target</label>
                <PlayerPicker
                  value={trollTarget}
                  onChange={setTrollTarget}
                  users={trollData?.users ?? []}
                  hasGlobalTroll={Boolean(trollData?.globalTroll)}
                  activeTrollUserIds={
                    new Set((trollData?.activeUserTrolls ?? []).map((item) => item.id))
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">duration</label>
                <CustomSelect
                  ariaLabel="Troll duration"
                  value={trollDuration}
                  onChange={setTrollDuration}
                  options={[
                    { value: "5", label: "5 minutes" },
                    { value: "15", label: "15 minutes" },
                    { value: "60", label: "1 hour" },
                    { value: "1440", label: "24 hours" },
                    { value: "forever", label: "until cleared" },
                  ]}
                />
              </div>
            </div>

            {/* 1-Click presets */}
            <div className="flex flex-col gap-2">
              <div className="text-[0.68rem] text-[var(--sub)]">1-click presets</div>
              <div className="flex flex-wrap gap-2 text-xs">
                {(
                  [
                    {
                      label: "flashbang",
                      cfg: {
                        flashbang: true,
                        forceTheme: "paper-light",
                        giantText: true,
                        popupMessage: "my eyes!!",
                      },
                    },
                    {
                      label: "australia (180°)",
                      cfg: { upsideDown: true, blurPulse: true },
                    },
                    {
                      label: "drunk coder",
                      cfg: { forceFunbox: "nausea", comicFont: true, blurPulse: true, swapKeys: true },
                    },
                    {
                      label: "dial-up ssh",
                      cfg: { fakeLag: true, forceFunbox: "crt", bannerText: "connection unstable (260ms ping)" },
                    },
                    {
                      label: "sensory overload",
                      cfg: {
                        rainbowChaos: true,
                        dvdLogo: true,
                        forceFunbox: "earthquake",
                        runawayRestart: true,
                      },
                    },
                    {
                      label: "ant mode",
                      cfg: { tinyText: true, comicFont: true, runawayRestart: true },
                    },
                  ] as Array<{ label: string; cfg: TrollConfig }>
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => void handleApplyTroll(preset.cfg)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-[var(--text)] hover:text-[var(--main)] border border-[var(--sub-alt)]/50 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom builder */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[var(--bg)]">
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">force funbox</label>
                <CustomSelect
                  ariaLabel="Force funbox"
                  value={trollDraft.forceFunbox || ""}
                  onChange={(val) =>
                    setTrollDraft((prev) => ({
                      ...prev,
                      forceFunbox: val as TrollConfig["forceFunbox"],
                    }))
                  }
                  options={[
                    { value: "", label: "none" },
                    { value: "nausea", label: "nausea", hint: "heavy sway" },
                    { value: "earthquake", label: "earthquake", hint: "hard shake" },
                    { value: "mirror", label: "mirror", hint: "flipped" },
                    { value: "crt", label: "crt", hint: "scanlines" },
                    { value: "all_caps", label: "all_caps", hint: "yelling" },
                    { value: "nospace", label: "nospace", hint: "no spaces" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">force theme</label>
                <CustomSelect
                  ariaLabel="Force theme"
                  value={trollDraft.forceTheme || ""}
                  searchable
                  searchPlaceholder="search theme..."
                  onChange={(val) => setTrollDraft((prev) => ({ ...prev, forceTheme: val }))}
                  options={[
                    { value: "", label: "none" },
                    ...THEMES.map((t) => ({
                      value: t.id,
                      label: t.name,
                      swatch: [t.bg, t.main, t.text] as [string, string, string],
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
              {(
                [
                  { key: "flashbang", label: "flashbang" },
                  { key: "dvdLogo", label: "bouncing dvd logo" },
                  { key: "blurPulse", label: "blur pulse" },
                  { key: "rainbowChaos", label: "rainbow chaos" },
                  { key: "fakeLag", label: "fake lag (260ms)" },
                  { key: "upsideDown", label: "upside down (180°)" },
                  { key: "comicFont", label: "comic sans font" },
                  { key: "tinyText", label: "tiny text (9px)" },
                  { key: "giantText", label: "giant text (64px)" },
                  { key: "runawayRestart", label: "runaway restart btn" },
                  { key: "swapKeys", label: "vowel scramble (60%)" },
                ] as Array<{ key: keyof TrollConfig; label: string }>
              ).map((opt) => {
                const active = Boolean(trollDraft[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setTrollDraft((prev) => ({
                        ...prev,
                        [opt.key]: !active,
                        ...(opt.key === "tinyText" && !active ? { giantText: false } : {}),
                        ...(opt.key === "giantText" && !active ? { tinyText: false } : {}),
                      }))
                    }
                    className={`px-3 py-2 rounded-lg text-left cursor-pointer border transition-colors ${
                      active
                        ? "bg-[var(--main)]/15 border-[var(--main)]/50 text-[var(--main)]"
                        : "bg-[var(--bg)] border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">custom top banner (optional)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={trollDraft.bannerText || ""}
                  onChange={(e) => setTrollDraft((prev) => ({ ...prev, bannerText: e.target.value }))}
                  placeholder="e.g. skill issue detected"
                  className="tc-input text-xs py-2"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[var(--sub)]">one-time popup message (optional)</label>
                <input
                  type="text"
                  maxLength={400}
                  value={trollDraft.popupMessage || ""}
                  onChange={(e) => setTrollDraft((prev) => ({ ...prev, popupMessage: e.target.value }))}
                  placeholder="shows once until dismissed"
                  className="tc-input text-xs py-2"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleApplyTroll()}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                apply troll
              </button>
            </div>
          </div>

          {/* Active trolls list */}
          <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
            <h3 className="text-xs text-[var(--sub)]">active trolls</h3>
            {!trollData?.globalTroll && (trollData?.activeUserTrolls.length ?? 0) === 0 ? (
              <p className="text-xs text-[var(--sub)]">no active trolls right now.</p>
            ) : (
              <div className="flex flex-col divide-y divide-[var(--bg)] text-xs">
                {trollData?.globalTroll && (
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[var(--main)] font-medium">everyone (non-admins)</span>
                      <span className="ml-2 text-[var(--sub)]">
                        {Object.keys(trollData.globalTroll)
                          .filter((k) => k !== "expiresAt" && k !== "popupNonce")
                          .join(", ")}
                        {trollData.globalTroll.expiresAt
                          ? ` · until ${new Date(trollData.globalTroll.expiresAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`
                          : " · manual"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleClearTroll({ scope: "global" })}
                      className="text-[var(--error)] hover:underline cursor-pointer shrink-0"
                    >
                      clear
                    </button>
                  </div>
                )}
                {(trollData?.activeUserTrolls ?? []).map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[var(--text)] font-medium">{item.username}</span>
                      <span className="ml-2 text-[var(--sub)]">
                        {Object.keys(item.troll)
                          .filter((k) => k !== "expiresAt" && k !== "popupNonce")
                          .join(", ")}
                        {item.troll.expiresAt
                          ? ` · until ${new Date(item.troll.expiresAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`
                          : " · manual"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleClearTroll({ userId: item.id })}
                      className="text-[var(--error)] hover:underline cursor-pointer shrink-0"
                    >
                      clear
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SYSTEM, RESULTS, SESSIONS & BACKUPS */}
      {(tab === "system" || tab === "results" || tab === "sessions" || tab === "backups") && (
        <div className="flex flex-col gap-4">
          {/* SUB-TAB 1: SYSTEM & CLEANUP */}
          {tab === "system" && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
                  <div className="text-[0.68rem] text-[var(--sub)]">version</div>
                  <div className="text-xl font-medium text-[var(--main)] tabular-nums">
                    {systemInfo?.version || APP_VERSION}
                  </div>
                  <div className="text-[0.64rem] text-[var(--sub)]">
                    {systemInfo?.driver === "d1" ? "Cloudflare D1" : systemInfo?.driver || "checking..."}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
                  <div className="text-[0.68rem] text-[var(--sub)]">db latency</div>
                  <div className="text-xl font-medium text-[var(--main)] tabular-nums">
                    {systemInfo ? `${systemInfo.dbPingMs}ms` : "—"}
                  </div>
                  <div className="text-[0.64rem] text-[var(--sub)]">SELECT 1 ping</div>
                </div>
                <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
                  <div className="text-[0.68rem] text-[var(--sub)]">active sessions</div>
                  <div className="text-xl font-medium text-[var(--text)] tabular-nums">
                    {systemInfo?.counts.activeSessions ?? "—"}
                  </div>
                  <div className="text-[0.64rem] text-[var(--sub)]">
                    {systemInfo?.counts.expiredSessions ?? 0} expired
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
                  <div className="text-[0.68rem] text-[var(--sub)]">verify codes</div>
                  <div className="text-xl font-medium text-[var(--text)] tabular-nums">
                    {systemInfo?.counts.emailVerificationCodes ?? "—"}
                  </div>
                  <div className="text-[0.64rem] text-[var(--sub)]">pending signups</div>
                </div>
              </div>

              {/* Table row counts */}
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--sub)]">database table counts</span>
                  <button
                    type="button"
                    onClick={() => void loadSystemInfo()}
                    className="flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <RefreshCw size={12} className={systemLoading ? "animate-spin" : ""} />
                    <span>refresh</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { k: "users", v: systemInfo?.counts.users ?? 0, sub: `${systemInfo?.counts.bannedUsers ?? 0} banned` },
                    { k: "sessions", v: systemInfo?.counts.sessions ?? 0, sub: `${systemInfo?.counts.expiredSessions ?? 0} expired` },
                    { k: "test_results", v: systemInfo?.counts.testResults ?? 0, sub: `${systemInfo?.counts.guestResults ?? 0} guest` },
                    { k: "email_verify", v: systemInfo?.counts.emailVerificationCodes ?? 0 },
                    { k: "analytics_events", v: systemInfo?.counts.analyticsEvents ?? 0 },
                    { k: "announcements", v: systemInfo?.counts.announcements ?? 0, sub: `${systemInfo?.counts.activeAnnouncements ?? 0} active` },
                    { k: "github_sources", v: systemInfo?.counts.githubSources ?? 0 },
                    { k: "snippet_cache", v: systemInfo?.counts.snippetCache ?? 0 },
                    { k: "rate_limits", v: systemInfo?.counts.rateLimits ?? 0, sub: `${systemInfo?.counts.expiredRateLimits ?? 0} expired` },
                    { k: "reset_tokens", v: systemInfo?.counts.passwordResetTokens ?? 0, sub: `${systemInfo?.counts.expiredResetTokens ?? 0} expired` },
                    { k: "audit_logs", v: systemInfo?.counts.auditLogs ?? 0 },
                    { k: "oauth_accounts", v: systemInfo?.counts.oauthAccounts ?? 0 },
                    { k: "user_notifications", v: systemInfo?.counts.userNotifications ?? 0 },
                    { k: "result_replays", v: systemInfo?.counts.resultReplays ?? 0 },
                  ].map((row) => (
                    <div key={row.k} className="rounded-lg bg-[var(--bg)] px-3 py-2.5 flex flex-col gap-0.5">
                      <span className="text-[0.66rem] text-[var(--sub)] font-mono-code">{row.k}</span>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-[var(--text)] tabular-nums">{row.v}</span>
                        {row.sub && <span className="text-[0.62rem] text-[var(--sub)] tabular-nums">{row.sub}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cleanup & Cache Actions */}
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="text-xs text-[var(--sub)]">maintenance &amp; cleanup</h2>
                    <p className="text-[0.7rem] text-[var(--sub)]">
                      isolate cache ttl: {systemInfo?.caches.ttlSec ?? 60}s · settings:{" "}
                      {systemInfo?.caches.settingsCached ? "warm" : "cold"} · announcements:{" "}
                      {systemInfo?.caches.announcementsCached ? "warm" : "cold"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[var(--sub)]">prune window:</span>
                    <CustomSelect
                      ariaLabel="Prune age in days"
                      value={String(pruneDays)}
                      onChange={(v) => setPruneDays(Number(v))}
                      className="min-w-[115px]"
                      buttonClassName="py-1 text-[0.72rem]"
                      options={[
                        { value: "30", label: "30 days" },
                        { value: "60", label: "60 days" },
                        { value: "90", label: "90 days" },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => void runSystemAction("purge_expired_sessions")}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>purge expired sessions</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.expiredSessions ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSystemAction("clear_rate_limits")}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>clear rate limits</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.rateLimits ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSystemAction("purge_reset_tokens")}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>purge reset tokens</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.expiredResetTokens ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSystemAction("purge_verification_codes")}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>purge expired verify codes</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.emailVerificationCodes ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSystemAction("flush_caches")}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>flush isolate caches</span>
                    <span className="text-[var(--sub)]">now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `prune analytics older than ${pruneDays} days?`,
                        description:
                          "This permanently deletes older analytics event rows from D1.",
                        confirmLabel: "prune analytics",
                        danger: true,
                        onConfirm: () => runSystemAction("prune_analytics"),
                      })
                    }
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>prune analytics (&gt;{pruneDays}d)</span>
                    <span className="text-[var(--sub)]">run</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `prune guest runs older than ${pruneDays} days?`,
                        description:
                          "This permanently deletes anonymous guest test results older than the selected window.",
                        confirmLabel: "prune guest runs",
                        danger: true,
                        onConfirm: () => runSystemAction("prune_guest_runs"),
                      })
                    }
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>prune guest runs (&gt;{pruneDays}d)</span>
                    <span className="text-[var(--sub)]">run</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `purge read notifications older than ${pruneDays} days?`,
                        description:
                          "Deletes already-read user notifications older than the selected window.",
                        confirmLabel: "purge read",
                        danger: true,
                        onConfirm: () => runSystemAction("purge_read_notifications"),
                      })
                    }
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>purge read notifications (&gt;{pruneDays}d)</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.userNotifications ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: "purge orphan replay blobs?",
                        description:
                          "Deletes stored keystroke replays whose parent test_result no longer exists.",
                        confirmLabel: "purge orphans",
                        danger: true,
                        onConfirm: () => runSystemAction("purge_orphan_replays"),
                      })
                    }
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>purge orphan replays</span>
                    <span className="text-[var(--main)] tabular-nums">
                      {systemInfo?.counts.resultReplays ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendStreakReminders()}
                    className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
                  >
                    <span>send streak reminders</span>
                    <span className="text-[var(--main)]">email</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: RESULTS EXPLORER */}
          {tab === "results" && (
            <div className="flex flex-col gap-4">
              <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={expSearch}
                  onChange={(e) => setExpSearch(e.target.value)}
                  placeholder="search player..."
                  className="tc-input text-xs py-1.5 px-3 w-40"
                />
                <CustomSelect
                  ariaLabel="Filter results by language"
                  value={expLang}
                  searchable
                  searchPlaceholder="language..."
                  onChange={setExpLang}
                  className="min-w-[140px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "lang: all" },
                    ...LANGUAGES.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
                <CustomSelect
                  ariaLabel="Filter results by mode"
                  value={expMode}
                  onChange={setExpMode}
                  className="min-w-[125px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "mode: all" },
                    ...["time", "lines", "snippet", "github", "daily", "custom"].map((m) => ({
                      value: m,
                      label: m,
                    })),
                  ]}
                />
                <CustomSelect
                  ariaLabel="Filter results by player type"
                  value={expPlayer}
                  onChange={(v) => setExpPlayer(v as PlayerFilter)}
                  className="min-w-[130px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "players: all" },
                    { value: "users", label: "users" },
                    { value: "guests", label: "guests" },
                  ]}
                />
                <CustomSelect
                  ariaLabel="Filter results by status"
                  value={expFlagged}
                  onChange={(v) => setExpFlagged(v as "all" | "flagged" | "clean")}
                  className="min-w-[125px]"
                  buttonClassName="py-1.5 text-[0.72rem]"
                  options={[
                    { value: "all", label: "status: all" },
                    { value: "flagged", label: "flagged" },
                    { value: "clean", label: "clean" },
                  ]}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={expMinWpm}
                  onChange={(e) => setExpMinWpm(e.target.value.replace(/\D/g, ""))}
                  placeholder="min wpm"
                  className="tc-input text-xs py-1.5 px-2.5 w-24 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => void loadExplorerResults()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] text-[0.72rem] text-[var(--main)] cursor-pointer"
                >
                  <RefreshCw size={12} className={explorerLoading ? "animate-spin" : ""} />
                  <span>apply</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScoreModalState({ mode: "create", initial: null })}
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--main)] text-[var(--bg)] text-[0.72rem] font-medium cursor-pointer"
                >
                  <Plus size={12} />
                  <span>add score</span>
                </button>
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                      <th className="py-2.5 px-4 font-normal">player</th>
                      <th className="py-2.5 px-3 font-normal">lang</th>
                      <th className="py-2.5 px-3 font-normal">mode</th>
                      <th className="py-2.5 px-3 font-normal text-right">wpm</th>
                      <th className="py-2.5 px-3 font-normal text-right">acc</th>
                      <th className="hidden sm:table-cell py-2.5 px-3 font-normal text-right">when</th>
                      <th className="py-2.5 px-4 font-normal text-right">actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {explorerResults.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[var(--sub)]">
                          {explorerLoading ? "loading results..." : "no results match these filters."}
                        </td>
                      </tr>
                    ) : (
                      explorerResults.map((r) => (
                        <tr
                          key={r.id}
                          className={
                            r.isFlagged
                              ? "bg-[var(--error)]/14 hover:bg-[var(--error)]/20 border-b border-[var(--error)]/20 last:border-b-0 transition-colors"
                              : "border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35"
                          }
                        >
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span
                              className={
                                r.isFlagged
                                  ? "text-[var(--error)]"
                                  : r.isGuest
                                  ? "text-[var(--sub)]"
                                  : "text-[var(--text)]"
                              }
                            >
                              {r.username}
                            </span>
                            {r.isFlagged && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-[var(--error)]/20 text-[var(--error)] text-[0.62rem]">
                                flagged
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3 ${
                              r.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                            }`}
                          >
                            {r.language}
                          </td>
                          <td
                            className={`py-2.5 px-3 ${
                              r.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                            }`}
                          >
                            {r.mode} {r.subMode !== r.mode ? r.subMode : ""}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right tabular-nums ${
                              r.isFlagged ? "text-[var(--error)]" : "text-[var(--main)]"
                            }`}
                          >
                            {Math.round(r.wpm)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right tabular-nums ${
                              r.isFlagged ? "text-[var(--error)]" : "text-[var(--text)]"
                            }`}
                          >
                            {Math.round(r.accuracy)}%
                          </td>
                          <td
                            className={`hidden sm:table-cell py-2.5 px-3 text-right text-[0.68rem] whitespace-nowrap ${
                              r.isFlagged ? "text-[var(--error)]/80" : "text-[var(--sub)]"
                            }`}
                          >
                            {new Date(r.createdAt).toLocaleString([], {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setScoreModalState({
                                    mode: "edit",
                                    initial: {
                                      id: r.id,
                                      userId: r.userId ?? null,
                                      username: r.username,
                                      language: r.language,
                                      mode: r.mode,
                                      subMode: r.subMode,
                                      wpm: r.wpm,
                                      rawWpm: r.rawWpm,
                                      accuracy: r.accuracy,
                                      consistency: r.consistency,
                                      durationSec: r.durationSec,
                                      isFlagged: r.isFlagged,
                                      flagReason: r.flagReason,
                                    },
                                  })
                                }
                                className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                              >
                                edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void openResultReview(
                                    r.id,
                                    explorerResults.map((x) => x.id)
                                  )
                                }
                                className="text-[var(--main)] hover:underline cursor-pointer"
                              >
                                review
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (r.isFlagged) {
                                    void handleToggleFlagResult(r.id, false);
                                  } else {
                                    setFlagReasonDraft("suspected macro / bot");
                                    setFlagModalTarget({
                                      id: r.id,
                                      username: r.username,
                                      wpm: r.wpm,
                                      language: r.language,
                                    });
                                  }
                                }}
                                className="text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                              >
                                {r.isFlagged ? "approve" : "flag"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteExplorerResult(r.id)}
                                className="text-[var(--error)] hover:underline cursor-pointer"
                              >
                                delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUB-TAB 3: ORGANIZED SESSION MANAGER */}
          {tab === "sessions" && (() => {
            const q = sessionSearch.trim().toLowerCase();
            const filteredSessions = sessionsList.filter((s) => {
              if (sessionRoleFilter !== "all" && s.role !== sessionRoleFilter) return false;
              if (sessionDeviceFilter !== "all" && (s.deviceType || "desktop") !== sessionDeviceFilter) {
                return false;
              }
              if (q) {
                const hay = `${s.username} ${s.browser || ""} ${s.os || ""} ${s.userAgent}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

            const uniqueUserIds = new Set(sessionsList.map((s) => s.userId));
            const adminSessionCount = sessionsList.filter((s) => s.role === "admin").length;
            const mobileSessionCount = sessionsList.filter(
              (s) => s.deviceType === "mobile" || s.deviceType === "tablet"
            ).length;
            const desktopSessionCount = sessionsList.length - mobileSessionCount;

            const groupedMap = new Map<
              string,
              {
                userId: string;
                username: string;
                role: "user" | "admin";
                avatarUrl: string;
                githubHandle: string;
                sessions: AdminSessionRow[];
                hasCurrent: boolean;
                latestAt: string;
              }
            >();
            for (const s of filteredSessions) {
              const existing = groupedMap.get(s.userId);
              if (existing) {
                existing.sessions.push(s);
                if (s.isCurrent) existing.hasCurrent = true;
                if (s.createdAt > existing.latestAt) existing.latestAt = s.createdAt;
              } else {
                groupedMap.set(s.userId, {
                  userId: s.userId,
                  username: s.username,
                  role: s.role,
                  avatarUrl: s.avatarUrl || "",
                  githubHandle: s.githubHandle || "",
                  sessions: [s],
                  hasCurrent: s.isCurrent,
                  latestAt: s.createdAt,
                });
              }
            }
            const userGroups = Array.from(groupedMap.values()).sort((a, b) => {
              if (a.hasCurrent !== b.hasCurrent) return Number(b.hasCurrent) - Number(a.hasCurrent);
              if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
              return b.latestAt.localeCompare(a.latestAt);
            });

            return (
              <div className="flex flex-col gap-4">
                {/* Summary KPI strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-[var(--bg-alt)] p-4">
                    <div className="text-[0.68rem] text-[var(--sub)]">active sessions</div>
                    <div className="text-xl text-[var(--main)] tabular-nums mt-1">
                      {sessionsList.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-alt)] p-4">
                    <div className="text-[0.68rem] text-[var(--sub)]">signed-in users</div>
                    <div className="text-xl text-[var(--text)] tabular-nums mt-1">
                      {uniqueUserIds.size}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-alt)] p-4">
                    <div className="text-[0.68rem] text-[var(--sub)]">admin sessions</div>
                    <div className="text-xl text-[var(--text)] tabular-nums mt-1">
                      {adminSessionCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-alt)] p-4">
                    <div className="text-[0.68rem] text-[var(--sub)]">desktop / mobile</div>
                    <div className="text-xl text-[var(--text)] tabular-nums mt-1">
                      {desktopSessionCount} / {mobileSessionCount}
                    </div>
                  </div>
                </div>

                {/* Filter & action toolbar */}
                <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search
                      size={12}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={sessionSearch}
                      onChange={(e) => setSessionSearch(e.target.value)}
                      placeholder="search user, browser, os..."
                      className="tc-input bg-[var(--bg)] text-xs py-1.5 pl-8 pr-3"
                    />
                  </div>

                  <div className="flex items-center gap-1 bg-[var(--bg)] rounded-lg p-1">
                    {(["all", "admin", "user"] as const).map((rf) => (
                      <button
                        key={rf}
                        type="button"
                        onClick={() => setSessionRoleFilter(rf)}
                        className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                          sessionRoleFilter === rf
                            ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                            : "text-[var(--sub)] hover:text-[var(--text)]"
                        }`}
                      >
                        {rf === "all" ? "all" : `${rf}s`}
                      </button>
                    ))}
                  </div>

                  <CustomSelect
                    ariaLabel="Filter sessions by device"
                    value={sessionDeviceFilter}
                    onChange={(v) =>
                      setSessionDeviceFilter(v as "all" | "desktop" | "mobile" | "tablet")
                    }
                    className="min-w-[130px]"
                    buttonClassName="py-1.5 text-[0.72rem]"
                    options={[
                      { value: "all", label: "device: all" },
                      { value: "desktop", label: "desktop" },
                      { value: "mobile", label: "mobile" },
                      { value: "tablet", label: "tablet" },
                    ]}
                  />

                  <div className="flex items-center gap-1 bg-[var(--bg)] rounded-lg p-1">
                    {(
                      [
                        { id: "grouped", label: "by user" },
                        { id: "timeline", label: "timeline" },
                      ] as const
                    ).map((vm) => (
                      <button
                        key={vm.id}
                        type="button"
                        onClick={() => setSessionViewMode(vm.id)}
                        className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                          sessionViewMode === vm.id
                            ? "bg-[var(--sub-alt)] text-[var(--text)] font-medium"
                            : "text-[var(--sub)] hover:text-[var(--text)]"
                        }`}
                      >
                        {vm.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void loadSessions()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <RefreshCw size={12} className={sessionsLoading ? "animate-spin" : ""} />
                    <span>refresh</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: "revoke all non-admin sessions?",
                        description:
                          "Every signed-in non-admin user will be logged out immediately.",
                        confirmLabel: "revoke all",
                        danger: true,
                        onConfirm: handleRevokeNonAdminSessions,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] text-[0.7rem] cursor-pointer hover:opacity-85"
                  >
                    revoke non-admin
                  </button>
                </div>

                {/* Empty / loading state */}
                {filteredSessions.length === 0 ? (
                  <div className="rounded-xl bg-[var(--bg-alt)] py-12 text-center text-xs text-[var(--sub)]">
                    {sessionsLoading
                      ? "loading sessions..."
                      : sessionsList.length === 0
                      ? "no active sessions."
                      : "no sessions match these filters."}
                  </div>
                ) : sessionViewMode === "grouped" ? (
                  <div className="flex flex-col gap-3">
                    {userGroups.map((group) => {
                      const isOpen = !collapsedSessionUsers[group.userId];
                      const handle = group.githubHandle.replace(/^@/, "").trim();
                      const avatarSrc =
                        group.avatarUrl ||
                        (handle
                          ? `https://github.com/${encodeURIComponent(handle)}.png?size=48`
                          : "");
                      const isCreator = isCreatorUsername(group.username);
                      const hasOtherSessions = group.hasCurrent && group.sessions.length > 1;
                      const showRevokeAll = !group.hasCurrent || hasOtherSessions;

                      return (
                        <div
                          key={group.userId}
                          className="rounded-xl bg-[var(--bg-alt)] overflow-hidden"
                        >
                          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedSessionUsers((prev) => ({
                                  ...prev,
                                  [group.userId]: isOpen,
                                }))
                              }
                              className="flex items-center gap-3 min-w-0 cursor-pointer text-left flex-1"
                            >
                              <ChevronDown
                                size={14}
                                className={`text-[var(--sub)] shrink-0 transition-transform duration-150 ${
                                  isOpen ? "rotate-0" : "-rotate-90"
                                }`}
                              />
                              <span className="w-7 h-7 rounded-full bg-[var(--bg)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)] ring-1 ring-[var(--sub-alt)]/60">
                                {avatarSrc ? (
                                  <img
                                    src={avatarSrc}
                                    alt=""
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User size={13} />
                                )}
                              </span>
                              <span className="text-sm text-[var(--text)] font-medium truncate">
                                {group.username}
                              </span>
                              {isCreator ? (
                                <UserTag icon="crown" label="Creator" size="sm" />
                              ) : group.role === "admin" ? (
                                <UserTag icon="shield" label="Admin" size="sm" />
                              ) : null}
                              {group.hasCurrent && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.62rem] shrink-0">
                                  this device
                                </span>
                              )}
                            </button>

                            <div className="flex items-center gap-3 text-xs shrink-0">
                              <span className="text-[var(--sub)] tabular-nums">
                                {group.sessions.length} session
                                {group.sessions.length === 1 ? "" : "s"} · last{" "}
                                {formatRelPast(group.latestAt)}
                              </span>
                              {showRevokeAll && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    askConfirm({
                                      title: group.hasCurrent
                                        ? `revoke other devices for ${group.username}?`
                                        : `revoke all sessions for ${group.username}?`,
                                      description: group.hasCurrent
                                        ? "All other active sessions on this account will be signed out."
                                        : "This user will be signed out on every device immediately.",
                                      confirmLabel: group.hasCurrent ? "revoke others" : "revoke all",
                                      danger: true,
                                      onConfirm: () =>
                                        handleRevokeUserSessions(
                                          group.userId,
                                          group.username,
                                          group.hasCurrent
                                        ),
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[var(--error)]/12 text-[var(--error)] text-[0.68rem] cursor-pointer hover:bg-[var(--error)]/20 transition-colors"
                                >
                                  {group.hasCurrent ? "revoke other devices" : "revoke all"}
                                </button>
                              )}
                            </div>
                          </div>

                          <div
                            className="tc-accordion-content"
                            data-open={isOpen ? "true" : "false"}
                          >
                            <div className="tc-accordion-inner">
                              <div className="border-t border-[var(--bg)] divide-y divide-[var(--bg)]/60">
                                {group.sessions.map((s) => (
                                  <div
                                    key={s.id}
                                    className={`px-4 pl-11 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                                      s.isCurrent ? "bg-[var(--main)]/[0.04]" : ""
                                    }`}
                                  >
                                    <div
                                      className="flex items-center gap-2.5 min-w-0 flex-1"
                                      title={s.userAgent}
                                    >
                                      <SessionDeviceIcon type={s.deviceType} />
                                      <span className="text-[var(--text)] truncate">
                                        {s.browser || "Other"} · {s.os || "Other"}
                                      </span>
                                      <span className="text-[0.64rem] text-[var(--sub)] hidden sm:inline">
                                        {s.deviceType || "desktop"}
                                      </span>
                                      {s.isCurrent && (
                                        <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.6rem] shrink-0">
                                          current
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-4 text-[0.7rem] text-[var(--sub)] tabular-nums shrink-0">
                                      <span title={new Date(s.createdAt).toLocaleString()}>
                                        started {formatRelPast(s.createdAt)}
                                      </span>
                                      <span
                                        className="hidden sm:inline"
                                        title={new Date(s.expiresAt).toLocaleString()}
                                      >
                                        exp {formatRelFuture(s.expiresAt)}
                                      </span>
                                      {s.isCurrent ? (
                                        <span className="text-[var(--main)] w-12 text-right">
                                          active
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => void handleRevokeSession(s.id)}
                                          className="text-[var(--error)] hover:underline cursor-pointer w-12 text-right"
                                        >
                                          revoke
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                          <th className="py-2.5 px-4 font-normal">user</th>
                          <th className="py-2.5 px-3 font-normal">device</th>
                          <th className="hidden sm:table-cell py-2.5 px-3 font-normal text-right">
                            started
                          </th>
                          <th className="py-2.5 px-3 font-normal text-right">expires</th>
                          <th className="py-2.5 px-4 font-normal text-right">action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSessions.map((s) => {
                          const handle = (s.githubHandle || "").replace(/^@/, "").trim();
                          const avatarSrc =
                            s.avatarUrl ||
                            (handle
                              ? `https://github.com/${encodeURIComponent(handle)}.png?size=48`
                              : "");
                          return (
                            <tr
                              key={s.id}
                              className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35"
                            >
                              <td className="py-2.5 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-[var(--bg)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)]">
                                    {avatarSrc ? (
                                      <img
                                        src={avatarSrc}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <User size={11} />
                                    )}
                                  </span>
                                  <span className="text-[var(--text)]">{s.username}</span>
                                  {s.role === "admin" && (
                                    <UserTag
                                      icon={isCreatorUsername(s.username) ? "crown" : "shield"}
                                      label={isCreatorUsername(s.username) ? "Creator" : "Admin"}
                                      size="sm"
                                    />
                                  )}
                                  {s.isCurrent && (
                                    <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.6rem]">
                                      current
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3" title={s.userAgent}>
                                <div className="flex items-center gap-2 text-[var(--text)]">
                                  <SessionDeviceIcon type={s.deviceType} />
                                  <span>
                                    {s.browser || "Other"} · {s.os || "Other"}
                                  </span>
                                </div>
                              </td>
                              <td className="hidden sm:table-cell py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] tabular-nums whitespace-nowrap">
                                {formatRelPast(s.createdAt)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] tabular-nums whitespace-nowrap">
                                {formatRelFuture(s.expiresAt)}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {s.isCurrent ? (
                                  <span className="text-[var(--main)] text-[0.7rem]">active</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void handleRevokeSession(s.id)}
                                    className="text-[var(--error)] hover:underline cursor-pointer"
                                  >
                                    revoke
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {/* SUB-TAB 4: BACKUPS & EXPORT */}
          {tab === "backups" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                {
                  scope: "config",
                  title: "site config",
                  desc: "Settings, GitHub sources, and all announcements.",
                },
                {
                  scope: "users",
                  title: "users (sanitized)",
                  desc: "All accounts with roles, tags, bios, and achievements (password hashes excluded).",
                },
                {
                  scope: "results",
                  title: "test results",
                  desc: "Latest 2,000 test results with WPM, accuracy, modes, and flag status.",
                },
                {
                  scope: "audit",
                  title: "audit logs",
                  desc: "Latest 1,000 admin actions for review and record keeping.",
                },
              ].map((item) => (
                <div
                  key={item.scope}
                  className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-medium text-[var(--text)]">{item.title}</h3>
                    <p className="text-xs text-[var(--sub)] leading-relaxed">{item.desc}</p>
                  </div>
                  <div>
                    <a
                      href={`/api/admin/export?scope=${item.scope}`}
                      download
                      className="tc-btn-subtle bg-[var(--bg)] inline-flex items-center gap-2 text-xs py-2 px-3.5"
                    >
                      <Download size={13} />
                      <span>download json</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {tab === "announcements" && (
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSaveAnnouncement} className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[var(--text)]">
                {editingAnnId ? "edit announcement" : "new announcement"}
              </h2>
              {editingAnnId && (
                <button type="button" onClick={resetAnnForm} className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer">
                  cancel edit
                </button>
              )}
            </div>

            {/* Live Banner Preview */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.68rem] text-[var(--sub)]">live banner preview</span>
              <div
                className="w-full py-2 px-4 rounded-md text-center text-xs font-medium"
                style={{ backgroundColor: previewColors.bg, color: previewColors.fg }}
              >
                <span className="font-semibold">{annTitle || "announcement title"}:</span>{" "}
                <span className="opacity-90">
                  {annMessage || "Your message will appear across the top of typer.codes."}
                </span>{" "}
                {annLinkText && <span className="underline">{annLinkText}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="title (e.g. new rust generator)"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  ariaLabel="Announcement placement"
                  value={annPlacement}
                  onChange={(v) => setAnnPlacement(v as AnnouncementPlacement)}
                  options={[
                    { value: "both", label: "banner + drawer" },
                    { value: "banner", label: "banner only" },
                    { value: "inbox", label: "drawer only" },
                  ]}
                />
                <CustomSelect
                  ariaLabel="Announcement variant"
                  value={annVariant}
                  onChange={(v) => setAnnVariant(v as AnnouncementVariant)}
                  options={[
                    { value: "accent", label: "accent (main)" },
                    { value: "info", label: "info (blue)" },
                    { value: "release", label: "release (green)" },
                    { value: "warning", label: "warning (red)" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3 items-start">
              <CustomSelect
                ariaLabel="Drawer category"
                value={annCategory}
                onChange={(v) => setAnnCategory(v as AnnouncementCategory)}
                options={[
                  { value: "announcement", label: "category: announcements" },
                  { value: "inbox", label: "category: inbox" },
                  { value: "notification", label: "category: notifications" },
                ]}
              />
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  maxLength={24}
                  placeholder="tag (optional, e.g. release, update, event, maintenance)"
                  value={annTag}
                  onChange={(e) => setAnnTag(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  {["release", "update", "event", "maintenance", "tip", "news"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAnnTag((prev) => (prev === preset ? "" : preset))}
                      className={`text-[0.66rem] px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        annTag === preset
                          ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                          : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <textarea
              placeholder="announcement message..."
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              required
              rows={2}
              className="tc-input bg-[var(--bg)] text-xs"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="link text (optional)"
                value={annLinkText}
                onChange={(e) => setAnnLinkText(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <input
                type="text"
                placeholder="link url (/about or https://...)"
                value={annLinkUrl}
                onChange={(e) => setAnnLinkUrl(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <CustomNumberInput
                value={annPriority}
                min={-100}
                max={100}
                step={1}
                suffix="prio"
                ariaLabel="Announcement priority"
                bgClass="bg-[var(--bg)]"
                onChange={(next) => setAnnPriority(next)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">starts at (optional schedule)</label>
                <input
                  type="datetime-local"
                  value={annStartsAt}
                  onChange={(e) => setAnnStartsAt(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">ends at (optional expiration)</label>
                <input
                  type="datetime-local"
                  value={annEndsAt}
                  onChange={(e) => setAnnEndsAt(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-5 text-xs text-[var(--text)]">
                <CustomCheckbox
                  checked={annActive}
                  onChange={setAnnActive}
                  label="active"
                />
                <CustomCheckbox
                  checked={annDismissible}
                  onChange={setAnnDismissible}
                  label="dismissible"
                />
              </div>

              <button type="submit" className="tc-btn-primary text-xs py-2">
                <Plus size={14} />
                <span>{editingAnnId ? "save changes" : "publish announcement"}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-[var(--text)]">{a.title}</span>
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.category || "announcement"}
                    </span>
                    {a.tag && (
                      <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--main)] border border-[var(--sub-alt)]/60">
                        {a.tag}
                      </span>
                    )}
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.placement}
                    </span>
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.variant}
                    </span>
                    <span
                      className={`text-[0.65rem] px-2 py-0.5 rounded ${
                        a.isActive
                          ? "bg-[var(--main)]/15 text-[var(--main)]"
                          : "bg-[var(--bg)] text-[var(--sub)]"
                      }`}
                    >
                      {a.isActive ? "active" : "paused"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--sub)] truncate">{a.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnId(a.id);
                      setAnnTitle(a.title);
                      setAnnMessage(a.message);
                      setAnnLinkText(a.linkText || "");
                      setAnnLinkUrl(a.linkUrl || "");
                      setAnnPlacement(a.placement);
                      setAnnVariant(a.variant);
                      setAnnCategory(a.category || "announcement");
                      setAnnTag(a.tag || "");
                      setAnnPriority(a.priority);
                      setAnnDismissible(a.dismissible);
                      setAnnActive(a.isActive);
                      setAnnStartsAt(a.startsAt ? a.startsAt.slice(0, 16) : "");
                      setAnnEndsAt(a.endsAt ? a.endsAt.slice(0, 16) : "");
                    }}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
                  >
                    edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAnnouncement(a)}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
                  >
                    {a.isActive ? "pause" : "activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `delete announcement "${a.title}"?`,
                        description:
                          "This permanently removes the announcement for all users.",
                        confirmLabel: "delete",
                        danger: true,
                        onConfirm: () => handleDeleteAnnouncement(a.id),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--error)] hover:bg-[var(--bg)] cursor-pointer transition-colors"
                  >
                    delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (dmTargetMode !== "single") {
                const groupLabel =
                  dmTargetMode === "all"
                    ? "all active (non-banned) users"
                    : dmTargetMode === "admins"
                    ? "all admin users"
                    : "all Discord-linked users";
                askConfirm({
                  title: `broadcast message to ${groupLabel}?`,
                  description: `Sends "${dmTitle.trim()}" into each matching user's ${dmCategory}.`,
                  confirmLabel: "send broadcast",
                  danger: false,
                  onConfirm: () =>
                    handleSendDirectMessage("", {
                      targetGroup: dmTargetMode,
                      category: dmCategory,
                    }),
                });
                return;
              }
              void handleSendDirectMessage(dmUserId, { category: dmCategory });
            }}
            className="rounded-xl bg-[var(--bg-alt)] p-5 sm:p-6 flex flex-col gap-3.5"
          >
            <div>
              <h2 className="text-sm font-medium text-[var(--main)]">direct message / broadcast</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                send a private message to one player or broadcast to a group&apos;s inbox or notifications.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">target</label>
                <CustomSelect
                  ariaLabel="Message target mode"
                  value={dmTargetMode}
                  onChange={(v) =>
                    setDmTargetMode(v as "single" | "all" | "admins" | "linked_discord")
                  }
                  buttonClassName="py-2 text-xs"
                  options={[
                    { value: "single", label: "single user" },
                    { value: "all", label: "all active users" },
                    { value: "admins", label: "all admins" },
                    { value: "linked_discord", label: "discord-linked users" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">category</label>
                <CustomSelect
                  ariaLabel="Message category"
                  value={dmCategory}
                  onChange={(v) => setDmCategory(v as "inbox" | "notification")}
                  buttonClassName="py-2 text-xs"
                  options={[
                    { value: "inbox", label: "inbox" },
                    { value: "notification", label: "notification" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">tag</label>
                <input
                  type="text"
                  maxLength={24}
                  value={dmTag}
                  onChange={(e) => setDmTag(e.target.value)}
                  placeholder="admin"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
              </div>
            </div>
            {dmTargetMode === "single" && (
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">recipient</label>
                <PlayerPicker
                  value={dmUserId}
                  onChange={setDmUserId}
                  users={users}
                  allowGlobal={false}
                  placeholder="select user..."
                />
              </div>
            )}
            <input
              type="text"
              maxLength={90}
              required
              value={dmTitle}
              onChange={(e) => setDmTitle(e.target.value)}
              placeholder="message title"
              className="tc-input bg-[var(--bg)] text-xs py-2"
            />
            <textarea
              rows={3}
              maxLength={500}
              required
              value={dmMessage}
              onChange={(e) => setDmMessage(e.target.value)}
              placeholder="write your message..."
              className="tc-input bg-[var(--bg)] text-xs py-2 resize-y"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={40}
                value={dmLinkText}
                onChange={(e) => setDmLinkText(e.target.value)}
                placeholder="optional link text (e.g. view profile)"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="text"
                maxLength={300}
                value={dmLinkUrl}
                onChange={(e) => setDmLinkUrl(e.target.value)}
                placeholder="optional link url (/path or https://...)"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={dmSending || (dmTargetMode === "single" && !dmUserId)}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                {dmSending
                  ? "sending..."
                  : dmTargetMode === "single"
                  ? `send to ${dmCategory}`
                  : `broadcast to ${dmTargetMode.replace("_", " ")}`}
              </button>
            </div>
          </form>

          {/* Messages Manager */}
          <div className="rounded-xl bg-[var(--bg-alt)] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">sent messages &amp; inbox manager</h2>
                <p className="text-xs text-[var(--sub)] mt-0.5">
                  inspect and delete personal inbox messages or notifications across all users.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedMsgIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `delete ${selectedMsgIds.length} selected message(s)?`,
                        description: "Removes these items from each recipient's inbox permanently.",
                        confirmLabel: "delete selected",
                        danger: true,
                        onConfirm: handleBulkDeleteAdminMessages,
                      })
                    }
                    className="px-3 py-1.5 rounded-md bg-[var(--error)] text-white text-xs font-medium cursor-pointer"
                  >
                    delete selected ({selectedMsgIds.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadAdminMessages()}
                  className="tc-mt-btn bg-[var(--bg)] py-1.5 px-3 text-xs"
                >
                  <RefreshCw size={12} className={adminMessagesLoading ? "animate-spin" : ""} />
                  <span>refresh</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={msgSearch}
                onChange={(e) => setMsgSearch(e.target.value)}
                placeholder="search user, title, body, tag..."
                className="tc-input bg-[var(--bg)] text-xs py-1.5 px-3 flex-1 min-w-[180px]"
              />
              <CustomSelect
                ariaLabel="Filter messages by category"
                value={msgCategoryFilter}
                onChange={(v) => setMsgCategoryFilter(v as "all" | "inbox" | "notification")}
                className="min-w-[140px]"
                buttonClassName="py-1.5 text-xs"
                options={[
                  { value: "all", label: "all categories" },
                  { value: "inbox", label: "inbox" },
                  { value: "notification", label: "notifications" },
                ]}
              />
              <button
                type="button"
                onClick={() => void loadAdminMessages()}
                className="tc-mt-btn bg-[var(--bg)] py-1.5 px-3 text-xs"
              >
                apply
              </button>
            </div>

            {adminMessages.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--sub)] bg-[var(--bg)] rounded-lg">
                {adminMessagesLoading ? "loading messages..." : "no messages found."}
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                {adminMessages.map((m) => {
                  const checked = selectedMsgIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg bg-[var(--bg)] px-3.5 py-2.5 flex items-start gap-3 text-xs"
                    >
                      <div className="pt-0.5">
                        <CustomCheckbox
                          checked={checked}
                          onChange={(next) =>
                            setSelectedMsgIds((prev) =>
                              next ? [...prev, m.id] : prev.filter((id) => id !== m.id)
                            )
                          }
                          ariaLabel={`Select message ${m.title}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-[var(--text)]">{m.username}</span>
                          <span className="text-[0.68rem] text-[var(--sub)]">{m.category}</span>
                          {m.tag && (
                            <span className="text-[0.68rem] text-[var(--main)]">{m.tag}</span>
                          )}
                          <span className="text-[0.66rem] text-[var(--sub)]">
                            {m.isRead ? "read" : "unread"}
                          </span>
                          <span className="text-[0.65rem] text-[var(--sub)] ml-auto tabular-nums">
                            {new Date(m.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[var(--text)]/90 font-medium mt-0.5">{m.title}</div>
                        <p className="text-[0.72rem] text-[var(--sub)] leading-snug mt-0.5 break-words">
                          {m.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete message ${m.title}`}
                        onClick={() =>
                          askConfirm({
                            title: "delete message?",
                            description: `Remove "${m.title}" from ${m.username}'s ${m.category}.`,
                            confirmLabel: "delete",
                            danger: true,
                            onConfirm: () => handleDeleteAdminMessage(m.id),
                          })
                        }
                        className="p-1 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* GITHUB SOURCES TAB */}
      {tab === "sources" && (
        <div className="flex flex-col gap-6">
          <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-[var(--text)]">add open-source repo</h2>
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: "clear snippet cache?",
                    description: `Remove all ${cacheCount} cached GitHub snippets from D1. Fresh snippets will be fetched as needed.`,
                    confirmLabel: "clear cache",
                    danger: true,
                    onConfirm: handleClearCache,
                  })
                }
                className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
              >
                <RefreshCw size={13} />
                clear snippet cache ({cacheCount})
              </button>
            </div>
            <form onSubmit={handleAddSource} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[140px_1fr_110px_1fr_auto] gap-2.5">
              <CustomSelect
                ariaLabel="GitHub source language"
                value={srcLang}
                searchable
                searchPlaceholder="language..."
                onChange={(v) => setSrcLang(v as LanguageId)}
                options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
              />
              <input
                type="text"
                placeholder="owner/repo (e.g. sindresorhus/ky)"
                value={srcRepo}
                onChange={(e) => setSrcRepo(e.target.value)}
                required
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <input
                type="text"
                placeholder="branch"
                value={srcBranch}
                onChange={(e) => setSrcBranch(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <input
                type="text"
                placeholder="path prefix (optional)"
                value={srcPrefix}
                onChange={(e) => setSrcPrefix(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2">
                <Plus size={14} />
                add
              </button>
            </form>
          </div>

          {testPreview && (
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--main)]/40 p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--main)]">
                  preview: {testPreview.repo} / {testPreview.filePath}
                </span>
                <button
                  type="button"
                  onClick={() => setTestPreview(null)}
                  className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  close
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[var(--bg)] text-[0.75rem] text-[var(--text)] overflow-x-auto leading-relaxed">
                {testPreview.code}
              </pre>
            </div>
          )}

          <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                  <th className="py-3 px-4 font-normal">language</th>
                  <th className="py-3 px-4 font-normal">repository</th>
                  <th className="py-3 px-4 font-normal">branch</th>
                  <th className="py-3 px-4 font-normal">prefix</th>
                  <th className="py-3 px-4 font-normal">status</th>
                  <th className="py-3 px-4 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id} className="border-b border-[var(--bg)]/60 last:border-b-0">
                    <td className="py-2.5 px-4 text-[var(--main)]">{s.language}</td>
                    <td className="py-2.5 px-4 text-[var(--text)]">{s.repo}</td>
                    <td className="py-2.5 px-4 text-[var(--sub)]">{s.branch}</td>
                    <td className="py-2.5 px-4 text-[var(--sub)]">{s.pathPrefix || "/"}</td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await fetch("/api/admin/sources", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: s.id, isActive: !s.isActive }),
                          });
                          if (res.ok) await loadSources();
                        }}
                        className={`text-[0.68rem] px-2 py-0.5 rounded cursor-pointer ${
                          s.isActive
                            ? "bg-[var(--main)]/15 text-[var(--main)]"
                            : "bg-[var(--bg)] text-[var(--sub)]"
                        }`}
                      >
                        {s.isActive ? "active" : "disabled"}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTestSource(s)}
                          className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                        >
                          test
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `delete source ${s.repo}?`,
                              description: `Remove ${s.repo} (${s.language}) from the GitHub snippet pool.`,
                              confirmLabel: "delete source",
                              danger: true,
                              onConfirm: async () => {
                                const res = await fetch(
                                  `/api/admin/sources?id=${encodeURIComponent(s.id)}`,
                                  { method: "DELETE" }
                                );
                                if (res.ok) {
                                  notify("ok", "Source removed.");
                                  await loadSources();
                                }
                              },
                            })
                          }
                          className="text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                        >
                          delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SITE SETTINGS TAB */}
      {tab === "settings" && settings && (
        <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: "maintenanceMode" as const, label: "maintenance mode", desc: "lock the entire website for non-admin visitors (keeps /login open for admin sign-in)" },
              { key: "registrationOpen" as const, label: "allow registrations", desc: "let new developers create accounts" },
              { key: "bannerEnabled" as const, label: "top announcement banner", desc: "globally show or hide active banners" },
              { key: "githubFetcherEnabled" as const, label: "live github fetcher", desc: "allow fetching snippets from github repos" },
            ].map((item) => (
              <div key={item.key} className="rounded-lg bg-[var(--bg)] p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm text-[var(--text)]">{item.label}</div>
                  <div className="text-xs text-[var(--sub)]">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSettings({ [item.key]: !settings[item.key] })}
                  className={`px-3 py-1.5 rounded text-xs cursor-pointer shrink-0 ${
                    settings[item.key]
                      ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                      : "bg-[var(--bg-alt)] text-[var(--sub)]"
                  }`}
                >
                  {settings[item.key] ? "on" : "off"}
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">default language</label>
              <CustomSelect
                ariaLabel="Default site language"
                value={settings.defaultLanguage}
                searchable
                searchPlaceholder="search language..."
                onChange={(v) => handleSaveSettings({ defaultLanguage: v as LanguageId })}
                options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">default theme</label>
              <CustomSelect
                ariaLabel="Default site theme"
                value={settings.defaultTheme}
                searchable
                searchPlaceholder="search theme..."
                onChange={(v) => handleSaveSettings({ defaultTheme: v })}
                options={getVisibleThemes(settings.seasonal).map((t) => ({
                  value: t.id,
                  label: t.season ? `${t.name} (limited)` : t.name,
                  swatch: [t.bg, t.main, t.text] as [string, string, string],
                }))}
              />
            </div>
          </div>

          {/* Seasonal Events */}
          {(() => {
            const seasonal = settings.seasonal;
            const effectiveSeason = resolveEffectiveSeason(seasonal);
            const effectiveDef = effectiveSeason !== "none" ? SEASON_MAP[effectiveSeason] : null;
            const activeThemes = getSeasonalThemesFor(effectiveSeason);
            const scheduledOrder: Array<Exclude<SeasonId, "none">> = [
              "valentines",
              "spring",
              "summer",
              "halloween",
              "christmas",
              "new-year",
            ];
            const scheduledNow = getScheduledSeason(seasonal.schedule ?? DEFAULT_SEASONAL_SCHEDULE);

            const seasonIcon = (id: SeasonId) => {
              const p = { size: 15, strokeWidth: 2 };
              switch (id) {
                case "christmas":
                  return <Snowflake {...p} />;
                case "new-year":
                  return <Sparkles {...p} />;
                case "halloween":
                  return <Ghost {...p} />;
                case "summer":
                  return <Sun {...p} />;
                case "spring":
                  return <Flower2 {...p} />;
                case "valentines":
                  return <Heart {...p} />;
                case "none":
                default:
                  return <Ban {...p} />;
              }
            };

            const setSeasonField = (patch: Partial<SiteSettingsDTO["seasonal"]>) => {
              void handleSaveSettings({
                seasonal: {
                  ...seasonal,
                  ...patch,
                },
              });
            };

            const handleSaveSchedule = () => {
              for (const sId of scheduledOrder) {
                const win = scheduleDraft[sId];
                if (!win || !isValidMonthDay(win.start) || !isValidMonthDay(win.end)) {
                  notify("err", `Use MM-DD format (e.g. 12-15) for ${SEASON_MAP[sId].name}.`);
                  return;
                }
              }
              setSeasonField({ schedule: scheduleDraft });
            };

            const handleResetSchedule = () => {
              const fresh: SeasonalSchedule = {
                valentines: { ...DEFAULT_SEASONAL_SCHEDULE.valentines },
                spring: { ...DEFAULT_SEASONAL_SCHEDULE.spring },
                summer: { ...DEFAULT_SEASONAL_SCHEDULE.summer },
                halloween: { ...DEFAULT_SEASONAL_SCHEDULE.halloween },
                christmas: { ...DEFAULT_SEASONAL_SCHEDULE.christmas },
                "new-year": { ...DEFAULT_SEASONAL_SCHEDULE["new-year"] },
              };
              setScheduleDraft(fresh);
              setSeasonField({ schedule: fresh });
            };

            const featureToggles: Array<{
              key: keyof Pick<
                SiteSettingsDTO["seasonal"],
                | "limitedThemes"
                | "ambientEffects"
                | "festiveConfetti"
                | "headerBadge"
                | "seasonalSnippets"
              >;
              label: string;
              desc: string;
            }> = [
              {
                key: "limitedThemes",
                label: "limited seasonal themes",
                desc: "unlock exclusive themes for this season across settings & palette",
              },
              {
                key: "ambientEffects",
                label: "ambient background effects",
                desc: effectiveDef
                  ? `subtle ${effectiveDef.ambientLabel} (auto-pauses while typing)`
                  : "subtle seasonal artwork that pauses while typing",
              },
              {
                key: "festiveConfetti",
                label: "festive pb confetti",
                desc: "use seasonal colors when players hit a new personal best",
              },
              {
                key: "headerBadge",
                label: "seasonal logo topper",
                desc: "add a seasonal hat or emblem onto the typer.codes logo (santa hat, witch hat, etc.)",
              },
              {
                key: "seasonalSnippets",
                label: "seasonal code snippets",
                desc: "blend themed identifiers & comments into procedural snippets",
              },
            ];

            return (
              <div className="pt-5 border-t border-[var(--bg)] flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--text)]">seasonal events</span>
                      <span
                        className={`text-xs ${
                          effectiveDef ? "text-[var(--main)]" : "text-[var(--sub)]"
                        }`}
                      >
                        {seasonal.autoSchedule
                          ? effectiveDef
                            ? `auto (${effectiveDef.name})`
                            : "auto (none today)"
                          : effectiveDef
                          ? effectiveDef.name
                          : "off"}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--sub)] mt-0.5">
                      enable limited themes, ambient effects, festive confetti, and seasonal code snippets.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSeasonField({ autoSchedule: !seasonal.autoSchedule })}
                      className={`px-3 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                        seasonal.autoSchedule
                          ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                          : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      auto-schedule: {seasonal.autoSchedule ? "on" : "off"}
                    </button>
                    {!seasonal.autoSchedule && effectiveDef && (
                      <button
                        type="button"
                        onClick={() => setSeasonField({ activeSeason: "none", autoSchedule: false })}
                        className="tc-btn-subtle text-xs px-3 py-1.5"
                      >
                        turn off
                      </button>
                    )}
                  </div>
                </div>

                {/* Season selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  <button
                    type="button"
                    onClick={() => setSeasonField({ activeSeason: "none", autoSchedule: false })}
                    className={`rounded-lg p-3 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                      !seasonal.autoSchedule && effectiveSeason === "none"
                        ? "bg-[var(--bg)] ring-2 ring-[var(--main)] text-[var(--main)]"
                        : "bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      {seasonIcon("none")}
                    </div>
                    <div className="text-xs font-medium leading-tight">off</div>
                    <div className="text-[0.66rem] text-[var(--sub)] leading-tight">
                      standard site
                    </div>
                  </button>

                  {SEASONS.map((s) => {
                    const selected = effectiveSeason === s.id;
                    const sThemes = getSeasonalThemesFor(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSeasonField({ activeSeason: s.id, autoSchedule: false })}
                        className={`rounded-lg p-3 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? "bg-[var(--bg)] ring-2 ring-[var(--main)] text-[var(--main)]"
                            : "bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--text)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span style={{ color: selected ? "var(--main)" : s.accent }}>
                            {seasonIcon(s.id)}
                          </span>
                          <span className="flex items-center gap-0.5">
                            {sThemes.slice(0, 3).map((t) => (
                              <span
                                key={t.id}
                                style={{ backgroundColor: t.main }}
                                className="w-2 h-2 rounded-full"
                              />
                            ))}
                          </span>
                        </div>
                        <div className="text-xs font-medium leading-tight truncate flex items-center gap-1">
                          <span className="truncate">{s.name}</span>
                          {selected && seasonal.autoSchedule && (
                            <span className="text-[0.6rem] text-[var(--main)] shrink-0">auto</span>
                          )}
                        </div>
                        <div className="text-[0.66rem] text-[var(--sub)] leading-tight tabular-nums">
                          {sThemes.length} themes
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Recurring Auto-Schedule editor */}
                {seasonal.autoSchedule && (
                  <div className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-[var(--text)]">
                          automatic schedule (utc · today {formatMonthDay(getUtcMonthDay())})
                        </div>
                        <div className="text-[0.68rem] text-[var(--sub)] mt-0.5">
                          recurs every year using MM-DD dates. year-wrap windows like 12-30 to 01-04 are supported.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: "reset seasonal schedule?",
                            description:
                              "Replace all custom MM-DD seasonal windows with the recommended calendar.",
                            confirmLabel: "reset schedule",
                            danger: false,
                            onConfirm: handleResetSchedule,
                          })
                        }
                        className="tc-btn-subtle text-[0.7rem] px-2.5 py-1"
                      >
                        reset to recommended
                      </button>
                    </div>

                    <div className="flex flex-col gap-2">
                      {scheduledOrder.map((sId) => {
                        const def = SEASON_MAP[sId];
                        const draftWin = scheduleDraft[sId] ?? DEFAULT_SEASONAL_SCHEDULE[sId];
                        const savedWin = seasonal.schedule?.[sId] ?? DEFAULT_SEASONAL_SCHEDULE[sId];
                        const isToday = scheduledNow === sId;
                        const rangeLabel =
                          isValidMonthDay(draftWin.start) && isValidMonthDay(draftWin.end)
                            ? `${formatMonthDay(draftWin.start)} – ${formatMonthDay(draftWin.end)}`
                            : "invalid date";
                        return (
                          <div
                            key={sId}
                            className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[var(--bg-alt)] last:border-b-0"
                          >
                            <div className="flex items-center gap-2 min-w-[140px]">
                              <span style={{ color: def.accent }}>{seasonIcon(sId)}</span>
                              <span className="text-xs text-[var(--text)]">{def.name}</span>
                              {isToday && (
                                <span className="text-[0.68rem] text-[var(--main)] leading-none">
                                  active
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                maxLength={5}
                                aria-label={`${def.name} start MM-DD`}
                                value={draftWin.start}
                                onChange={(e) =>
                                  setScheduleDraft((prev) => ({
                                    ...prev,
                                    [sId]: { ...draftWin, start: e.target.value },
                                  }))
                                }
                                placeholder="MM-DD"
                                className="tc-input bg-[var(--bg-alt)] text-xs py-1 px-2 w-[74px] text-center tabular-nums"
                              />
                              <span className="text-xs text-[var(--sub)]">to</span>
                              <input
                                type="text"
                                maxLength={5}
                                aria-label={`${def.name} end MM-DD`}
                                value={draftWin.end}
                                onChange={(e) =>
                                  setScheduleDraft((prev) => ({
                                    ...prev,
                                    [sId]: { ...draftWin, end: e.target.value },
                                  }))
                                }
                                placeholder="MM-DD"
                                className="tc-input bg-[var(--bg-alt)] text-xs py-1 px-2 w-[74px] text-center tabular-nums"
                              />
                              <span className="text-[0.68rem] text-[var(--sub)] w-[108px] tabular-nums">
                                {rangeLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextEnabled = !savedWin.enabled;
                                  const nextSchedule: SeasonalSchedule = {
                                    ...scheduleDraft,
                                    [sId]: { ...draftWin, enabled: nextEnabled },
                                  };
                                  setScheduleDraft(nextSchedule);
                                  setSeasonField({ schedule: nextSchedule });
                                }}
                                className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer shrink-0 ${
                                  savedWin.enabled
                                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                                    : "bg-[var(--bg-alt)] text-[var(--sub)]"
                                }`}
                              >
                                {savedWin.enabled ? "on" : "off"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSaveSchedule}
                        className="tc-btn-primary text-xs py-1.5 px-4"
                      >
                        save schedule
                      </button>
                    </div>
                  </div>
                )}

                {/* Active season / auto-schedule feature toggles */}
                {(seasonal.autoSchedule || effectiveDef) && (
                  <div className="flex flex-col gap-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {featureToggles.map((item) => {
                        const enabled = seasonal[item.key];
                        return (
                          <div
                            key={item.key}
                            className="rounded-lg bg-[var(--bg)] p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[var(--text)]">
                                {item.label}
                              </div>
                              <div className="text-[0.68rem] text-[var(--sub)] leading-snug mt-0.5">
                                {item.desc}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSeasonField({ [item.key]: !enabled })}
                              className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer shrink-0 ${
                                enabled
                                  ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                                  : "bg-[var(--bg-alt)] text-[var(--sub)]"
                              }`}
                            >
                              {enabled ? "on" : "off"}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Limited themes preview + quick set default */}
                    {effectiveDef && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs text-[var(--sub)]">
                            limited themes for {effectiveDef.name}
                          </span>
                          <span className="text-[0.68rem] text-[var(--sub)]">
                            {seasonal.limitedThemes ? "visible to all players" : "hidden (toggle on above)"}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {activeThemes.map((t) => {
                            const isDefault = settings.defaultTheme === t.id;
                            return (
                              <div
                                key={t.id}
                                className={`rounded-lg p-3 flex items-center justify-between gap-2 ${
                                  isDefault ? "ring-2 ring-[var(--main)]" : "ring-1 ring-[var(--sub-alt)]/60"
                                }`}
                                style={{ backgroundColor: t.bgAlt, color: t.text }}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="flex items-center gap-1 shrink-0">
                                    <span
                                      style={{ backgroundColor: t.main }}
                                      className="w-2.5 h-2.5 rounded-full"
                                    />
                                    <span
                                      style={{ backgroundColor: t.sub }}
                                      className="w-2.5 h-2.5 rounded-full"
                                    />
                                    <span
                                      style={{ backgroundColor: t.text }}
                                      className="w-2.5 h-2.5 rounded-full"
                                    />
                                  </span>
                                  <span className="text-xs truncate">{t.name}</span>
                                </div>
                                <button
                                  type="button"
                                  disabled={!seasonal.limitedThemes || isDefault}
                                  onClick={() => void handleSaveSettings({ defaultTheme: t.id })}
                                  className={`px-2 py-1 rounded text-[0.66rem] shrink-0 transition-opacity ${
                                    isDefault
                                      ? "bg-black/25 font-medium cursor-default"
                                      : "bg-black/20 hover:bg-black/35 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  }`}
                                  style={{ color: t.main }}
                                >
                                  {isDefault ? "site default" : "set default"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="flex flex-col gap-2">
            <div className="text-xs text-[var(--sub)]">enabled languages</div>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((l) => {
                const enabled = settings.enabledLanguages.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      const next = enabled
                        ? settings.enabledLanguages.filter((x) => x !== l.id)
                        : [...settings.enabledLanguages, l.id];
                      if (next.length === 0) return;
                      void handleSaveSettings({ enabledLanguages: next });
                    }}
                    className={`px-3 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                      enabled
                        ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                        : "bg-[var(--bg)] text-[var(--sub)]"
                    }`}
                  >
                    {l.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Supporters management */}
          <div className="pt-5 border-t border-[var(--bg)] flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-sm text-[var(--text)]">supporters</div>
              <span className="text-xs text-[var(--sub)] tabular-nums">
                {(settings.supporters ?? []).length} listed on /about
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = supporterDraft.trim();
                if (!name) return;
                const current = settings.supporters ?? [];
                if (current.some((s) => s.toLowerCase() === name.toLowerCase())) {
                  notify("err", "Supporter is already listed.");
                  return;
                }
                setSupporterDraft("");
                void handleSaveSettings({ supporters: [...current, name] });
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                maxLength={60}
                value={supporterDraft}
                onChange={(e) => setSupporterDraft(e.target.value)}
                placeholder="add supporter name..."
                className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[200px]"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                <Plus size={13} />
                <span>add supporter</span>
              </button>
            </form>

            {(settings.supporters ?? []).length === 0 ? (
              <p className="text-xs text-[var(--sub)]">no supporters listed yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(settings.supporters ?? []).map((name, idx, list) => (
                  <div
                    key={`${name}-${idx}`}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/50 text-xs text-[var(--text)]"
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const next = [...list];
                        [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                        void handleSaveSettings({ supporters: next });
                      }}
                      title="Move earlier"
                      className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === list.length - 1}
                      onClick={() => {
                        const next = [...list];
                        [next[idx + 1], next[idx]] = [next[idx]!, next[idx + 1]!];
                        void handleSaveSettings({ supporters: next });
                      }}
                      title="Move later"
                      className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = list.filter((_, i) => i !== idx);
                        void handleSaveSettings({ supporters: next });
                      }}
                      title={`Remove ${name}`}
                      className="p-0.5 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Two-Factor Authentication (Admin TOTP) */}
          <AdminMfaCard />

          {/* Support / Donation URL */}
          <div className="pt-5 border-t border-[var(--bg)] flex flex-col gap-2.5">
            <div className="text-sm text-[var(--text)]">support / donation url</div>
            <p className="text-xs text-[var(--sub)]">
              used by the donate button in the support modal. leave blank to fall back to email (vojtechklep@gmail.com).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={300}
                value={donationUrlDraft}
                onChange={(e) => setDonationUrlDraft(e.target.value)}
                placeholder={settings.donationUrl || "https://hcb.hackclub.com/... or https://ko-fi.com/..."}
                className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[220px]"
              />
              <button
                type="button"
                onClick={() => void handleSaveSettings({ donationUrl: donationUrlDraft.trim() })}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                save url
              </button>
              {settings.donationUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setDonationUrlDraft("");
                    void handleSaveSettings({ donationUrl: "" });
                  }}
                  className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3.5"
                >
                  clear
                </button>
              )}
            </div>
            {settings.donationUrl && (
              <div className="text-[0.7rem] text-[var(--sub)]">
                active link: <span className="text-[var(--main)] break-all">{settings.donationUrl}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {tab === "users" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sub)]" />
                <input
                  type="text"
                  placeholder="search username or email..."
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    void loadUsers(e.target.value, userFilter);
                  }}
                  className="tc-input pl-9 text-xs py-2"
                />
              </div>
              <div className="flex items-center gap-1 bg-[var(--bg-alt)] p-1 rounded-lg text-[0.72rem]">
                {(["all", "active", "banned", "admins"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setUserFilter(f);
                      void loadUsers(userSearch, f);
                    }}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      userFilter === f
                        ? "bg-[var(--main)] text-[var(--bg)] font-semibold"
                        : "text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCreateUserOpen((v) => !v)}
                className="tc-btn-primary text-xs py-2 px-3"
              >
                <Plus size={13} />
                <span>{createUserOpen ? "close" : "create user"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const header = "username,email,role,banned,ban_reason,custom_tag,tests,best_wpm,created_at";
                  const rows = users.map((u) =>
                    [
                      u.username,
                      u.email,
                      u.role,
                      u.isBanned,
                      `"${(u.banReason ?? "").replace(/"/g, '""')}"`,
                      `"${(u.customTag ?? "").replace(/"/g, '""')}"`,
                      u.testCount,
                      Math.round(u.bestWpm),
                      u.createdAt,
                    ].join(",")
                  );
                  const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "typercodes-users.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="tc-btn-subtle text-xs py-2"
              >
                export csv
              </button>
            </div>
          </div>

          {createUserOpen && (
            <form
              onSubmit={handleCreateUser}
              className="rounded-xl bg-[var(--bg-alt)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end"
            >
              <input
                type="text"
                required
                placeholder="username"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="tc-input text-xs py-2"
              />
              <input
                type="email"
                required
                placeholder="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="tc-input text-xs py-2"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="password (8+)"
                value={newUserPw}
                onChange={(e) => setNewUserPw(e.target.value)}
                className="tc-input text-xs py-2"
              />
              <CustomSelect
                ariaLabel="New user role"
                value={newUserRole}
                onChange={(v) => setNewUserRole(v as "user" | "admin")}
                options={[
                  { value: "user", label: "user" },
                  { value: "admin", label: "admin" },
                ]}
              />
              <input
                type="text"
                placeholder="custom tag (opt)"
                value={newUserTag}
                onChange={(e) => setNewUserTag(e.target.value)}
                className="tc-input text-xs py-2"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2">
                create
              </button>
            </form>
          )}

          {selectedUserIds.length > 0 && (
            <div className="rounded-xl bg-[var(--bg-alt)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text)]">
                {selectedUserIds.length} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: `ban ${selectedUserIds.length} selected user(s)?`,
                      description:
                        "Selected non-admin users will be suspended and signed out immediately.",
                      confirmLabel: "ban selected",
                      danger: true,
                      onConfirm: () => handleBulkUserAction("ban"),
                    })
                  }
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--error)] cursor-pointer hover:opacity-85"
                >
                  ban
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulkUserAction("unban")}
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--main)] cursor-pointer hover:opacity-85"
                >
                  unban
                </button>
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: `kick sessions for ${selectedUserIds.length} user(s)?`,
                      description:
                        "All active sessions for the selected users will be revoked immediately.",
                      confirmLabel: "kick sessions",
                      danger: true,
                      onConfirm: () => handleBulkUserAction("kick_sessions"),
                    })
                  }
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--text)] cursor-pointer hover:opacity-85"
                >
                  kick sessions
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulkUserAction("clear_trolls")}
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  clear trolls
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                  <th className="py-3 pl-4 pr-1 font-normal w-8">
                    <CustomCheckbox
                      ariaLabel="Select all users"
                      checked={users.length > 0 && selectedUserIds.length === users.length}
                      onChange={(checked) =>
                        setSelectedUserIds(checked ? users.map((u) => u.id) : [])
                      }
                    />
                  </th>
                  <th className="py-3 px-3 font-normal">user</th>
                  <th className="py-3 px-4 font-normal">badges</th>
                  <th className="py-3 px-4 font-normal text-right">tests</th>
                  <th className="py-3 px-4 font-normal text-right">best wpm</th>
                  <th className="py-3 px-4 font-normal text-right">status</th>
                  <th className="py-3 px-4 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isCreator = isCreatorUsername(u.username);
                  const tier = resolveTypingTier(u.bestWpm, u.levelOverride);
                  const avatarSrc =
                    u.avatarUrl ||
                    (u.githubHandle
                      ? `https://github.com/${encodeURIComponent(u.githubHandle)}.png?size=48`
                      : "");
                  return (
                    <tr key={u.id} className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35">
                      <td className="py-2.5 pl-4 pr-1">
                        <CustomCheckbox
                          ariaLabel={`Select ${u.username}`}
                          checked={selectedUserIds.includes(u.id)}
                          onChange={(checked) =>
                            setSelectedUserIds((prev) =>
                              checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                            )
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-[var(--bg)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)]">
                            {avatarSrc ? (
                              <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <User size={13} strokeWidth={1.75} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <a
                              href={`/u/${encodeURIComponent(u.username)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--text)] hover:text-[var(--main)] transition-colors font-medium"
                            >
                              {u.username}
                            </a>
                            <div className="text-[0.68rem] text-[var(--sub)] truncate">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCreator ? (
                            <UserTag icon="crown" label="Creator" size="sm" />
                          ) : u.role === "admin" ? (
                            <UserTag icon="shield" label="Admin" size="sm" />
                          ) : null}
                          <UserTag icon={tier.icon} label={tier.label} size="sm" />
                          {u.customTag && (
                            <UserTag
                              icon={inferCustomTagIcon(u.customTag)}
                              label={u.customTag}
                              size="sm"
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right text-[var(--text)] tabular-nums">{u.testCount}</td>
                      <td className="py-2.5 px-4 text-right text-[var(--main)] tabular-nums">
                        {Math.round(u.bestWpm)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {u.isBanned ? (
                          <div className="flex flex-col items-end">
                            <span className="text-[var(--error)]">banned</span>
                            {u.banReason && (
                              <span className="text-[0.62rem] text-[var(--sub)] max-w-[140px] truncate" title={u.banReason}>
                                {u.banReason}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[var(--sub)]">active</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTrollTarget(u.id);
                              setTab("troll");
                            }}
                            className={`tc-mt-btn py-1 px-2.5 text-[0.7rem] bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] ${
                              u.hasTroll ? "text-[var(--main)]" : ""
                            }`}
                          >
                            {u.hasTroll ? "trolled" : "troll"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openManageUser(u)}
                            className="tc-mt-btn py-1 px-3 text-[0.72rem] bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)]"
                          >
                            manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tabbed User Management Modal */}
          {managedUser && (
            <div
              className="tc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/70"
              onMouseDown={() => setManagedUser(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Manage ${managedUser.username}`}
                className="tc-modal-panel w-full max-w-xl rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-4 sm:p-6 flex flex-col gap-5 max-h-[90dvh] overflow-y-auto"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[var(--bg-alt)] border border-[var(--sub-alt)] overflow-hidden flex items-center justify-center shrink-0 text-[var(--sub)]">
                      {managedUser.avatarUrl ? (
                        <img src={managedUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User size={16} strokeWidth={1.75} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-medium text-[var(--text)] flex items-center gap-2 truncate">
                        <span>{managedUser.username}</span>
                        {managedUser.isBanned && (
                          <span className="text-[0.68rem] px-2 py-0.5 rounded-md bg-[var(--bg-alt)] text-[var(--error)] border border-[var(--error)]/35">
                            banned
                          </span>
                        )}
                      </h3>
                      <p className="text-[0.72rem] text-[var(--sub)] truncate tabular-nums">
                        {managedUser.email} · {managedUser.activeSessions ?? 0} sessions · {managedUser.testCount} tests · {Math.round(managedUser.bestWpm)} wpm
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setManagedUser(null)}
                    aria-label="Close"
                    className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal section tabs */}
                <div className="flex items-center gap-1 overflow-x-auto tc-no-scrollbar bg-[var(--bg-alt)] p-1 rounded-lg text-xs">
                  {(
                    [
                      { id: "profile", label: "profile" },
                      { id: "appearance", label: "appearance" },
                      { id: "badges", label: "badges" },
                      { id: "scores", label: "scores" },
                      { id: "messages", label: "messages" },
                      { id: "moderation", label: "mod" },
                    ] as const
                  ).map((mt) => (
                    <button
                      key={mt.id}
                      type="button"
                      onClick={() => setManageTab(mt.id)}
                      className={`flex-1 shrink-0 whitespace-nowrap py-1.5 px-2.5 rounded-md cursor-pointer transition-colors ${
                        manageTab === mt.id
                          ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                          : "text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {mt.label}
                    </button>
                  ))}
                </div>

                {/* MODAL TAB: PROFILE */}
                {manageTab === "profile" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[var(--bg-alt)]">
                      <div className="text-xs text-[var(--sub)]">
                        Profile picture (upload, crop, zoom, or remove)
                      </div>
                      <button
                        type="button"
                        onClick={() => setAdminAvatarOpen(true)}
                        className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] py-1.5 px-3 text-xs shrink-0"
                      >
                        <Camera size={13} strokeWidth={1.75} />
                        <span>edit avatar</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs text-[var(--sub)]">username</label>
                        <input
                          type="text"
                          maxLength={20}
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="tc-input text-xs py-2"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs text-[var(--sub)]">email</label>
                        <input
                          type="email"
                          value={emailDraft}
                          onChange={(e) => setEmailDraft(e.target.value)}
                          className="tc-input text-xs py-2"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs text-[var(--sub)] flex items-center gap-1">
                          <Tag size={11} /> custom tag
                        </label>
                        <input
                          type="text"
                          maxLength={24}
                          placeholder="OG, Supporter, etc"
                          value={tagDraft}
                          onChange={(e) => setTagDraft(e.target.value)}
                          className="tc-input text-xs py-2"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs text-[var(--sub)]">github handle</label>
                        <input
                          type="text"
                          maxLength={39}
                          placeholder="username without @"
                          value={githubDraft}
                          onChange={(e) => setGithubDraft(e.target.value.replace(/^@/, ""))}
                          className="tc-input text-xs py-2"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--sub)]">bio</label>
                      <textarea
                        rows={2}
                        maxLength={220}
                        value={bioDraft}
                        onChange={(e) => setBioDraft(e.target.value)}
                        className="tc-input text-xs py-2 resize-y"
                      />
                    </div>

                    <div className="rounded-lg bg-[var(--bg-alt)] p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--sub)]">streak</span>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `reset streak for ${managedUser.username}?`,
                              description: "Sets current and longest streak to 0.",
                              confirmLabel: "reset streak",
                              danger: true,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "reset_streak",
                                });
                                if (r.ok) {
                                  setStreakCurDraft("0");
                                  setStreakLongDraft("0");
                                  setStreakLastDraft("");
                                  setManagedUser({
                                    ...managedUser,
                                    streakCurrent: 0,
                                    streakLongest: 0,
                                    streakLastDay: "",
                                  });
                                }
                              },
                            })
                          }
                          className="text-[0.68rem] text-[var(--error)] hover:underline cursor-pointer"
                        >
                          reset
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={0}
                          max={36500}
                          value={streakCurDraft}
                          onChange={(e) => setStreakCurDraft(e.target.value)}
                          placeholder="current"
                          className="tc-input bg-[var(--bg)] text-xs py-1.5 tabular-nums"
                        />
                        <input
                          type="number"
                          min={0}
                          max={36500}
                          value={streakLongDraft}
                          onChange={(e) => setStreakLongDraft(e.target.value)}
                          placeholder="longest"
                          className="tc-input bg-[var(--bg)] text-xs py-1.5 tabular-nums"
                        />
                        <input
                          type="text"
                          value={streakLastDraft}
                          onChange={(e) => setStreakLastDraft(e.target.value)}
                          placeholder="YYYY-MM-DD"
                          className="tc-input bg-[var(--bg)] text-xs py-1.5 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-[var(--bg-alt)] p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--sub)]">privacy</span>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `reset privacy for ${managedUser.username}?`,
                              description: "Resets all privacy toggles back to public defaults.",
                              confirmLabel: "reset",
                              danger: false,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "reset_privacy",
                                });
                                if (r.ok) setPrivDraft({ ...DEFAULT_PROFILE_PRIVACY });
                              },
                            })
                          }
                          className="text-[0.68rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                        >
                          reset defaults
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        <CustomCheckbox
                          checked={privDraft.isPrivate}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, isPrivate: v }))}
                          label="private"
                        />
                        <CustomCheckbox
                          checked={privDraft.showStats}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, showStats: v }))}
                          label="stats"
                        />
                        <CustomCheckbox
                          checked={privDraft.showActivity}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, showActivity: v }))}
                          label="activity"
                        />
                        <CustomCheckbox
                          checked={privDraft.showAchievements}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, showAchievements: v }))}
                          label="badges"
                        />
                        <CustomCheckbox
                          checked={privDraft.showGithub}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, showGithub: v }))}
                          label="links"
                        />
                        <CustomCheckbox
                          checked={privDraft.showOnLeaderboard}
                          onChange={(v) => setPrivDraft((p) => ({ ...p, showOnLeaderboard: v }))}
                          label="leaderboard"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-[var(--bg-alt)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--sub)]">
                        discord:{" "}
                        <span className="text-[var(--text)]">
                          {managedUser.discordId
                            ? `@${managedUser.discordUsername || managedUser.discordId}`
                            : "not linked"}
                        </span>
                      </span>
                      {managedUser.discordId && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateUser(managedUser.id, { action: "sync_discord" })
                            }
                            className="tc-mt-btn bg-[var(--bg)] py-1 px-2.5 text-[0.7rem]"
                          >
                            sync roles
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `unlink discord for ${managedUser.username}?`,
                                description: "Stops automatic Discord role sync until they reconnect.",
                                confirmLabel: "unlink",
                                danger: true,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    action: "unlink_discord",
                                  });
                                  if (r.ok) {
                                    setManagedUser({
                                      ...managedUser,
                                      discordId: "",
                                      discordUsername: "",
                                    });
                                  }
                                },
                              })
                            }
                            className="tc-mt-btn bg-[var(--bg)] py-1 px-2.5 text-[0.7rem] text-[var(--error)]"
                          >
                            unlink
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--sub)]">set temporary password (optional)</label>
                      <input
                        type="password"
                        minLength={8}
                        placeholder="leave blank to keep current password"
                        value={tempPwDraft}
                        onChange={(e) => setTempPwDraft(e.target.value)}
                        className="tc-input text-xs py-2"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await handleUpdateUser(managedUser.id, {
                              action: "generate_reset_link",
                            });
                            if (r.ok && typeof r.data?.resetPath === "string") {
                              const fullUrl = `${window.location.origin}${r.data.resetPath}`;
                              try {
                                await navigator.clipboard.writeText(fullUrl);
                                notify("ok", "One-time reset link copied to clipboard (30m expiry).");
                              } catch {
                                notify("ok", `Reset link: ${r.data.resetPath}`);
                              }
                            }
                          }}
                          className="tc-btn-subtle text-xs py-2 px-3"
                        >
                          copy reset link
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `reset preferences for ${managedUser.username}?`,
                              description: "Restores default theme, font, and typing preferences.",
                              confirmLabel: "reset prefs",
                              danger: true,
                              onConfirm: async () => {
                                await handleUpdateUser(managedUser.id, {
                                  action: "reset_preferences",
                                });
                              },
                            })
                          }
                          className="tc-btn-subtle text-xs py-2 px-3"
                        >
                          reset prefs
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          const r = await handleUpdateUser(managedUser.id, {
                            newUsername: renameDraft,
                            newEmail: emailDraft,
                            customTag: tagDraft,
                            bio: bioDraft,
                            githubHandle: githubDraft,
                            streakCurrent: Number(streakCurDraft) || 0,
                            streakLongest: Number(streakLongDraft) || 0,
                            streakLastDay: streakLastDraft,
                            privacy: privDraft,
                            newPassword: tempPwDraft || undefined,
                          });
                          if (r.ok) {
                            setManagedUser({
                              ...managedUser,
                              username: renameDraft.trim() || managedUser.username,
                              email: emailDraft.trim() || managedUser.email,
                              customTag: tagDraft.trim(),
                              bio: bioDraft.trim(),
                              githubHandle: githubDraft.trim(),
                              streakCurrent: Number(streakCurDraft) || 0,
                              streakLongest: Number(streakLongDraft) || 0,
                              streakLastDay: streakLastDraft.trim(),
                              privacy: privDraft,
                            });
                            setTempPwDraft("");
                          }
                        }}
                        className="tc-btn-primary text-xs py-2 px-4"
                      >
                        save profile changes
                      </button>
                    </div>
                  </div>
                )}

                {/* MODAL TAB: APPEARANCE */}
                {manageTab === "appearance" && (
                  <div className="flex flex-col gap-3.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">banner preset</label>
                        <CustomSelect
                          ariaLabel="Banner preset"
                          value={styleDraft.bannerPreset}
                          onChange={(v) =>
                            setStyleDraft((s) => ({ ...s, bannerPreset: v as ProfileBannerPreset }))
                          }
                          buttonClassName="py-2 text-xs"
                          options={["none", "accent", "dots", "grid", "horizon", "code"].map((p) => ({
                            value: p,
                            label: p,
                          }))}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">avatar ring</label>
                        <CustomSelect
                          ariaLabel="Avatar ring"
                          value={styleDraft.avatarRing}
                          onChange={(v) =>
                            setStyleDraft((s) => ({ ...s, avatarRing: v as ProfileAvatarRing }))
                          }
                          buttonClassName="py-2 text-xs"
                          options={["subtle", "accent", "double", "none"].map((p) => ({
                            value: p,
                            label: p,
                          }))}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">accent hex (optional)</label>
                        <input
                          type="text"
                          maxLength={7}
                          value={styleDraft.accentColor}
                          onChange={(e) => setStyleDraft((s) => ({ ...s, accentColor: e.target.value }))}
                          placeholder="#e2b714"
                          className="tc-input text-xs py-2 font-mono-code"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">favorite language</label>
                        <CustomSelect
                          ariaLabel="Favorite language"
                          value={styleDraft.favoriteLang}
                          searchable
                          searchPlaceholder="language..."
                          onChange={(v) =>
                            setStyleDraft((s) => ({ ...s, favoriteLang: v as LanguageId | "" }))
                          }
                          buttonClassName="py-2 text-xs"
                          options={[
                            { value: "", label: "none" },
                            ...LANGUAGES.map((l) => ({ value: l.id, label: l.name })),
                          ]}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">keyboard</label>
                        <input
                          type="text"
                          maxLength={60}
                          value={styleDraft.keyboard}
                          onChange={(e) => setStyleDraft((s) => ({ ...s, keyboard: e.target.value }))}
                          placeholder="HHKB Hybrid Type-S"
                          className="tc-input text-xs py-2"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">x / twitter handle</label>
                        <input
                          type="text"
                          maxLength={32}
                          value={styleDraft.twitterHandle}
                          onChange={(e) =>
                            setStyleDraft((s) => ({
                              ...s,
                              twitterHandle: e.target.value.replace(/^@/, ""),
                            }))
                          }
                          placeholder="handle"
                          className="tc-input text-xs py-2"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[var(--sub)]">website url</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={styleDraft.website}
                        onChange={(e) => setStyleDraft((s) => ({ ...s, website: e.target.value }))}
                        placeholder="https://..."
                        className="tc-input text-xs py-2"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[var(--sub)]">pinned quote</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={styleDraft.pinnedQuote}
                        onChange={(e) => setStyleDraft((s) => ({ ...s, pinnedQuote: e.target.value }))}
                        placeholder="short quote shown on profile"
                        className="tc-input text-xs py-2"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `clear banner for ${managedUser.username}?`,
                              description: "Removes the user's custom uploaded banner image.",
                              confirmLabel: "clear banner",
                              danger: true,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "clear_banner",
                                });
                                if (r.ok) setManagedUser({ ...managedUser, bannerUrl: "" });
                              },
                            })
                          }
                          className="tc-btn-subtle text-xs py-2 px-3"
                        >
                          clear banner
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `reset appearance for ${managedUser.username}?`,
                              description:
                                "Clears custom banner and resets banner preset, accent, links, and quote.",
                              confirmLabel: "reset appearance",
                              danger: true,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "reset_appearance",
                                });
                                if (r.ok) {
                                  setStyleDraft({ ...DEFAULT_PROFILE_CUSTOMIZATION });
                                  setManagedUser({
                                    ...managedUser,
                                    bannerUrl: "",
                                    customization: { ...DEFAULT_PROFILE_CUSTOMIZATION },
                                  });
                                }
                              },
                            })
                          }
                          className="tc-btn-subtle text-xs py-2 px-3 text-[var(--error)]"
                        >
                          reset all
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await handleUpdateUser(managedUser.id, {
                            customization: styleDraft,
                          });
                          if (r.ok) {
                            setManagedUser({ ...managedUser, customization: styleDraft });
                          }
                        }}
                        className="tc-btn-primary text-xs py-2 px-4"
                      >
                        save appearance
                      </button>
                    </div>
                  </div>
                )}

                {/* MODAL TAB: RANK & BADGES */}
                {manageTab === "badges" && (
                  <div className="flex flex-col gap-5">
                    {(() => {
                      const effectiveTier = resolveTypingTier(managedUser.bestWpm, managedUser.levelOverride);
                      return (
                        <div className="rounded-lg bg-[var(--bg-alt)] p-4 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-[var(--sub)]">current rank:</span>
                              <UserTag icon={effectiveTier.icon} label={effectiveTier.label} size="sm" />
                              {managedUser.levelOverride && (
                                <span className="text-[0.68rem] text-[var(--sub)]">override</span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={effectiveTier.id === "godlike"}
                              onClick={async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "level_up",
                                });
                                if (r.ok && typeof r.data?.levelOverride === "string") {
                                  setManagedUser({
                                    ...managedUser,
                                    levelOverride: r.data.levelOverride,
                                  });
                                }
                              }}
                              className="tc-btn-primary text-xs py-1.5 px-3"
                            >
                              <ArrowUp size={13} strokeWidth={2} />
                              <span>level up</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <CustomSelect
                              ariaLabel="Rank override"
                              value={managedUser.levelOverride ?? ""}
                              className="flex-1"
                              onChange={async (next) => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  levelOverride: next,
                                });
                                if (r.ok) {
                                  setManagedUser({ ...managedUser, levelOverride: next });
                                }
                              }}
                              options={[
                                { value: "", label: "auto (from best wpm)" },
                                ...TYPING_TIERS.map((t) => ({
                                  value: t.id,
                                  label: `${t.label} (${t.minWpm}+ wpm)`,
                                })),
                              ]}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs text-[var(--sub)] flex items-center gap-1.5">
                          <Award size={13} strokeWidth={1.75} />
                          <span>achievements</span>
                        </div>
                        <div className="flex items-center gap-2 text-[0.7rem]">
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `grant ALL achievements to ${managedUser.username}?`,
                                description: "Unlocks every badge override for this user.",
                                confirmLabel: "grant all",
                                danger: false,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    action: "grant_all_achievements",
                                  });
                                  if (r.ok) {
                                    setManagedUser({
                                      ...managedUser,
                                      grantedAchievements: r.data?.grantedAchievements as string[],
                                      revokedAchievements: [],
                                    });
                                  }
                                },
                              })
                            }
                            className="text-[var(--main)] hover:underline cursor-pointer"
                          >
                            grant all
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `clear achievement overrides for ${managedUser.username}?`,
                                description: "Resets all manual grants and revocations back to automatic.",
                                confirmLabel: "clear overrides",
                                danger: true,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    action: "clear_achievements",
                                  });
                                  if (r.ok) {
                                    setManagedUser({
                                      ...managedUser,
                                      grantedAchievements: [],
                                      revokedAchievements: [],
                                    });
                                  }
                                },
                              })
                            }
                            className="text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                          >
                            clear overrides
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                        {ALL_ACHIEVEMENT_DEFS.map((ach) => {
                          const isGranted = (managedUser.grantedAchievements ?? []).includes(ach.id);
                          const isRevoked = (managedUser.revokedAchievements ?? []).includes(ach.id);
                          return (
                            <div
                              key={ach.id}
                              className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[var(--bg-alt)] text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[var(--text)] font-medium truncate">
                                    {ach.title}
                                  </span>
                                  {isGranted && (
                                    <span className="text-[0.65rem] text-[var(--main)]">granted</span>
                                  )}
                                  {isRevoked && (
                                    <span className="text-[0.65rem] text-[var(--error)]">revoked</span>
                                  )}
                                </div>
                                <div className="text-[0.68rem] text-[var(--sub)] truncate">
                                  {ach.description}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={isGranted}
                                  onClick={async () => {
                                    const r = await handleUpdateUser(managedUser.id, {
                                      action: "grant_achievement",
                                      achievementId: ach.id,
                                    });
                                    if (r.ok) {
                                      setManagedUser({
                                        ...managedUser,
                                        grantedAchievements: r.data?.grantedAchievements as string[],
                                        revokedAchievements: r.data?.revokedAchievements as string[],
                                      });
                                    }
                                  }}
                                  className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] py-1 px-2.5 text-[0.7rem]"
                                >
                                  grant
                                </button>
                                <button
                                  type="button"
                                  disabled={isRevoked}
                                  onClick={async () => {
                                    const r = await handleUpdateUser(managedUser.id, {
                                      action: "revoke_achievement",
                                      achievementId: ach.id,
                                    });
                                    if (r.ok) {
                                      setManagedUser({
                                        ...managedUser,
                                        grantedAchievements: r.data?.grantedAchievements as string[],
                                        revokedAchievements: r.data?.revokedAchievements as string[],
                                      });
                                    }
                                  }}
                                  className="tc-mt-btn bg-[var(--bg)] py-1 px-2.5 text-[0.7rem] text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
                                >
                                  revoke
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* MODAL TAB: SCORES */}
                {manageTab === "scores" && (
                  <div className="flex flex-col gap-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setScoreModalState({
                            mode: "create",
                            initial: null,
                            lockedUser: { id: managedUser.id, username: managedUser.username },
                          })
                        }
                        className="tc-btn-primary text-xs py-1.5 px-3"
                      >
                        <Plus size={12} />
                        <span>add score</span>
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `wipe flagged scores for ${managedUser.username}?`,
                              description: "Permanently deletes all flagged runs for this user.",
                              confirmLabel: "wipe flagged",
                              danger: true,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "wipe_flagged_scores",
                                });
                                if (r.ok) void loadManagedUserScores(managedUser.id);
                              },
                            })
                          }
                          className="tc-mt-btn py-1.5 px-2.5 text-[0.7rem] text-[var(--error)]"
                        >
                          wipe flagged
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `wipe ALL scores for ${managedUser.username}?`,
                              description:
                                "Permanently deletes every saved result, leaderboard rank, and replay.",
                              confirmLabel: "wipe all",
                              danger: true,
                              onConfirm: async () => {
                                const r = await handleUpdateUser(managedUser.id, {
                                  action: "wipe_scores",
                                });
                                if (r.ok) void loadManagedUserScores(managedUser.id);
                              },
                            })
                          }
                          className="tc-mt-btn py-1.5 px-2.5 text-[0.7rem] text-[var(--error)]"
                        >
                          wipe all
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg bg-[var(--bg-alt)] p-2.5 flex flex-wrap items-center gap-2">
                      <span className="text-[0.68rem] text-[var(--sub)]">wipe language:</span>
                      <CustomSelect
                        ariaLabel="Language to wipe"
                        value={wipeLangDraft}
                        searchable
                        searchPlaceholder="language..."
                        onChange={setWipeLangDraft}
                        className="flex-1 min-w-[140px]"
                        buttonClassName="py-1 text-xs"
                        options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `wipe all ${wipeLangDraft} scores for ${managedUser.username}?`,
                            description: `Deletes every ${wipeLangDraft} run and replay for this user.`,
                            confirmLabel: "wipe language",
                            danger: true,
                            onConfirm: async () => {
                              const r = await handleUpdateUser(managedUser.id, {
                                action: "wipe_language_scores",
                                language: wipeLangDraft,
                              });
                              if (r.ok) void loadManagedUserScores(managedUser.id);
                            },
                          })
                        }
                        className="tc-mt-btn bg-[var(--bg)] py-1 px-2.5 text-[0.7rem] text-[var(--error)]"
                      >
                        wipe
                      </button>
                    </div>

                    {managedUserScoresLoading && managedUserScores.length === 0 ? (
                      <div className="py-6 text-center text-[var(--sub)]">loading scores...</div>
                    ) : managedUserScores.length === 0 ? (
                      <div className="py-6 text-center text-[var(--sub)] bg-[var(--bg-alt)] rounded-lg">
                        no saved runs for this user.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                        {managedUserScores.map((r) => (
                          <div
                            key={r.id}
                            className={`rounded-lg px-3 py-2 flex items-center justify-between gap-2 ${
                              r.isFlagged
                                ? "bg-[var(--error)]/14 text-[var(--error)]"
                                : "bg-[var(--bg-alt)]"
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2.5 tabular-nums">
                              <span className="font-medium w-12">{Math.round(r.wpm)} wpm</span>
                              <span className="text-[var(--sub)]">{Math.round(r.accuracy)}%</span>
                              <span className="truncate">{r.language}</span>
                              <span className="text-[0.68rem] text-[var(--sub)] hidden sm:inline">
                                {r.mode} {r.subMode !== r.mode ? r.subMode : ""}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setScoreModalState({
                                    mode: "edit",
                                    lockedUser: {
                                      id: managedUser.id,
                                      username: managedUser.username,
                                    },
                                    initial: {
                                      id: r.id,
                                      userId: managedUser.id,
                                      username: managedUser.username,
                                      language: r.language,
                                      mode: r.mode,
                                      subMode: r.subMode,
                                      wpm: r.wpm,
                                      rawWpm: r.rawWpm,
                                      accuracy: r.accuracy,
                                      consistency: r.consistency,
                                      durationSec: r.durationSec,
                                      isFlagged: r.isFlagged,
                                      flagReason: r.flagReason,
                                    },
                                  })
                                }
                                className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                              >
                                edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void openResultReview(
                                    r.id,
                                    managedUserScores.map((x) => x.id)
                                  )
                                }
                                className="text-[var(--main)] hover:underline cursor-pointer"
                              >
                                review
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  askConfirm({
                                    title: "delete this score?",
                                    description: `Delete ${Math.round(r.wpm)} wpm ${r.language} run permanently.`,
                                    confirmLabel: "delete",
                                    danger: true,
                                    onConfirm: async () => {
                                      await handleDeleteExplorerResult(r.id);
                                      void loadManagedUserScores(managedUser.id);
                                    },
                                  })
                                }
                                className="text-[var(--error)] hover:underline cursor-pointer"
                              >
                                del
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* MODAL TAB: MODERATION */}
                {manageTab === "moderation" && (
                  <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `kick all sessions for ${managedUser.username}?`,
                            description:
                              "This user will be logged out on every device immediately.",
                            confirmLabel: "kick sessions",
                            danger: true,
                            onConfirm: async () => {
                              await handleUpdateUser(managedUser.id, { action: "kick_sessions" });
                            },
                          })
                        }
                        className="tc-mt-btn py-2 text-xs"
                      >
                        <LogOut size={13} strokeWidth={1.75} />
                        <span>kick sessions</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `clear bio & avatar for ${managedUser.username}?`,
                            description:
                              "This removes the user's bio text and profile avatar immediately.",
                            confirmLabel: "clear profile",
                            danger: true,
                            onConfirm: async () => {
                              const r = await handleUpdateUser(managedUser.id, {
                                action: "clear_profile",
                              });
                              if (r.ok) {
                                setManagedUser({ ...managedUser, bio: "", avatarUrl: "" });
                                setBioDraft("");
                              }
                            },
                          })
                        }
                        className="tc-mt-btn py-2 text-xs"
                      >
                        <Eraser size={13} strokeWidth={1.75} />
                        <span>clear bio/avatar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `clear banner for ${managedUser.username}?`,
                            description: "Removes the user's custom uploaded banner image.",
                            confirmLabel: "clear banner",
                            danger: true,
                            onConfirm: async () => {
                              const r = await handleUpdateUser(managedUser.id, {
                                action: "clear_banner",
                              });
                              if (r.ok) setManagedUser({ ...managedUser, bannerUrl: "" });
                            },
                          })
                        }
                        className="tc-mt-btn py-2 text-xs"
                      >
                        <Eraser size={13} strokeWidth={1.75} />
                        <span>clear banner</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `wipe flagged scores for ${managedUser.username}?`,
                            description: "Permanently removes flagged runs and their replays.",
                            confirmLabel: "wipe flagged",
                            danger: true,
                            onConfirm: async () => {
                              await handleUpdateUser(managedUser.id, {
                                action: "wipe_flagged_scores",
                              });
                            },
                          })
                        }
                        className="tc-mt-btn py-2 text-xs text-[var(--error)]"
                      >
                        <Trash2 size={13} strokeWidth={1.75} />
                        <span>wipe flagged</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `wipe all scores for ${managedUser.username}?`,
                            description:
                              "Permanently delete every saved typing result, leaderboard rank, and replay belonging to this user. This cannot be undone.",
                            confirmLabel: "wipe scores",
                            danger: true,
                            onConfirm: async () => {
                              await handleUpdateUser(managedUser.id, { action: "wipe_scores" });
                            },
                          })
                        }
                        className="tc-mt-btn py-2 text-xs text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
                      >
                        <Trash2 size={13} strokeWidth={1.75} />
                        <span>wipe scores</span>
                      </button>
                      {managedUser.totpEnabled &&
                        (!isCreatorUsername(managedUser.username) ||
                          managedUser.id === currentAdminId) && (
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `disable 2FA for ${managedUser.username}?`,
                                description:
                                  "Clears TOTP secret and recovery codes immediately.",
                                confirmLabel: "disable 2FA",
                                danger: true,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    action: "disable_mfa",
                                  });
                                  if (r.ok) {
                                    setManagedUser({ ...managedUser, totpEnabled: false });
                                  }
                                },
                              })
                            }
                            className="tc-mt-btn py-2 text-xs text-[var(--error)]"
                          >
                            <Shield size={13} strokeWidth={1.75} />
                            <span>disable 2FA</span>
                          </button>
                        )}
                    </div>

                    {managedUser.id !== currentAdminId && !isCreatorUsername(managedUser.username) ? (
                      <div className="flex flex-col gap-3 pt-3 border-t border-[var(--bg-alt)]">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs text-[var(--sub)]">
                            ban reason (shown when user tries to log in)
                          </label>
                          <input
                            type="text"
                            maxLength={180}
                            placeholder="Reason for suspension"
                            value={banReasonDraft}
                            onChange={(e) => setBanReasonDraft(e.target.value)}
                            className="tc-input text-xs py-2"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextBan = !managedUser.isBanned;
                              askConfirm({
                                title: nextBan
                                  ? `ban ${managedUser.username}?`
                                  : `unban ${managedUser.username}?`,
                                description: nextBan
                                  ? "The user will be signed out immediately and blocked from logging in."
                                  : "The user will be allowed to sign in again.",
                                confirmLabel: nextBan ? "ban user" : "unban user",
                                danger: nextBan,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    isBanned: nextBan,
                                    banReason: nextBan ? banReasonDraft : "",
                                  });
                                  if (r.ok) {
                                    setManagedUser({
                                      ...managedUser,
                                      isBanned: nextBan,
                                      banReason: nextBan ? banReasonDraft : "",
                                    });
                                  }
                                },
                              });
                            }}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 ${
                              managedUser.isBanned
                                ? "bg-[var(--main)] text-[var(--bg)]"
                                : "bg-[var(--error)] text-white"
                            }`}
                          >
                            <Ban size={13} strokeWidth={1.75} />
                            <span>{managedUser.isBanned ? "unban user" : "ban user"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const nextRole = managedUser.role === "admin" ? "user" : "admin";
                              askConfirm({
                                title:
                                  nextRole === "admin"
                                    ? `promote ${managedUser.username} to admin?`
                                    : `demote ${managedUser.username} to user?`,
                                description:
                                  nextRole === "admin"
                                    ? "Admins have full access to moderation, settings, users, and D1 maintenance tools."
                                    : "This removes admin dashboard access for this user.",
                                confirmLabel: nextRole === "admin" ? "make admin" : "demote",
                                danger: nextRole !== "admin",
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, { role: nextRole });
                                  if (r.ok) setManagedUser({ ...managedUser, role: nextRole });
                                },
                              });
                            }}
                            className="tc-mt-btn py-2 px-3 text-xs"
                          >
                            <Shield size={13} strokeWidth={1.75} />
                            <span>{managedUser.role === "admin" ? "demote" : "make admin"}</span>
                          </button>

                          {managedUser.role !== "admin" && (
                            <button
                              type="button"
                              onClick={() =>
                                askConfirm({
                                  title: `delete ${managedUser.username} permanently?`,
                                  description:
                                    "This permanently deletes the account, all saved results, replays, and sessions. This cannot be undone.",
                                  confirmLabel: "delete user",
                                  danger: true,
                                  onConfirm: () => handleDeleteUser(managedUser.id),
                                })
                              }
                              className="tc-mt-btn py-2 px-3 text-xs text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
                            >
                              <Trash2 size={13} strokeWidth={1.75} />
                              <span>delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--sub)]">
                        Ban, demote, and delete are disabled for your own account and the creator.
                      </p>
                    )}
                  </div>
                )}

                {/* MODAL TAB: DIRECT MESSAGE & USER MESSAGES */}
                {manageTab === "messages" && (
                  <div className="flex flex-col gap-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSendDirectMessage(managedUser.id, { category: dmCategory });
                      }}
                      className="flex flex-col gap-3"
                    >
                      <p className="text-xs text-[var(--sub)]">
                        Send a direct message to <span className="text-[var(--text)]">{managedUser.username}</span>.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_130px] gap-2.5">
                        <input
                          type="text"
                          maxLength={90}
                          required
                          value={dmTitle}
                          onChange={(e) => setDmTitle(e.target.value)}
                          placeholder="title"
                          className="tc-input text-xs py-2"
                        />
                        <input
                          type="text"
                          maxLength={24}
                          value={dmTag}
                          onChange={(e) => setDmTag(e.target.value)}
                          placeholder="tag"
                          className="tc-input text-xs py-2"
                        />
                        <CustomSelect
                          ariaLabel="Message category"
                          value={dmCategory}
                          onChange={(v) => setDmCategory(v as "inbox" | "notification")}
                          buttonClassName="py-2 text-xs"
                          options={[
                            { value: "inbox", label: "inbox" },
                            { value: "notification", label: "notification" },
                          ]}
                        />
                      </div>
                      <textarea
                        rows={3}
                        maxLength={500}
                        required
                        value={dmMessage}
                        onChange={(e) => setDmMessage(e.target.value)}
                        placeholder="write your message..."
                        className="tc-input text-xs py-2 resize-y"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          maxLength={40}
                          value={dmLinkText}
                          onChange={(e) => setDmLinkText(e.target.value)}
                          placeholder="optional link text"
                          className="tc-input text-xs py-2"
                        />
                        <input
                          type="text"
                          maxLength={300}
                          value={dmLinkUrl}
                          onChange={(e) => setDmLinkUrl(e.target.value)}
                          placeholder="optional link url (/ or https://)"
                          className="tc-input text-xs py-2"
                        />
                      </div>
                      <div className="flex justify-end pt-1">
                        <button
                          type="submit"
                          disabled={dmSending}
                          className="tc-btn-primary text-xs py-2 px-4"
                        >
                          {dmSending ? "sending..." : `send to ${dmCategory}`}
                        </button>
                      </div>
                    </form>

                    <div className="pt-3 border-t border-[var(--bg-alt)] flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--sub)] tabular-nums">
                          user messages ({managedUserMsgs.length})
                        </span>
                        {managedUserMsgs.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `clear all messages for ${managedUser.username}?`,
                                description: `Deletes all ${managedUserMsgs.length} message(s) for this user.`,
                                confirmLabel: "clear all",
                                danger: true,
                                onConfirm: () => handleClearUserMessages(managedUser.id),
                              })
                            }
                            className="text-[var(--error)] hover:underline cursor-pointer text-[0.7rem]"
                          >
                            clear all
                          </button>
                        )}
                      </div>
                      {managedUserMsgsLoading && managedUserMsgs.length === 0 ? (
                        <div className="py-5 text-center text-xs text-[var(--sub)]">loading...</div>
                      ) : managedUserMsgs.length === 0 ? (
                        <div className="py-5 text-center text-xs text-[var(--sub)] bg-[var(--bg-alt)] rounded-lg">
                          no messages.
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-1">
                          {managedUserMsgs.map((m) => (
                            <div
                              key={m.id}
                              className="rounded-lg bg-[var(--bg-alt)] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-medium text-[var(--text)] truncate">
                                    {m.title}
                                  </span>
                                  <span className="text-[0.65rem] text-[var(--sub)]">{m.category}</span>
                                  {m.tag && (
                                    <span className="text-[0.65rem] text-[var(--main)]">{m.tag}</span>
                                  )}
                                  <span className="text-[0.64rem] text-[var(--sub)]">
                                    {m.isRead ? "read" : "unread"}
                                  </span>
                                </div>
                                <p className="text-[0.7rem] text-[var(--sub)] mt-0.5 break-words">
                                  {m.message}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Delete message ${m.title}`}
                                onClick={() =>
                                  askConfirm({
                                    title: "delete message?",
                                    description: `Remove "${m.title}" from ${managedUser.username}'s ${m.category}.`,
                                    confirmLabel: "delete",
                                    danger: true,
                                    onConfirm: () => handleDeleteAdminMessage(m.id, managedUser.id),
                                  })
                                }
                                className="p-1 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer shrink-0"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {managedUser && (
            <AvatarCropperModal
              open={adminAvatarOpen}
              title={`avatar for ${managedUser.username}`}
              currentAvatarUrl={managedUser.avatarUrl ?? ""}
              onClose={() => setAdminAvatarOpen(false)}
              onPersist={async (dataUrl) => {
                const r = await handleUpdateUser(managedUser.id, { avatarUrl: dataUrl });
                return { ok: r.ok, error: r.error };
              }}
              onSaved={(nextUrl) => {
                setManagedUser((prev) => (prev ? { ...prev, avatarUrl: nextUrl } : prev));
              }}
            />
          )}
        </div>
      )}

      {/* MODERATION & AUDIT TAB */}
      {tab === "moderation" && overview && (() => {
        const parsedFlagged = overview.flaggedResults.map((r) => ({
          ...r,
          parsed: parseFlagReason(r.flagReason),
        }));
        const highCount = parsedFlagged.filter((r) => r.parsed.severity === "high").length;
        const medCount = parsedFlagged.filter((r) => r.parsed.severity === "medium").length;
        const guestFlaggedIds = parsedFlagged.filter((r) => !r.userId).map((r) => r.id);
        const userFlaggedCount = parsedFlagged.length - guestFlaggedIds.length;

        const q = modSearch.trim().toLowerCase();
        const filteredFlagged = parsedFlagged.filter((r) => {
          if (modSeverity !== "all" && r.parsed.severity !== modSeverity) return false;
          if (modPlayerType === "users" && !r.userId) return false;
          if (modPlayerType === "guests" && r.userId) return false;
          if (q) {
            const hay = `${r.username} ${r.language} ${r.flagReason}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const severityTextClass = (sev: FlagSeverity) => {
          switch (sev) {
            case "high":
              return "text-[var(--error)]";
            case "medium":
              return "text-[var(--main)]";
            case "manual":
              return "text-[var(--text)]";
            case "low":
            default:
              return "text-[var(--sub)]";
          }
        };

        const formatAuditDetails = (raw: string) => {
          try {
            const obj = JSON.parse(raw) as Record<string, unknown>;
            const parts: string[] = [];
            for (const [k, v] of Object.entries(obj)) {
              if (v === null || v === undefined || v === "") continue;
              parts.push(`${k}: ${String(v).slice(0, 60)}`);
            }
            return parts.length > 0 ? parts.join(" · ") : "—";
          } catch {
            return "—";
          }
        };

        return (
          <div className="flex flex-col gap-6">
            {/* Queue summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">flagged queue</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {parsedFlagged.length}
                </span>
              </div>
              <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">high risk</span>
                <span className="text-2xl font-medium text-[var(--error)] tabular-nums leading-none">
                  {highCount}
                </span>
              </div>
              <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">medium risk</span>
                <span className="text-2xl font-medium text-[var(--main)] tabular-nums leading-none">
                  {medCount}
                </span>
              </div>
              <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-1">
                <span className="text-xs text-[var(--sub)]">users / guests</span>
                <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                  {userFlaggedCount} / {guestFlaggedIds.length}
                </span>
              </div>
            </div>

            {/* Filter bar */}
            <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={modSearch}
                  onChange={(e) => setModSearch(e.target.value)}
                  placeholder="search player or signal"
                  className="tc-input bg-[var(--bg)] text-xs py-1.5 px-3 w-48"
                />
                <div className="flex items-center gap-1 bg-[var(--bg)] p-0.5 rounded-md">
                  {(["all", "high", "medium", "low", "manual"] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setModSeverity(sev)}
                      className={`px-2 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                        modSeverity === sev
                          ? "bg-[var(--bg-alt)] text-[var(--main)]"
                          : "text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 bg-[var(--bg)] p-0.5 rounded-md">
                  {(["all", "users", "guests"] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setModPlayerType(pt)}
                      className={`px-2 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                        modPlayerType === pt
                          ? "bg-[var(--bg-alt)] text-[var(--main)]"
                          : "text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>
              {guestFlaggedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: `delete ${guestFlaggedIds.length} guest flagged result(s)?`,
                      description:
                        "All anonymous flagged runs in the queue will be permanently deleted.",
                      confirmLabel: "delete guest flagged",
                      danger: true,
                      onConfirm: () => handleBulkModerate("delete", guestFlaggedIds),
                    })
                  }
                  className="px-2.5 py-1.5 rounded-md bg-[var(--bg)] text-[var(--error)] hover:bg-[var(--error)]/15 transition-colors cursor-pointer text-[0.7rem]"
                >
                  delete guest flagged ({guestFlaggedIds.length})
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
              <div className="px-4 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--sub)] tabular-nums">
                  flagged test results ({filteredFlagged.length})
                </span>
                {selectedFlagged.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleBulkModerate("approve")}
                      className="tc-btn-subtle bg-[var(--bg)] text-xs py-1 px-2.5 text-[var(--main)]"
                    >
                      approve ({selectedFlagged.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm({
                          title: `delete ${selectedFlagged.length} flagged result(s)?`,
                          description:
                            "Selected flagged runs and their replay blobs will be deleted permanently.",
                          confirmLabel: "delete selected",
                          danger: true,
                          onConfirm: () => handleBulkModerate("delete"),
                        })
                      }
                      className="tc-btn-subtle bg-[var(--bg)] text-xs py-1 px-2.5 text-[var(--error)]"
                    >
                      delete ({selectedFlagged.length})
                    </button>
                  </div>
                )}
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                    <th className="py-2.5 px-4 font-normal w-8">
                      <CustomCheckbox
                        ariaLabel="Select all visible flagged results"
                        checked={
                          filteredFlagged.length > 0 &&
                          filteredFlagged.every((r) => selectedFlagged.includes(r.id))
                        }
                        onChange={(checked) =>
                          setSelectedFlagged(checked ? filteredFlagged.map((r) => r.id) : [])
                        }
                      />
                    </th>
                    <th className="py-2.5 px-3 font-normal">player</th>
                    <th className="py-2.5 px-3 font-normal">lang / mode</th>
                    <th className="py-2.5 px-3 font-normal text-right">wpm / raw</th>
                    <th className="hidden md:table-cell py-2.5 px-3 font-normal text-right">acc / cons</th>
                    <th className="py-2.5 px-3 font-normal">risk &amp; signals</th>
                    <th className="hidden lg:table-cell py-2.5 px-3 font-normal text-right">when</th>
                    <th className="py-2.5 px-4 font-normal text-right">actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFlagged.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-[var(--sub)]">
                        {parsedFlagged.length === 0
                          ? "no flagged results right now"
                          : "no flagged results match these filters"}
                      </td>
                    </tr>
                  ) : (
                    filteredFlagged.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <CustomCheckbox
                            ariaLabel={`Select flagged result by ${r.username}`}
                            checked={selectedFlagged.includes(r.id)}
                            onChange={(checked) =>
                              setSelectedFlagged((prev) =>
                                checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)
                              )
                            }
                          />
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className={r.userId ? "text-[var(--text)]" : "text-[var(--sub)]"}>
                              {r.username}
                            </span>
                            {r.userId && r.flaggedCount >= 2 && (
                              <span className="text-[0.68rem] text-[var(--error)] tabular-nums">
                                ({r.flaggedCount} flags)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="text-[var(--text)]">{r.language}</div>
                          <div className="text-[0.66rem] text-[var(--sub)]">
                            {r.mode} {r.subMode !== r.mode ? r.subMode : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                          <div className="text-[var(--error)]">
                            {Math.round(r.wpm)}{" "}
                            <span className="text-[var(--sub)]">/ {Math.round(r.rawWpm)}</span>
                          </div>
                          {r.cleanAvgWpm !== null && r.cleanAvgWpm > 0 && (
                            <div className="text-[0.66rem] text-[var(--sub)]">
                              avg {Math.round(r.cleanAvgWpm)}
                            </div>
                          )}
                        </td>
                        <td className="hidden md:table-cell py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                          <div className="text-[var(--text)]">{Math.round(r.accuracy)}%</div>
                          <div className="text-[0.66rem] text-[var(--sub)]">
                            {Math.round(r.consistency)}%
                          </div>
                        </td>
                        <td className="py-2.5 px-3 max-w-[260px]">
                          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                            <span
                              className={`text-[0.68rem] leading-none tabular-nums ${severityTextClass(
                                r.parsed.severity
                              )}`}
                            >
                              {r.parsed.severity}
                              {r.parsed.score !== null ? ` (${r.parsed.score})` : ""}
                            </span>
                          </div>
                          <div className="text-[0.68rem] text-[var(--sub)] truncate">
                            {r.parsed.summary}
                          </div>
                        </td>
                        <td className="hidden lg:table-cell py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] whitespace-nowrap tabular-nums">
                          {new Date(r.createdAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                void openResultReview(
                                  r.id,
                                  filteredFlagged.map((x) => x.id)
                                )
                              }
                              className="inline-flex items-center gap-1 text-[var(--text)] hover:text-[var(--main)] cursor-pointer"
                            >
                              <Eye size={12} />
                              <span>review</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleModerateResult(r.id, "approve")}
                              className="inline-flex items-center gap-1 text-[var(--main)] hover:underline cursor-pointer"
                            >
                              <CheckCircle2 size={12} />
                              <span>approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                askConfirm({
                                  title: `delete flagged result by ${r.username}?`,
                                  description:
                                    "This run and its replay data will be permanently deleted.",
                                  confirmLabel: "delete result",
                                  danger: true,
                                  onConfirm: () => handleModerateResult(r.id, "delete"),
                                })
                              }
                              className="text-[var(--error)] hover:underline cursor-pointer"
                            >
                              delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
              <div className="px-4 pt-4 pb-2 flex items-center justify-between text-xs">
                <span className="text-[var(--sub)]">admin audit log</span>
                <button
                  type="button"
                  onClick={exportAuditJson}
                  className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                >
                  export json
                </button>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                    <th className="py-2.5 px-4 font-normal">action</th>
                    <th className="py-2.5 px-3 font-normal">admin</th>
                    <th className="py-2.5 px-3 font-normal">target</th>
                    <th className="hidden md:table-cell py-2.5 px-3 font-normal">details</th>
                    <th className="py-2.5 px-4 font-normal text-right">time</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[var(--sub)]">
                        audit log is empty
                      </td>
                    </tr>
                  ) : (
                    overview.auditLogs.map((l) => (
                      <tr key={l.id} className="border-b border-[var(--bg)]/60 last:border-b-0">
                        <td className="py-2.5 px-4 text-[var(--main)] whitespace-nowrap">{l.action}</td>
                        <td className="py-2.5 px-3 text-[var(--text)] whitespace-nowrap">{l.adminUsername}</td>
                        <td className="py-2.5 px-3 text-[var(--sub)] whitespace-nowrap">
                          {l.targetType}
                        </td>
                        <td className="hidden md:table-cell py-2.5 px-3 text-[0.68rem] text-[var(--sub)] max-w-[320px] truncate">
                          {formatAuditDetails(l.details)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-[var(--sub)] whitespace-nowrap tabular-nums">
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* RESULT REVIEW MODAL */}
      {reviewResultId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 bg-black/65 tc-modal-backdrop overflow-y-auto"
          onMouseDown={() => setReviewResultId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Review test result"
            className="w-full max-w-[740px] max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70 shadow-lg p-4 sm:p-6 flex flex-col gap-5 tc-modal-panel my-auto"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={16} className="text-[var(--main)]" />
                <span className="text-sm font-medium text-[var(--text)]">review result</span>
                {reviewQueueIds.length > 1 && (
                  <span className="text-xs text-[var(--sub)] tabular-nums">
                    {reviewQueueIds.indexOf(reviewResultId) + 1} / {reviewQueueIds.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {reviewData?.result && (
                  <button
                    type="button"
                    onClick={() =>
                      setScoreModalState({
                        mode: "edit",
                        initial: {
                          id: reviewData.result.id,
                          userId: reviewData.result.userId,
                          username: reviewData.result.username,
                          language: reviewData.result.language,
                          mode: reviewData.result.mode,
                          subMode: reviewData.result.subMode,
                          wpm: reviewData.result.wpm,
                          rawWpm: reviewData.result.rawWpm,
                          accuracy: reviewData.result.accuracy,
                          consistency: reviewData.result.consistency,
                          durationSec: reviewData.result.durationSec,
                          isFlagged: reviewData.result.isFlagged,
                          flagReason: reviewData.result.flagReason,
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-[var(--bg-alt)] text-[0.7rem] text-[var(--sub)] hover:text-[var(--main)] cursor-pointer"
                  >
                    <Pencil size={12} />
                    <span>edit</span>
                  </button>
                )}
                {reviewQueueIds.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateReviewQueue(-1)}
                      aria-label="Previous result"
                      className="p-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateReviewQueue(1)}
                      aria-label="Next result"
                      className="p-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setReviewResultId(null)}
                  aria-label="Close review modal"
                  className="p-1.5 rounded-md bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {reviewLoading || !reviewData ? (
              <div className="py-12 text-center text-xs text-[var(--sub)]">
                loading result details...
              </div>
            ) : (() => {
              const res = reviewData.result;
              const player = reviewData.player;
              const parsed = parseFlagReason(res.flagReason);
              const expectedWpm =
                res.durationSec > 0 ? Math.round((res.charsCorrect / 5) / (res.durationSec / 60)) : 0;
              const deltaAvg =
                player && player.cleanAvgWpm > 0
                  ? Math.round(res.wpm - player.cleanAvgWpm)
                  : null;
              const presets = [
                "suspected macro / bot",
                "paste / script injection",
                "impossible speed burst",
                "shared / boosted account",
              ];

              return (
                <>
                  {/* Signals & Risk summary */}
                  {res.isFlagged && (
                    <div className="rounded-lg bg-[var(--bg-alt)] border-l-2 border-[var(--error)] p-4 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--error)] font-medium">
                          {parsed.severity === "manual" ? "manual flag" : `${parsed.severity} risk`}
                          {parsed.score !== null ? ` (${parsed.score})` : ""}
                        </span>
                        <span className="text-[var(--sub)] tabular-nums">
                          expected wpm from chars: {expectedWpm}
                          {deltaAvg !== null
                            ? ` · ${deltaAvg >= 0 ? "+" : ""}${deltaAvg} vs avg`
                            : ""}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {parsed.reasons.map((sig, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded bg-[var(--bg)] text-[0.7rem] text-[var(--text)]"
                          >
                            {sig}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Full run metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      { label: "wpm / raw", val: `${Math.round(res.wpm)} / ${Math.round(res.rawWpm)}`, accent: true },
                      { label: "accuracy", val: `${res.accuracy.toFixed(1)}%` },
                      { label: "consistency", val: `${res.consistency.toFixed(1)}%` },
                      { label: "duration", val: `${res.durationSec.toFixed(1)}s` },
                      { label: "cpm", val: String(Math.round(res.cpm)) },
                      { label: "chars (c/i/e/m)", val: `${res.charsCorrect}/${res.charsIncorrect}/${res.charsExtra}/${res.charsMissed}` },
                      { label: "language", val: res.language },
                      { label: "mode / source", val: `${res.mode} ${res.subMode} · ${res.source}` },
                    ].map((m) => (
                      <div key={m.label} className="rounded-lg bg-[var(--bg-alt)] p-3 flex flex-col gap-0.5">
                        <span className="text-[0.66rem] text-[var(--sub)]">{m.label}</span>
                        <span
                          className={`text-xs font-medium tabular-nums truncate ${
                            m.accent ? "text-[var(--main)]" : "text-[var(--text)]"
                          }`}
                        >
                          {m.val}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Keystroke playback (if captured) */}
                  {reviewData.replay && (
                    <div className="rounded-lg bg-[var(--bg-alt)] p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text)] font-medium">keystroke playback</span>
                        <span className="text-[0.68rem] text-[var(--sub)] tabular-nums">
                          {reviewData.replay.frames.length} events
                          {res.isFlagged ? " (auto-cleared after approval unless pb)" : ""}
                        </span>
                      </div>
                      <ReplayPlayer
                        targetCode={reviewData.replay.targetCode}
                        language={res.language as LanguageId}
                        frames={reviewData.replay.frames}
                        finalWpm={res.wpm}
                        finalAccuracy={res.accuracy}
                        compact
                      />
                    </div>
                  )}

                  {/* Player baseline */}
                  <div className="rounded-lg bg-[var(--bg-alt)] p-4 flex flex-col gap-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[var(--text)] font-medium">
                        player: {res.username}
                        {player?.isBanned ? " (banned)" : ""}
                      </span>
                      <span className="text-[0.68rem] text-[var(--sub)]">
                        {player
                          ? `${player.cleanTests} clean · ${player.flaggedCount} flagged`
                          : "guest run — no account history"}
                      </span>
                    </div>

                    {player && (
                      <>
                        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                          <div className="rounded bg-[var(--bg)] px-3 py-2">
                            <div className="text-[0.66rem] text-[var(--sub)]">clean avg</div>
                            <div className="text-[var(--text)] font-medium">
                              {Math.round(player.cleanAvgWpm)} wpm
                            </div>
                          </div>
                          <div className="rounded bg-[var(--bg)] px-3 py-2">
                            <div className="text-[0.66rem] text-[var(--sub)]">clean best</div>
                            <div className="text-[var(--main)] font-medium">
                              {Math.round(player.cleanBestWpm)} wpm
                            </div>
                          </div>
                          <div className="rounded bg-[var(--bg)] px-3 py-2">
                            <div className="text-[0.66rem] text-[var(--sub)]">avg acc</div>
                            <div className="text-[var(--text)] font-medium">
                              {player.cleanAvgAcc.toFixed(1)}%
                            </div>
                          </div>
                        </div>

                        {player.recentClean.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {player.recentClean.map((rc) => (
                              <span
                                key={rc.id}
                                className="px-2 py-1 rounded bg-[var(--bg)] text-[0.68rem] text-[var(--sub)] tabular-nums"
                              >
                                <span className="text-[var(--text)]">{Math.round(rc.wpm)}</span> wpm ·{" "}
                                {Math.round(rc.accuracy)}% · {rc.language}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Flag reason editor */}
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {presets.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setReviewReasonDraft(p)}
                          className="px-2 py-1 rounded bg-[var(--bg-alt)] text-[0.66rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={180}
                        value={reviewReasonDraft}
                        onChange={(e) => setReviewReasonDraft(e.target.value)}
                        placeholder="flag reason"
                        className="tc-input bg-[var(--bg-alt)] text-xs py-2 flex-1"
                      />
                      {res.isFlagged && (
                        <button
                          type="button"
                          onClick={() => void handleReviewAction("update_reason")}
                          className="tc-btn-subtle text-xs py-2 px-3 shrink-0"
                        >
                          update reason
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Action bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--bg-alt)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReviewAction("approve")}
                        className="tc-btn-primary text-xs py-2 px-4"
                      >
                        {res.isFlagged ? "approve & notify" : "keep approved"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `delete result by ${res.username}?`,
                            description:
                              "This test result and any stored replay blob will be permanently deleted.",
                            confirmLabel: "delete result",
                            danger: true,
                            onConfirm: () => handleReviewAction("delete"),
                          })
                        }
                        className="tc-btn-subtle text-xs py-2 px-3.5 text-[var(--error)]"
                      >
                        delete result
                      </button>
                    </div>
                    {player && player.role !== "admin" && !player.isBanned && (
                      confirmBanInReview ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleReviewAction("delete_and_ban")}
                            className="px-3 py-2 rounded-lg bg-[var(--error)] text-white text-xs font-medium cursor-pointer"
                          >
                            confirm ban
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBanInReview(false)}
                            className="tc-btn-subtle text-xs py-2 px-2.5"
                          >
                            cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmBanInReview(true)}
                          className="tc-btn-subtle text-xs py-2 px-3 text-[var(--error)]"
                        >
                          delete &amp; ban user
                        </button>
                      )
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* MANUAL FLAG REASON MODAL */}
      {flagModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 tc-modal-backdrop"
          onMouseDown={() => setFlagModalTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Flag test result"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70 shadow-lg p-4 sm:p-6 flex flex-col gap-4 tc-modal-panel"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flag size={15} className="text-[var(--error)]" />
                <span className="text-sm font-medium text-[var(--text)]">flag result</span>
              </div>
              <button
                type="button"
                onClick={() => setFlagModalTarget(null)}
                aria-label="Close flag dialog"
                className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <p className="text-xs text-[var(--sub)]">
              {flagModalTarget.username} · {Math.round(flagModalTarget.wpm)} wpm ·{" "}
              {flagModalTarget.language}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                "suspected macro / bot",
                "paste / script injection",
                "impossible speed burst",
                "shared / boosted account",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFlagReasonDraft(preset)}
                  className={`px-2 py-1 rounded text-[0.68rem] cursor-pointer transition-colors ${
                    flagReasonDraft === preset
                      ? "bg-[var(--error)]/18 text-[var(--error)]"
                      : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={180}
              value={flagReasonDraft}
              onChange={(e) => setFlagReasonDraft(e.target.value)}
              placeholder="reason for flagging"
              className="tc-input bg-[var(--bg-alt)] text-xs py-2"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagModalTarget(null)}
                className="tc-btn-subtle text-xs py-2 px-3"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = flagModalTarget;
                  setFlagModalTarget(null);
                  await handleToggleFlagResult(target.id, true, flagReasonDraft);
                }}
                className="px-4 py-2 rounded-lg bg-[var(--error)] text-white text-xs font-medium cursor-pointer"
              >
                flag result
              </button>
            </div>
          </div>
        </div>
      )}
      <AdminScoreModal
        open={Boolean(scoreModalState)}
        mode={scoreModalState?.mode ?? "create"}
        initial={scoreModalState?.initial ?? null}
        lockedUser={scoreModalState?.lockedUser}
        users={users}
        onClose={() => setScoreModalState(null)}
        onSaved={async (msg) => {
          notify("ok", msg);
          await Promise.all([
            loadOverview(),
            ...(tab === "results" ? [loadExplorerResults()] : []),
            ...(managedUser && manageTab === "scores"
              ? [loadManagedUserScores(managedUser.id)]
              : []),
            ...(reviewResultId ? [openResultReview(reviewResultId)] : []),
          ]);
        }}
      />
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
      </div>
    </div>
  );
}
