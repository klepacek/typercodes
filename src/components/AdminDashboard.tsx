"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUp,
  Award,
  Ban,
  BarChart3,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Eraser,
  Eye,
  Flag,
  GitBranch,
  LogOut,
  Megaphone,
  Monitor,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Smartphone,
  Smile,
  Tablet,
  Tag,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { AvatarCropperModal } from "./AvatarCropperModal";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { FloatingToast } from "./ui/FloatingToast";
import { AdminScoreModal, type AdminScoreInitial } from "./ui/AdminScoreModal";
import { AdminSystemTab, type SystemInfoData } from "./admin/AdminSystemTab";
import { AdminSessionsTab, type AdminSessionRow } from "./admin/AdminSessionsTab";
import { type AdminMessageRow } from "./admin/AdminMessagesSection";
import { AdminSidebar, type AdminNavGroup, type AdminTabId } from "./admin/AdminSidebar";
import { AdminBackupsPanel } from "./admin/AdminBackupsPanel";
import { AdminSourcesTab } from "./admin/AdminSourcesTab";
import { AdminModerationTab } from "./admin/AdminModerationTab";
import { AdminCommsTab } from "./admin/AdminCommsTab";
import { AdminPartnerThemesTab } from "./admin/AdminPartnerThemesTab";
import { AdminSettingsTab } from "./admin/AdminSettingsTab";
import { formatLocalTimezoneLabel, getBrowserTzOffsetMinutes } from "@/lib/timezone";
import { ReplayPlayer } from "./ReplayPlayer";
import type { ReplayFrame } from "@/lib/replay";
import { safeJson } from "@/lib/http";
import { APP_VERSION } from "@/lib/changelog";
import { LANGUAGES } from "@/lib/languages";
import { THEMES } from "@/lib/themes";
import {
  ALL_ACHIEVEMENT_DEFS,
  TYPING_TIERS,
  getNextTierId,
  inferCustomTagIcon,
  isCreatorUsername,
  resolveTypingTier,
} from "@/lib/gamification";
import { parseFlagReason, type FlagSeverity } from "@/lib/scoring";
import { UserTag } from "./UserTag";
import { UserAvatar } from "./UserAvatar";
import type { AdminInsightsData } from "./admin/AdminInsightsTab";

const AdminInsightsTab = dynamic(
  () => import("./admin/AdminInsightsTab").then((m) => m.AdminInsightsTab),
  { ssr: false }
);
const AdminReportsTab = dynamic(
  () => import("./admin/AdminReportsTab").then((m) => m.AdminReportsTab),
  { ssr: false }
);
import { CustomSelect } from "./ui/CustomSelect";
import { CustomCheckbox } from "./ui/CustomCheckbox";
import { CustomNumberInput } from "./ui/CustomNumberInput";
import { CustomTooltip } from "./ui/CustomTooltip";
import { formatLastActive, isUserRecentlyActive } from "@/lib/activity";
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
  type ProfileCustomization,
  type ProfilePrivacy,
  type SeasonalSchedule,
  type SeasonId,
  type SiteSettingsDTO,
  type TrollConfig,
} from "@/lib/types";

type TabId = AdminTabId;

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
    openReportsCount?: number;
    cachedSnippets: number;
  };
  insights?: AdminInsightsData;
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

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  isOg?: boolean;
  isPartner?: boolean;
  isBanned: boolean;
  isShadowbanned?: boolean;
  leaderboardOverride?: "auto" | "include" | "exclude";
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
  lastActiveAt?: string | null;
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
  const [systemSubTab, setSystemSubTab] = useState<"health" | "backups">("health");
  const [tzLabel, setTzLabel] = useState<string>("");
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
  const [userFilter, setUserFilter] = useState<"all" | "online" | "active" | "banned" | "shadowbanned" | "lb_included" | "lb_excluded" | "admins" | "og" | "partners">("all");
  const [partnerPendingCount, setPartnerPendingCount] = useState<number>(0);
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
  const [ogDraft, setOgDraft] = useState(false);
  const [partnerDraft, setPartnerDraft] = useState(false);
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

  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((kind: "ok" | "err", msg: string) => {
    setToast({ kind, msg });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, kind === "ok" ? 3000 : 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadOverview = useCallback(async (fresh = false) => {
    setOverviewLoading(true);
    try {
      const qs = new URLSearchParams({
        range,
        device: deviceFilter,
        country: countryFilter,
        language: langFilter,
        playerType: playerFilter,
        excludeAdmin: excludeAdmin ? "1" : "0",
        tzOffset: String(getBrowserTzOffsetMinutes()),
      });
      if (fresh) qs.set("fresh", "1");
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

  const loadUsers = useCallback(async (q = "", filter: "all" | "online" | "active" | "banned" | "shadowbanned" | "lb_included" | "lb_excluded" | "admins" | "og" | "partners" = "all") => {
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
    bulkAction:
      | "ban"
      | "unban"
      | "kick_sessions"
      | "clear_trolls"
      | "lb_include"
      | "lb_exclude"
      | "lb_auto"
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

  const handleSendTestStreakEmail = async () => {
    const res = await fetch("/api/cron/streak-reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ test: true }),
    });
    const data = await safeJson<{
      ok?: boolean;
      to?: string;
      provider?: string;
      delivered?: boolean;
      error?: string;
    }>(res, {});
    if (!res.ok || !data.ok) {
      notify("err", data.error || "Could not send test streak email.");
      return;
    }
    if (data.provider === "console") {
      notify("ok", `Preview logged to server console for ${data.to || "your account"}.`);
      return;
    }
    notify("ok", `Sent test streak email to ${data.to || "your account"}.`);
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
      const delData = await safeJson<{ newBest?: { wpm: number; hasReplay: boolean } | null }>(delRes, {});
      const pbSuffix = delData.newBest
        ? ` (new PB: ${Math.round(delData.newBest.wpm)} wpm${delData.newBest.hasReplay ? ", replay kept" : ""})`
        : "";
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
        notify("ok", `Deleted result and banned ${reviewData.player.username}${pbSuffix}`);
      } else {
        notify("ok", `Result deleted${pbSuffix}`);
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
    setTzLabel(formatLocalTimezoneLabel());
    // Seed pending partner-theme count for the sidebar badge before the tab is opened
    void fetch("/api/admin/partner-themes?status=submitted", { cache: "no-store" })
      .then((res) => (res.ok ? safeJson<{ counts?: { submitted?: number } } | null>(res, null) : null))
      .then((data) => {
        if (data?.counts && typeof data.counts.submitted === "number") {
          setPartnerPendingCount(data.counts.submitted);
        }
      })
      .catch(() => undefined);
    const sp = new URLSearchParams(window.location.search);
    const rawTab = sp.get("tab");
    if (rawTab === "backups") {
      setTab("system");
      setSystemSubTab("backups");
    } else {
      const validTabs: TabId[] = [
        "overview",
        "insights",
        "results",
        "users",
        "sessions",
        "announcements",
        "moderation",
        "reports",
        "troll",
        "partner-themes",
        "settings",
        "sources",
        "system",
      ];
      if (rawTab && validTabs.includes(rawTab as TabId)) {
        setTab(rawTab as TabId);
      }
    }
    const sub = sp.get("sub");
    if (rawTab === "system" && sub === "backups") {
      setSystemSubTab("backups");
    }
    const targetUser = sp.get("user");
    if (targetUser) {
      setUserSearch(targetUser);
      setPendingDeepLinkUser(targetUser.toLowerCase());
    }
  }, []);

  const selectTab = useCallback((next: TabId) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "overview") {
      url.searchParams.delete("tab");
      url.searchParams.delete("sub");
    } else {
      url.searchParams.set("tab", next);
      if (next !== "system") url.searchParams.delete("sub");
    }
    if (next !== "users") {
      url.searchParams.delete("user");
    }
    window.history.replaceState(null, "", url.pathname + url.search);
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
    setOgDraft(Boolean(u.isOg));
    setPartnerDraft(Boolean(u.isPartner));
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
      isOg?: boolean;
      isPartner?: boolean;
      isBanned?: boolean;
      isShadowbanned?: boolean;
      leaderboardOverride?: "auto" | "include" | "exclude";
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
      if (action === "delete") {
        const delData = await safeJson<{ newBest?: { wpm: number; hasReplay: boolean } | null }>(res, {});
        const pbSuffix = delData.newBest
          ? ` (new PB: ${Math.round(delData.newBest.wpm)} wpm${delData.newBest.hasReplay ? ", replay kept" : ""})`
          : "";
        notify("ok", `Result deleted${pbSuffix}`);
      } else {
        notify("ok", "Result approved.");
      }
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

  const navGroups: AdminNavGroup[] = [
    {
      title: "Monitor",
      items: [
        { id: "overview", label: "Overview", icon: <Activity size={14} strokeWidth={1.75} /> },
        { id: "insights", label: "Insights", icon: <BarChart3 size={14} strokeWidth={1.75} /> },
        { id: "results", label: "Results", icon: <Search size={14} strokeWidth={1.75} /> },
      ],
    },
    {
      title: "People",
      items: [
        { id: "users", label: "Users", icon: <Users size={14} strokeWidth={1.75} /> },
        { id: "sessions", label: "Sessions", icon: <LogOut size={14} strokeWidth={1.75} /> },
        {
          id: "announcements",
          label: "Comms",
          icon: <Megaphone size={14} strokeWidth={1.75} />,
        },
      ],
    },
    {
      title: "Safety",
      items: [
        {
          id: "moderation",
          label: "Flagged",
          icon: <Shield size={14} strokeWidth={1.75} />,
          badge: overview?.metrics.flaggedCount || undefined,
          warn: true,
        },
        {
          id: "reports",
          label: "Reports",
          icon: <Flag size={14} strokeWidth={1.75} />,
          badge: overview?.metrics.openReportsCount || undefined,
          warn: true,
        },
        {
          id: "troll",
          label: "Pranks",
          icon: <Smile size={14} strokeWidth={1.75} />,
          badge: activeTrollCount || undefined,
        },
      ],
    },
    {
      title: "Platform",
      items: [
        {
          id: "partner-themes",
          label: "Themes",
          icon: <Palette size={14} strokeWidth={1.75} />,
          badge: partnerPendingCount,
        },
        { id: "settings", label: "Settings", icon: <Settings size={14} strokeWidth={1.75} /> },
        { id: "sources", label: "Sources", icon: <GitBranch size={14} strokeWidth={1.75} /> },
        { id: "system", label: "System", icon: <Wrench size={14} strokeWidth={1.75} /> },
      ],
    },
  ];

  const tabMeta: Record<TabId, { title: string; subtitle: string }> = {
    overview: {
      title: "Overview",
      subtitle: "Traffic, conversion funnel, typing activity, and recent runs",
    },
    insights: {
      title: "Analytics insights",
      subtitle: "DAU/WAU/MAU trends, retention cohorts, speed distributions, and peak hours",
    },
    results: {
      title: "Results explorer",
      subtitle: "Search, inspect, edit, replay, or delete individual test runs",
    },
    users: {
      title: "Users",
      subtitle: "Accounts, activity status, roles, scores, and bulk actions",
    },
    sessions: {
      title: "Sessions",
      subtitle: "Active logins across devices with instant revocation",
    },
    announcements: {
      title: "Messages & banners",
      subtitle: "Top site banners, direct messages, and group broadcasts",
    },
    moderation: {
      title: "Flagged & audit",
      subtitle: "Anti-cheat review queue and administrator audit logs",
    },
    reports: {
      title: "User & snippet reports",
      subtitle: "Player reports submitted on profiles, runs, leaderboard entries, and code snippets",
    },
    troll: {
      title: "Pranks & effects",
      subtitle: "Temporary visual effects for individual users or the whole site",
    },
    "partner-themes": {
      title: "Partner themes",
      subtitle: "Review creator-submitted themes, flag color tokens, and manage partner access",
    },
    settings: {
      title: "Site settings",
      subtitle: "Core toggles, seasonal events, languages, supporters, and 2FA",
    },
    sources: {
      title: "GitHub sources",
      subtitle: "Curated open-source repositories and snippet cache",
    },
    system: {
      title: "System & backups",
      subtitle: "Database health, cleanup tasks, and JSON exports",
    },
  };

  const previewColors = previewBannerColors(annVariant);

  return (
    <div className="w-full max-w-[1440px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shield size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">admin panel</h1>
          <span className="text-xs text-[var(--main)] tabular-nums">
            {APP_VERSION}
          </span>
          {overview?.driver && (
            <span className="text-xs text-[var(--sub)]">
              {overview.driver === "d1" ? "Cloudflare D1" : "Local SQLite"}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {tab === "overview" && tzLabel && (
            <span suppressHydrationWarning className="text-[var(--sub)] tabular-nums mr-1">
              {tzLabel}
            </span>
          )}
          {settings && (
            <>
              <button
                type="button"
                onClick={() => void handleSaveSettings({ maintenanceMode: !settings.maintenanceMode })}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  settings.maintenanceMode
                    ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                maintenance: {settings.maintenanceMode ? "on" : "off"}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveSettings({ registrationOpen: !settings.registrationOpen })}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)] cursor-pointer transition-colors"
              >
                signups:{" "}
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
              className="px-3 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] hover:opacity-85 cursor-pointer transition-opacity tabular-nums"
            >
              clear trolls ({activeTrollCount})
            </button>
          )}
        </div>
      </div>

      {/* 2-tier workspace navigation */}
      <AdminSidebar
        groups={navGroups}
        activeTab={tab}
        subtitle={tabMeta[tab].subtitle}
        onSelectTab={selectTab}
      />

      <div className="min-w-0 flex flex-col gap-6">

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
          <div className="flex flex-col gap-7">
            {/* Filter toolbar */}
            <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-3">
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
                    onClick={() => void loadOverview(true)}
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

            {/* Cohesive flat KPI cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: "Unique visitors",
                  value: m.uniqueVisitors.toLocaleString(),
                  sub: `${m.returningVisitors} returning (${returningPct}%)`,
                },
                {
                  label: "Tests completed",
                  value: m.testsCompleted.toLocaleString(),
                  sub: `${m.signedInTests} signed-in, ${m.guestTests} guest`,
                },
                {
                  label: "Completion rate",
                  value: `${m.completionRate}%`,
                  sub: `${m.totalUsers} users (+${m.newUsersInRange})`,
                },
                {
                  label: "Avg WPM",
                  value: m.avgWpm,
                  sub: `${m.avgAccuracy}% avg accuracy`,
                },
              ].map((card) => (
                <div key={card.label} className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-1">
                  <div className="text-xs text-[var(--sub)]">{card.label}</div>
                  <div className="text-3xl font-medium text-[var(--main)] tabular-nums leading-tight">
                    {card.value}
                  </div>
                  <div className="text-[0.7rem] text-[var(--sub)] truncate">{card.sub}</div>
                </div>
              ))}
            </div>

            {/* Compact secondary metrics */}
            <div className="rounded-xl bg-[var(--bg-alt)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-xs">
              {[
                { label: "Sessions", value: m.sessions },
                { label: "Page views", value: m.pageViews },
                { label: "Bounce rate", value: `${m.bounceRate}%` },
                { label: "Tests started", value: m.testsStarted },
                { label: "Typing time", value: fmtTime(m.totalTypingSec) },
                { label: "Flagged", value: m.flaggedCount, err: m.flaggedCount > 0 },
              ].map((card) => (
                <div key={card.label} className="flex items-baseline gap-2">
                  <span className="text-[var(--sub)]">{card.label}</span>
                  <span
                    className={`font-medium tabular-nums ${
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
                      {overview.trendGranularity === "hour" ? "24h hourly trend (local)" : `${trend.length}-day trend (local)`}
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
                    {trendTotal} {trendMetric === "pageViews" ? "views" : trendMetric}, {totalSignupsTrend} signups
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
        <div className="flex flex-col gap-6">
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
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-[var(--text)] hover:text-[var(--main)] cursor-pointer transition-colors"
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
          <div className="flex flex-col gap-3">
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

      {/* SYSTEM, RESULTS & SESSIONS */}
      {(tab === "system" || tab === "results" || tab === "sessions") && (
        <div className="flex flex-col gap-4">
          {/* SYSTEM & BACKUPS */}
          {tab === "system" && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-1 w-fit text-xs">
                <button
                  type="button"
                  onClick={() => setSystemSubTab("health")}
                  className={`px-3 h-8 rounded-lg cursor-pointer transition-colors ${
                    systemSubTab === "health"
                      ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                      : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  Health &amp; cleanup
                </button>
                <button
                  type="button"
                  onClick={() => setSystemSubTab("backups")}
                  className={`px-3 h-8 rounded-lg cursor-pointer transition-colors ${
                    systemSubTab === "backups"
                      ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                      : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  Backups &amp; export
                </button>
              </div>
              {systemSubTab === "health" ? (
                <AdminSystemTab
                  systemInfo={systemInfo}
                  systemLoading={systemLoading}
                  appVersion={APP_VERSION}
                  pruneDays={pruneDays}
                  onPruneDaysChange={setPruneDays}
                  onRefresh={() => void loadSystemInfo()}
                  onRunAction={runSystemAction}
                  onSendStreakReminders={handleSendStreakReminders}
                  onSendTestStreakEmail={handleSendTestStreakEmail}
                  askConfirm={askConfirm}
                />
              ) : (
                <AdminBackupsPanel />
              )}
            </div>
          )}

          {/* SUB-TAB 2: RESULTS EXPLORER */}
          {tab === "results" && (
            <div className="flex flex-col gap-5">
              <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={expSearch}
                  onChange={(e) => setExpSearch(e.target.value)}
                  placeholder="search player..."
                  className="tc-input bg-[var(--bg)] text-xs py-1.5 px-3 w-40"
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
                  className="tc-input bg-[var(--bg)] text-xs py-1.5 px-2.5 w-24 tabular-nums"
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
          {tab === "sessions" && (
            <AdminSessionsTab
              sessionsList={sessionsList}
              sessionsLoading={sessionsLoading}
              sessionSearch={sessionSearch}
              onSessionSearchChange={setSessionSearch}
              sessionRoleFilter={sessionRoleFilter}
              onSessionRoleFilterChange={setSessionRoleFilter}
              sessionDeviceFilter={sessionDeviceFilter}
              onSessionDeviceFilterChange={setSessionDeviceFilter}
              sessionViewMode={sessionViewMode}
              onSessionViewModeChange={setSessionViewMode}
              collapsedSessionUsers={collapsedSessionUsers}
              onToggleCollapseUser={(userId, nextCollapsed) =>
                setCollapsedSessionUsers((prev) => ({
                  ...prev,
                  [userId]: nextCollapsed,
                }))
              }
              onRefresh={() => void loadSessions()}
              onRevokeSession={handleRevokeSession}
              onRevokeUserSessions={handleRevokeUserSessions}
              onRevokeNonAdminSessions={handleRevokeNonAdminSessions}
              askConfirm={askConfirm}
            />
          )}

        </div>
      )}

      {/* MESSAGES & BANNERS TAB */}
      {tab === "announcements" && (
        <AdminCommsTab
          announcements={announcements}
          editingAnnId={editingAnnId}
          annTitle={annTitle}
          annMessage={annMessage}
          annLinkText={annLinkText}
          annLinkUrl={annLinkUrl}
          annPlacement={annPlacement}
          annVariant={annVariant}
          annCategory={annCategory}
          annTag={annTag}
          annPriority={annPriority}
          annDismissible={annDismissible}
          annActive={annActive}
          annStartsAt={annStartsAt}
          annEndsAt={annEndsAt}
          previewColors={previewColors}
          onSetAnnTitle={setAnnTitle}
          onSetAnnMessage={setAnnMessage}
          onSetAnnLinkText={setAnnLinkText}
          onSetAnnLinkUrl={setAnnLinkUrl}
          onSetAnnPlacement={setAnnPlacement}
          onSetAnnVariant={setAnnVariant}
          onSetAnnCategory={setAnnCategory}
          onSetAnnTag={setAnnTag}
          onSetAnnPriority={setAnnPriority}
          onSetAnnDismissible={setAnnDismissible}
          onSetAnnActive={setAnnActive}
          onSetAnnStartsAt={setAnnStartsAt}
          onSetAnnEndsAt={setAnnEndsAt}
          onResetAnnForm={resetAnnForm}
          onEditAnnouncement={(a) => {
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
          onSaveAnnouncement={handleSaveAnnouncement}
          onToggleAnnouncement={handleToggleAnnouncement}
          onDeleteAnnouncement={handleDeleteAnnouncement}
          users={users}
          dmTargetMode={dmTargetMode}
          dmCategory={dmCategory}
          dmTag={dmTag}
          dmUserId={dmUserId}
          dmTitle={dmTitle}
          dmMessage={dmMessage}
          dmLinkText={dmLinkText}
          dmLinkUrl={dmLinkUrl}
          dmSending={dmSending}
          onSetDmTargetMode={setDmTargetMode}
          onSetDmCategory={setDmCategory}
          onSetDmTag={setDmTag}
          onSetDmUserId={setDmUserId}
          onSetDmTitle={setDmTitle}
          onSetDmMessage={setDmMessage}
          onSetDmLinkText={setDmLinkText}
          onSetDmLinkUrl={setDmLinkUrl}
          onSendDirectMessage={handleSendDirectMessage}
          adminMessages={adminMessages}
          adminMessagesLoading={adminMessagesLoading}
          msgSearch={msgSearch}
          msgCategoryFilter={msgCategoryFilter}
          selectedMsgIds={selectedMsgIds}
          onMsgSearchChange={setMsgSearch}
          onMsgCategoryFilterChange={setMsgCategoryFilter}
          onToggleSelectMsg={(id, checked) =>
            setSelectedMsgIds((prev) =>
              checked ? [...prev, id] : prev.filter((item) => item !== id)
            )
          }
          onRefreshMessages={() => void loadAdminMessages()}
          onDeleteAdminMessage={handleDeleteAdminMessage}
          onBulkDeleteAdminMessages={handleBulkDeleteAdminMessages}
          askConfirm={askConfirm}
        />
      )}

      {/* PARTNER THEMES TAB */}
      {tab === "partner-themes" && (
        <AdminPartnerThemesTab
          onToast={(kind, msg) => notify(kind, msg)}
          onCountChange={setPartnerPendingCount}
        />
      )}

      {/* GITHUB SOURCES TAB */}
      {tab === "sources" && (
        <AdminSourcesTab
          sources={sources}
          cacheCount={cacheCount}
          srcLang={srcLang}
          srcRepo={srcRepo}
          srcBranch={srcBranch}
          srcPrefix={srcPrefix}
          testPreview={testPreview}
          onSrcLangChange={setSrcLang}
          onSrcRepoChange={setSrcRepo}
          onSrcBranchChange={setSrcBranch}
          onSrcPrefixChange={setSrcPrefix}
          onAddSource={handleAddSource}
          onClearCache={handleClearCache}
          onClosePreview={() => setTestPreview(null)}
          onToggleSource={async (source) => {
            const res = await fetch("/api/admin/sources", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: source.id, isActive: !source.isActive }),
            });
            if (res.ok) await loadSources();
          }}
          onTestSource={handleTestSource}
          onDeleteSource={async (source) => {
            const res = await fetch(
              `/api/admin/sources?id=${encodeURIComponent(source.id)}`,
              { method: "DELETE" }
            );
            if (res.ok) {
              notify("ok", "Source removed.");
              await loadSources();
            }
          }}
          askConfirm={askConfirm}
        />
      )}

      {/* SITE SETTINGS TAB */}
      {tab === "settings" && settings && (
        <AdminSettingsTab
          settings={settings}
          scheduleDraft={scheduleDraft}
          onScheduleDraftChange={setScheduleDraft}
          supporterDraft={supporterDraft}
          onSupporterDraftChange={setSupporterDraft}
          donationUrlDraft={donationUrlDraft}
          onDonationUrlDraftChange={setDonationUrlDraft}
          onSaveSettings={handleSaveSettings}
          onNotify={notify}
          askConfirm={askConfirm}
        />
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
              <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-alt)] p-1 rounded-lg text-[0.72rem]">
                {(["all", "online", "active", "banned", "shadowbanned", "lb_included", "lb_excluded", "admins", "og", "partners"] as const).map((f) => (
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
                    {f === "lb_included" ? "lb in" : f === "lb_excluded" ? "lb out" : f}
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
                  const header = "username,email,role,is_og,banned,ban_reason,custom_tag,tests,best_wpm,created_at";
                  const rows = users.map((u) =>
                    [
                      u.username,
                      u.email,
                      u.role,
                      Boolean(u.isOg),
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
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="email"
                required
                placeholder="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="password (8+)"
                value={newUserPw}
                onChange={(e) => setNewUserPw(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs py-2"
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
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <button type="submit" className="tc-btn-primary text-xs py-2">
                create
              </button>
            </form>
          )}

          {selectedUserIds.length > 0 && (
            <div className="bg-[var(--bg-alt)]/70 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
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
                <button
                  type="button"
                  onClick={() => void handleBulkUserAction("lb_include")}
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--main)] hover:opacity-85 cursor-pointer"
                >
                  lb include
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulkUserAction("lb_exclude")}
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--error)] hover:opacity-85 cursor-pointer"
                >
                  lb exclude
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulkUserAction("lb_auto")}
                  className="px-2.5 py-1 rounded bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  lb auto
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
                          <UserAvatar
                            src={avatarSrc}
                            username={u.username}
                            size={28}
                          />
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
                          {u.isOg && <UserTag icon="award" label="OG" size="sm" />}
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
                        ) : u.isShadowbanned ? (
                          <span className="text-[var(--main)] text-xs">shadowbanned</span>
                        ) : (() => {
                          const online = isUserRecentlyActive(u.lastActiveAt);
                          const rel = formatLastActive(u.lastActiveAt);
                          const exact = u.lastActiveAt
                            ? `Last seen ${new Date(u.lastActiveAt).toLocaleString()}`
                            : "No recorded activity yet.";
                          return (
                            <CustomTooltip
                              heading="user activity (admin only)"
                              detail={online ? `Online within the last 5 minutes. ${exact}` : exact}
                            >
                              <span className={online ? "text-[#56f09f]" : "text-[var(--sub)]"}>
                                {online ? "active now" : rel === "never" ? "offline" : `seen ${rel}`}
                              </span>
                            </CustomTooltip>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <CustomTooltip
                            heading="leaderboard toggle"
                            detail="auto (follows 10m rule), in (force included on leaderboard), out (excluded from leaderboard). Click to cycle."
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const cur = u.leaderboardOverride ?? "auto";
                                const next =
                                  cur === "auto"
                                    ? "include"
                                    : cur === "include"
                                    ? "exclude"
                                    : "auto";
                                void handleUpdateUser(u.id, { leaderboardOverride: next });
                              }}
                              className={`tc-mt-btn py-1 px-2 text-[0.7rem] ${
                                u.leaderboardOverride === "include"
                                  ? "bg-[var(--main)]/15 text-[var(--main)] font-medium"
                                  : u.leaderboardOverride === "exclude"
                                  ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                                  : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                              }`}
                            >
                              {u.leaderboardOverride === "include"
                                ? "lb: in"
                                : u.leaderboardOverride === "exclude"
                                ? "lb: out"
                                : "lb: auto"}
                            </button>
                          </CustomTooltip>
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
                className="tc-modal-panel w-full max-w-xl rounded-xl bg-[var(--bg)] p-4 sm:p-6 flex flex-col gap-5 max-h-[90dvh] overflow-y-auto"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="shrink-0 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      src={managedUser.avatarUrl}
                      username={managedUser.username}
                      size={40}
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-medium text-[var(--text)] flex items-center gap-2 truncate">
                        <span>{managedUser.username}</span>
                        {managedUser.isBanned && (
                          <span className="text-[0.68rem] px-2 py-0.5 rounded bg-[var(--error)]/15 text-[var(--error)]">
                            banned
                          </span>
                        )}
                        {managedUser.isShadowbanned && !managedUser.isBanned && (
                          <span className="text-[0.68rem] px-2 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)]">
                            shadowbanned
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
                <div className="shrink-0 flex items-center gap-1 overflow-x-auto tc-no-scrollbar bg-[var(--bg-alt)] p-1 rounded-lg text-xs">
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
                      className={`flex-1 shrink-0 whitespace-nowrap py-1.5 px-2.5 leading-normal rounded-md cursor-pointer transition-colors ${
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
                  <div className="shrink-0 flex flex-col gap-4">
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

                    <CustomCheckbox
                      checked={ogDraft}
                      onChange={setOgDraft}
                      label="OG role (site badge + Discord OG role)"
                    />
                    <CustomCheckbox
                      checked={partnerDraft}
                      onChange={setPartnerDraft}
                      label="Partner Theme Studio access (/theme-studio)"
                    />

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
                            isOg: ogDraft,
                            isPartner: partnerDraft,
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
                              isOg: ogDraft,
                              isPartner: partnerDraft,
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
                  <div className="shrink-0 flex flex-col gap-3.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--sub)]">avatar ring</label>
                        <CustomSelect
                          ariaLabel="Avatar ring"
                          value={styleDraft.avatarRing}
                          onChange={(v) =>
                            setStyleDraft((s) => ({ ...s, avatarRing: v as ProfileAvatarRing }))
                          }
                          surface="alt"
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
                          placeholder="#58c9a5"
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
                          surface="alt"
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
                  <div className="shrink-0 flex flex-col gap-5">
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
                              disabled={getNextTierId(effectiveTier.id) === null}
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
                  <div className="shrink-0 flex flex-col gap-3 text-xs">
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
                  <div className="shrink-0 flex flex-col gap-4">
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
                              const nextShadow = !managedUser.isShadowbanned;
                              askConfirm({
                                title: nextShadow
                                  ? `shadowban ${managedUser.username}?`
                                  : `remove shadowban on ${managedUser.username}?`,
                                description: nextShadow
                                  ? "Their scores still save privately, but disappear from public leaderboards."
                                  : "Their ranked scores will become visible on public leaderboards again.",
                                confirmLabel: nextShadow ? "shadowban" : "unshadowban",
                                danger: nextShadow,
                                onConfirm: async () => {
                                  const r = await handleUpdateUser(managedUser.id, {
                                    isShadowbanned: nextShadow,
                                  });
                                  if (r.ok) {
                                    setManagedUser({ ...managedUser, isShadowbanned: nextShadow });
                                  }
                                },
                              });
                            }}
                            className="tc-mt-btn py-2 px-3 text-xs"
                          >
                            <Eye size={13} strokeWidth={1.75} />
                            <span>{managedUser.isShadowbanned ? "unshadowban" : "shadowban"}</span>
                          </button>

                          <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-alt)] p-1 text-xs">
                            <span className="px-2 text-[var(--sub)]">lb:</span>
                            {(["auto", "include", "exclude"] as const).map((mode) => {
                              const active = (managedUser.leaderboardOverride ?? "auto") === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={async () => {
                                    const r = await handleUpdateUser(managedUser.id, {
                                      leaderboardOverride: mode,
                                    });
                                    if (r.ok) {
                                      setManagedUser({
                                        ...managedUser,
                                        leaderboardOverride: mode,
                                      });
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                                    active
                                      ? mode === "exclude"
                                        ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                                        : "bg-[var(--main)] text-[var(--bg)] font-medium"
                                      : "text-[var(--sub)] hover:text-[var(--text)]"
                                  }`}
                                >
                                  {mode}
                                </button>
                              );
                            })}
                          </div>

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
                  <div className="shrink-0 flex flex-col gap-4">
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

      {/* INSIGHTS TAB */}
      {tab === "insights" && overview && (
        <AdminInsightsTab
          insights={overview.insights}
          funnel={overview.funnel}
          byLanguage={overview.byLanguage}
          byMode={overview.byMode}
        />
      )}

      {/* REPORTS TAB */}
      {tab === "reports" && (
        <AdminReportsTab onCountsChange={() => void loadOverview()} />
      )}

      {/* MODERATION & AUDIT TAB */}
      {tab === "moderation" && overview && (
        <AdminModerationTab
          flaggedResults={overview.flaggedResults}
          auditLogs={overview.auditLogs}
          selectedFlagged={selectedFlagged}
          onSelectedFlaggedChange={setSelectedFlagged}
          modSearch={modSearch}
          onModSearchChange={setModSearch}
          modSeverity={modSeverity}
          onModSeverityChange={setModSeverity}
          modPlayerType={modPlayerType}
          onModPlayerTypeChange={setModPlayerType}
          onOpenReview={(id, queueIds) => void openResultReview(id, queueIds)}
          onModerateResult={handleModerateResult}
          onBulkModerate={handleBulkModerate}
          onExportAuditJson={exportAuditJson}
          askConfirm={askConfirm}
        />
      )}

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
            className="w-full max-w-[740px] max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] p-4 sm:p-6 flex flex-col gap-5 tc-modal-panel my-auto"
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
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] p-4 sm:p-6 flex flex-col gap-4 tc-modal-panel"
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
      <FloatingToast
        toast={toast ? { kind: toast.kind, text: toast.msg } : null}
        onDismiss={() => setToast(null)}
      />
      </div>
    </div>
  );
}
