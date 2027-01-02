"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type {
  AnnouncementDTO,
  PartnerThemeColors,
  PublicUser,
  PublishedPartnerThemeDTO,
  SiteSettingsDTO,
  TrollConfig,
  UserNotificationDTO,
  UserPreferences,
  XpGainPayload,
} from "@/lib/types";
import { DEFAULT_CUSTOM_THEME, DEFAULT_PREFERENCES } from "@/lib/types";
import { CUSTOM_FONT_CHANGE_EVENT, applyFontFamilyToDom } from "@/lib/fonts";
import { preloadSoundPack } from "@/lib/sound";
import { partnerThemeToDefinition } from "@/lib/partnerThemes";
import { DEFAULT_ADMIN_AUTO_WRITE, type AdminAutoWriteConfig } from "@/lib/autoWrite";
import {
  applyThemeObjectToDom,
  applyUserThemeToDom,
  isLightHex,
  resolveAccessibleThemeId,
  type ThemeDefinition,
} from "@/lib/themes";
import { safeJson } from "@/lib/http";
import { trackAnalyticsEvent } from "@/lib/analyticsClient";

const PREFS_STORAGE_KEY = "typercodes:prefs";
const SERIKA_MIGRATION_KEY = "typercodes:typer_dark_v7";
const SIZE_MIGRATION_KEY = "typercodes:size_v5";
const SCALE_MIGRATION_KEY = "typercodes:scale_v6";
const ERR_SOUND_MIGRATION_KEY = "typercodes:err_sound_off_v6";
const THEME_V8_MIGRATION_KEY = "typercodes:typer_dark_v8";
const PURPLE_SCALE_V9_KEY = "typercodes:scale_purple_v9";
const DISMISSED_KEY = "typercodes:dismissed_announcements";
const READ_KEY = "typercodes:read_announcements";

export interface PartnerLiveEditorState {
  active: boolean;
  themeId: string | null;
  name: string;
  slug: string;
  creatorLabel: string;
  creatorUrl: string;
  description: string;
  colors: PartnerThemeColors;
  history: PartnerThemeColors[];
  showSampleCode: boolean;
}

function applyLiveEditorToDom(state: PartnerLiveEditorState) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.tcLiveEditing = "true";
  applyThemeObjectToDom(
    partnerThemeToDefinition({
      slug: state.slug || "preview",
      name: state.name || "preview",
      creatorLabel: state.creatorLabel,
      creatorUrl: state.creatorUrl,
      description: state.description,
      isLight: isLightHex(state.colors.bg),
      colors: state.colors,
    })
  );
}

interface AppContextValue {
  user: PublicUser | null;
  setUser: (u: PublicUser | null) => void;
  refreshAuth: () => Promise<void>;
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  resetPrefs: () => void;
  siteSettings: SiteSettingsDTO;
  partnerThemes: PublishedPartnerThemeDTO[];
  partnerThemeDefs: ThemeDefinition[];
  announcements: AnnouncementDTO[];
  bannerEnabled: boolean;
  refreshAnnouncements: () => Promise<void>;
  userNotifications: UserNotificationDTO[];
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  deleteNotification: (id: string) => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  dismissedIds: string[];
  dismissAnnouncement: (id: string) => void;
  readIds: string[];
  markAllRead: () => void;
  clientHydrated: boolean;
  isTypingActive: boolean;
  setTypingActive: (v: boolean) => void;
  isResultScreenOpen: boolean;
  setResultScreenOpen: (v: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  paletteInitialView: "root" | "language" | "theme" | "players";
  openPalette: (view?: "root" | "language" | "theme" | "players") => void;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  supportOpen: boolean;
  setSupportOpen: (v: boolean) => void;
  changelogOpen: boolean;
  setChangelogOpen: (v: boolean) => void;
  activeTroll: TrollConfig | null;
  xpGainToast: (XpGainPayload & { seq: number }) | null;
  notifyXpGain: (gain: XpGainPayload) => void;
  partnerLiveEditor: PartnerLiveEditorState | null;
  startPartnerLiveEditor: (
    state: Omit<PartnerLiveEditorState, "active" | "history" | "showSampleCode"> & {
      showSampleCode?: boolean;
    }
  ) => void;
  updatePartnerLiveColors: (next: PartnerThemeColors, pushHistory?: boolean) => void;
  updatePartnerLiveMeta: (
    patch: Partial<
      Pick<
        PartnerLiveEditorState,
        "themeId" | "name" | "slug" | "creatorLabel" | "creatorUrl" | "description" | "showSampleCode"
      >
    >
  ) => void;
  undoPartnerLiveColors: () => void;
  stopPartnerLiveEditor: () => void;
  adminAutoWrite: AdminAutoWriteConfig;
  updateAdminAutoWrite: (patch: Partial<AdminAutoWriteConfig>) => void;
  stopAdminAutoWrite: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
  initialSettings,
  initialAnnouncements,
  initialUserNotifications = [],
  initialGlobalTroll = null,
  initialPartnerThemes = [],
}: {
  children: React.ReactNode;
  initialUser: PublicUser | null;
  initialSettings: SiteSettingsDTO;
  initialAnnouncements: AnnouncementDTO[];
  initialUserNotifications?: UserNotificationDTO[];
  initialGlobalTroll?: TrollConfig | null;
  initialPartnerThemes?: PublishedPartnerThemeDTO[];
}) {
  const pathname = usePathname();
  const [user, setUserState] = useState<PublicUser | null>(initialUser);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsDTO>(initialSettings);
  const [partnerThemes, setPartnerThemes] = useState<PublishedPartnerThemeDTO[]>(initialPartnerThemes);
  const partnerThemeDefs = useMemo(
    () => partnerThemes.map(partnerThemeToDefinition),
    [partnerThemes]
  );
  const [globalTroll, setGlobalTroll] = useState<TrollConfig | null>(initialGlobalTroll);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>(initialAnnouncements);
  const [clientHydrated, setClientHydrated] = useState(false);
  const [userNotifications, setUserNotifications] = useState<UserNotificationDTO[]>(
    initialUserNotifications
  );
  const [bannerEnabled, setBannerEnabled] = useState<boolean>(initialSettings.bannerEnabled);

  const [prefs, setPrefs] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    theme: initialSettings.defaultTheme || DEFAULT_PREFERENCES.theme,
    language: initialSettings.defaultLanguage || DEFAULT_PREFERENCES.language,
    ...(initialUser?.preferences ?? {}),
  }));

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [isTypingActive, setTypingActive] = useState(false);
  const [isResultScreenOpen, setResultScreenOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteInitialView, setPaletteInitialView] = useState<"root" | "language" | "theme" | "players">("root");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [xpGainToast, setXpGainToast] = useState<(XpGainPayload & { seq: number }) | null>(null);
  const [partnerLiveEditor, setPartnerLiveEditor] = useState<PartnerLiveEditorState | null>(null);
  const [adminAutoWrite, setAdminAutoWrite] = useState<AdminAutoWriteConfig>(DEFAULT_ADMIN_AUTO_WRITE);
  const xpToastSeqRef = React.useRef(0);
  const xpToastTimerRef = React.useRef<number | null>(null);
  const isResultScreenOpenRef = React.useRef(isResultScreenOpen);
  const isTypingActiveRef = React.useRef(isTypingActive);
  isResultScreenOpenRef.current = isResultScreenOpen;
  isTypingActiveRef.current = isTypingActive;

  useEffect(() => () => {
    if (xpToastTimerRef.current !== null) window.clearTimeout(xpToastTimerRef.current);
  }, []);

  const clearXpGainToast = useCallback(() => {
    if (xpToastTimerRef.current !== null) {
      window.clearTimeout(xpToastTimerRef.current);
      xpToastTimerRef.current = null;
    }
    setXpGainToast(null);
  }, []);

  const notifyXpGain = useCallback((gain: XpGainPayload) => {
    setUserState((prev) => (prev ? { ...prev, xp: gain.nextXp } : prev));
    // Never drop XP notifications on transient screen transitions — clear only when starting a new test
    if (isTypingActiveRef.current) return;
    const seq = ++xpToastSeqRef.current;
    setXpGainToast({ ...gain, seq });
    if (xpToastTimerRef.current !== null) window.clearTimeout(xpToastTimerRef.current);
    xpToastTimerRef.current = window.setTimeout(() => {
      setXpGainToast(null);
      xpToastTimerRef.current = null;
    }, 6500);
  }, []);

  useEffect(() => {
    if (isTypingActive) {
      clearXpGainToast();
    }
  }, [clearXpGainToast, isTypingActive]);

  // Hydrate local preferences & dismissed/read announcements once
  useEffect(() => {
    try {
      const serikaMigrated = localStorage.getItem(SERIKA_MIGRATION_KEY);
      const sizeMigrated = localStorage.getItem(SIZE_MIGRATION_KEY);
      const scaleMigrated = localStorage.getItem(SCALE_MIGRATION_KEY);
      const errSoundMigrated = localStorage.getItem(ERR_SOUND_MIGRATION_KEY);
      const themeV8Migrated = localStorage.getItem(THEME_V8_MIGRATION_KEY);
      const purpleScaleV9 = localStorage.getItem(PURPLE_SCALE_V9_KEY);
      const savedPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<UserPreferences>;
        let changed = false;
        if (!serikaMigrated) {
          parsed.theme = "typer-dark";
          parsed.showLiveWpm = false;
          parsed.showLiveAcc = false;
          localStorage.setItem(SERIKA_MIGRATION_KEY, "1");
          changed = true;
        }
        if (parsed.theme === "serika-dark") {
          parsed.theme = "typer-dark";
          changed = true;
        }
        if (!sizeMigrated) {
          parsed.fontSize = 30;
          localStorage.setItem(SIZE_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!scaleMigrated) {
          if (!parsed.fontFamily || parsed.fontFamily === "jetbrains-mono") {
            parsed.fontFamily = "roboto-mono";
          }
          if (!parsed.fontSize || parsed.fontSize === 30) {
            parsed.fontSize = 32;
          }
          localStorage.setItem(SCALE_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!errSoundMigrated) {
          parsed.soundOnError = "off";
          localStorage.setItem(ERR_SOUND_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!themeV8Migrated) {
          if (!parsed.fontWeight) {
            parsed.fontWeight = 500;
          }
          if (parsed.customTheme && parsed.customTheme.main === "#e87a48" && parsed.customTheme.bg === "#2b2c2f") {
            parsed.customTheme = { ...DEFAULT_CUSTOM_THEME };
          }
          localStorage.setItem(THEME_V8_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!purpleScaleV9) {
          if (!parsed.fontFamily || parsed.fontFamily === "roboto-mono") {
            parsed.fontFamily = "jetbrains-mono";
          }
          if (!parsed.fontWeight || parsed.fontWeight === 500) {
            parsed.fontWeight = 400;
          }
          if (!parsed.fontSize || parsed.fontSize >= 30 || parsed.fontSize <= 20) {
            parsed.fontSize = 26;
          }
          if (parsed.customTheme && (parsed.customTheme.main === "#58c9a5" || parsed.customTheme.main === "#e87a48")) {
            parsed.customTheme = { ...DEFAULT_CUSTOM_THEME };
          }
          localStorage.setItem(PURPLE_SCALE_V9_KEY, "1");
          changed = true;
        }
        if (changed) {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(parsed));
        }
        const resolvedTheme =
          !serikaMigrated
            ? "typer-dark"
            : initialUser?.preferences?.theme || parsed.theme || initialSettings.defaultTheme || "typer-dark";
        const merged = {
          ...DEFAULT_PREFERENCES,
          language: initialSettings.defaultLanguage || DEFAULT_PREFERENCES.language,
          ...parsed,
          ...(initialUser?.preferences ?? {}),
          theme: resolvedTheme,
          fontSize: parsed.fontSize ?? initialUser?.preferences?.fontSize ?? 26,
          fontFamily: parsed.fontFamily ?? initialUser?.preferences?.fontFamily ?? "jetbrains-mono",
          soundOnError: !errSoundMigrated
            ? "off"
            : (parsed.soundOnError ?? initialUser?.preferences?.soundOnError ?? "off"),
          fontWeight: parsed.fontWeight ?? initialUser?.preferences?.fontWeight ?? 400,
        };
        setPrefs(merged);
        applyUserThemeToDom(
          resolveAccessibleThemeId(merged.theme, initialSettings.seasonal, initialSettings.defaultTheme, partnerThemeDefs),
          merged.themeMode,
          merged.customTheme,
          partnerThemeDefs
        );
        applyFontFamilyToDom(merged.fontFamily, merged.codeLigatures, merged.customFont, merged.fontWeight);
      } else {
        if (!serikaMigrated) localStorage.setItem(SERIKA_MIGRATION_KEY, "1");
        if (!sizeMigrated) localStorage.setItem(SIZE_MIGRATION_KEY, "1");
        if (!scaleMigrated) localStorage.setItem(SCALE_MIGRATION_KEY, "1");
        if (!errSoundMigrated) localStorage.setItem(ERR_SOUND_MIGRATION_KEY, "1");
        if (!themeV8Migrated) localStorage.setItem(THEME_V8_MIGRATION_KEY, "1");
        const fallbackTheme =
          !serikaMigrated
            ? "typer-dark"
            : initialUser?.preferences?.theme || initialSettings.defaultTheme || "typer-dark";
        applyUserThemeToDom(
          resolveAccessibleThemeId(fallbackTheme, initialSettings.seasonal, initialSettings.defaultTheme, partnerThemeDefs),
          initialUser?.preferences?.themeMode,
          initialUser?.preferences?.customTheme,
          partnerThemeDefs
        );
        applyFontFamilyToDom(
          initialUser?.preferences?.fontFamily ?? DEFAULT_PREFERENCES.fontFamily,
          initialUser?.preferences?.codeLigatures ?? DEFAULT_PREFERENCES.codeLigatures,
          initialUser?.preferences?.customFont ?? DEFAULT_PREFERENCES.customFont,
          initialUser?.preferences?.fontWeight ?? DEFAULT_PREFERENCES.fontWeight
        );
      }

      const savedDismissed = localStorage.getItem(DISMISSED_KEY);
      if (savedDismissed) setDismissedIds(JSON.parse(savedDismissed));

      const savedRead = localStorage.getItem(READ_KEY);
      if (savedRead) setReadIds(JSON.parse(savedRead));
    } catch {
      applyUserThemeToDom("typer-dark", "preset");
    } finally {
      setClientHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startPartnerLiveEditor = useCallback(
    (
      state: Omit<PartnerLiveEditorState, "active" | "history" | "showSampleCode"> & {
        showSampleCode?: boolean;
      }
    ) => {
      const next: PartnerLiveEditorState = {
        ...state,
        active: true,
        history: [],
        showSampleCode: state.showSampleCode ?? true,
      };
      applyLiveEditorToDom(next);
      setPartnerLiveEditor(next);
    },
    []
  );

  const updatePartnerLiveColors = useCallback((nextColors: PartnerThemeColors, pushHistory = true) => {
    setPartnerLiveEditor((prev) => {
      if (!prev) return prev;
      const history = pushHistory ? [...prev.history.slice(-24), prev.colors] : prev.history;
      const next: PartnerLiveEditorState = { ...prev, colors: nextColors, history };
      applyLiveEditorToDom(next);
      return next;
    });
  }, []);

  const updatePartnerLiveMeta = useCallback(
    (
      patch: Partial<
        Pick<
          PartnerLiveEditorState,
          "themeId" | "name" | "slug" | "creatorLabel" | "creatorUrl" | "description" | "showSampleCode"
        >
      >
    ) => {
      setPartnerLiveEditor((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    []
  );

  const undoPartnerLiveColors = useCallback(() => {
    setPartnerLiveEditor((prev) => {
      if (!prev || prev.history.length === 0) return prev;
      const last = prev.history[prev.history.length - 1]!;
      const next: PartnerLiveEditorState = {
        ...prev,
        colors: last,
        history: prev.history.slice(0, -1),
      };
      applyLiveEditorToDom(next);
      return next;
    });
  }, []);

  const stopPartnerLiveEditor = useCallback(() => {
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.tcLiveEditing;
    }
    setPartnerLiveEditor(null);
  }, []);

  const updateAdminAutoWrite = useCallback((patch: Partial<AdminAutoWriteConfig>) => {
    setAdminAutoWrite((prev) => ({ ...prev, ...patch }));
  }, []);

  const stopAdminAutoWrite = useCallback(() => {
    setAdminAutoWrite((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
  }, []);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      setAdminAutoWrite((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
    }
  }, [user]);

  // Global emergency stop shortcut for admin auto-write (Cmd+B on macOS, Ctrl+B on Windows/Linux)
  useEffect(() => {
    if (!user || user.role !== "admin" || !adminAutoWrite.enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        stopAdminAutoWrite();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user, adminAutoWrite.enabled, stopAdminAutoWrite]);

  // Keep DOM theme variables & font family in sync whenever preferences, active season, or system scheme change
  useEffect(() => {
    if (partnerLiveEditor?.active) {
      applyLiveEditorToDom(partnerLiveEditor);
      return;
    }
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.tcLiveEditing;
    }
    const applyResolved = () => {
      let targetTheme = prefs.theme;
      if (prefs.autoSwitchTheme && typeof window !== "undefined") {
        const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches;
        targetTheme = prefersLight
          ? prefs.autoSwitchLightTheme || "paper-light"
          : prefs.autoSwitchDarkTheme || "typer-dark";
      }
      const resolvedTheme = resolveAccessibleThemeId(
        targetTheme,
        siteSettings.seasonal,
        siteSettings.defaultTheme,
        partnerThemeDefs
      );
      applyUserThemeToDom(resolvedTheme, prefs.autoSwitchTheme ? "preset" : prefs.themeMode, prefs.customTheme, partnerThemeDefs);
    };
    applyResolved();
    if (!prefs.autoSwitchTheme || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => applyResolved();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [
    partnerLiveEditor,
    prefs.autoSwitchDarkTheme,
    prefs.autoSwitchLightTheme,
    prefs.autoSwitchTheme,
    prefs.theme,
    prefs.themeMode,
    prefs.customTheme,
    siteSettings.seasonal,
    siteSettings.defaultTheme,
    partnerThemeDefs,
  ]);

  useEffect(() => {
    const syncFont = () => {
      applyFontFamilyToDom(
        prefs.fontFamily,
        prefs.codeLigatures,
        prefs.customFont,
        prefs.fontWeight
      );
    };
    syncFont();
    window.addEventListener(CUSTOM_FONT_CHANGE_EVENT, syncFont);
    return () => window.removeEventListener(CUSTOM_FONT_CHANGE_EVENT, syncFont);
  }, [prefs.fontFamily, prefs.codeLigatures, prefs.customFont, prefs.fontWeight]);

  useEffect(() => {
    preloadSoundPack(prefs.soundPack, prefs.soundOnError);
  }, [prefs.soundPack, prefs.soundOnError]);

  // Always restore chrome (header, navbar, footer) when navigating to another route
  useEffect(() => {
    setTypingActive(false);
    setResultScreenOpen(false);
    clearXpGainToast();
  }, [clearXpGainToast, pathname]);

  // Lightweight privacy-friendly page view beacon (hashed visitor + ephemeral tab session, no cookies/PII)
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    trackAnalyticsEvent({
      eventType: "page_view",
      path: pathname,
      referrer: typeof document !== "undefined" ? document.referrer || "" : "",
    });
  }, [pathname]);

  // Global Esc / Tab / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteInitialView("root");
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        if (changelogOpen) {
          setChangelogOpen(false);
          return;
        }
        if (supportOpen) {
          setSupportOpen(false);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        if (paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        // When quickRestart is "esc", TypingTest handles Esc to restart; Tab opens palette instead.
        if (prefs.quickRestart === "esc") {
          return;
        }
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        const isFormField =
          tag === "input" || tag === "textarea" || tag === "select";
        const isTypingHiddenInput =
          document.activeElement?.getAttribute("data-tc-typing-input") === "true";
        if (!isFormField || isTypingHiddenInput) {
          e.preventDefault();
          setPaletteInitialView("root");
          setPaletteOpen(true);
        }
        return;
      }

      if (e.key === "Tab" && prefs.quickRestart === "esc" && !paletteOpen && !drawerOpen && !supportOpen && !changelogOpen) {
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        const isFormField =
          tag === "input" || tag === "textarea" || tag === "select";
        const isTypingHiddenInput =
          document.activeElement?.getAttribute("data-tc-typing-input") === "true";
        if (!isFormField || isTypingHiddenInput) {
          e.preventDefault();
          setPaletteInitialView("root");
          setPaletteOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changelogOpen, drawerOpen, paletteOpen, prefs.quickRestart, supportOpen]);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{ notifications?: UserNotificationDTO[] } | null>(res, null);
      if (data && Array.isArray(data.notifications)) {
        setUserNotifications(data.notifications);
      }
    } catch {
      // ignore
    }
  }, []);

  // Keep notifications fresh and signed-in activity heartbeat updated while tab is visible
  useEffect(() => {
    if (!user) return;
    const ping = () => {
      if (document.visibilityState === "visible") {
        void refreshNotifications();
      }
    };
    const intervalId = window.setInterval(ping, 300_000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [refreshNotifications, user]);

  const setUser = useCallback(
    (u: PublicUser | null) => {
      setUserState(u);
      if (!u) {
        setUserNotifications([]);
      } else {
        void refreshNotifications();
      }
      if (u?.preferences) {
        setPrefs((prev) => {
          const merged = { ...prev, ...u.preferences };
          try {
            localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore storage errors
          }
          return merged;
        });
      }
    },
    [refreshNotifications]
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{
        user: PublicUser | null;
        settings: SiteSettingsDTO;
        globalTroll?: TrollConfig | null;
        partnerThemes?: PublishedPartnerThemeDTO[];
      } | null>(res, null);
      if (!data) return;
      setUserState(data.user);
      if (data.user) {
        void refreshNotifications();
      } else {
        setUserNotifications([]);
      }
      if (data.settings) {
        setSiteSettings(data.settings);
        setBannerEnabled(data.settings.bannerEnabled);
      }
      if (Array.isArray(data.partnerThemes)) {
        setPartnerThemes(data.partnerThemes);
      }
      if ("globalTroll" in data) {
        setGlobalTroll(data.globalTroll ?? null);
      }
    } catch {
      // ignore
    }
  }, [refreshNotifications]);

  const refreshAnnouncements = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{
        bannerEnabled: boolean;
        announcements: AnnouncementDTO[];
      } | null>(res, null);
      if (!data) return;
      setBannerEnabled(data.bannerEnabled);
      setAnnouncements(data.announcements);
    } catch {
      // ignore
    }
  }, []);

  const updatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        if (user) {
          void fetch("/api/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preferences: next }),
          }).catch(() => undefined);
        }
        return next;
      });
    },
    [user]
  );

  const resetPrefs = useCallback(() => {
    const next = {
      ...DEFAULT_PREFERENCES,
      theme: siteSettings.defaultTheme || DEFAULT_PREFERENCES.theme,
      language: siteSettings.defaultLanguage || DEFAULT_PREFERENCES.language,
    };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (user) {
      void fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      }).catch(() => undefined);
    }
  }, [siteSettings.defaultLanguage, siteSettings.defaultTheme, user]);

  const dismissAnnouncement = useCallback((id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const markNotificationRead = useCallback(
    (id: string) => {
      setUserNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      if (user) {
        void fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [id] }),
        }).catch(() => undefined);
      }
    },
    [user]
  );

  const deleteNotification = useCallback(
    async (id: string) => {
      setUserNotifications((prev) => prev.filter((n) => n.id !== id));
      if (user) {
        try {
          await fetch("/api/notifications", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
        } catch {
          // ignore
        }
      }
    },
    [user]
  );

  const clearReadNotifications = useCallback(async () => {
    setUserNotifications((prev) => prev.filter((n) => !n.isRead));
    if (user) {
      try {
        await fetch("/api/notifications", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clearRead: true }),
        });
      } catch {
        // ignore
      }
    }
  }, [user]);

  const markAllRead = useCallback(() => {
    const ids = announcements.map((a) => a.id);
    setReadIds(ids);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(ids));
    } catch {
      // ignore
    }
    if (user && userNotifications.some((n) => !n.isRead)) {
      setUserNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      void fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => undefined);
    }
  }, [announcements, user, userNotifications]);

  const openPalette = useCallback((view: "root" | "language" | "theme" | "players" = "root") => {
    setPaletteInitialView(view);
    setPaletteOpen(true);
  }, []);

  const activeTroll: TrollConfig | null = user?.troll
    ? user.troll
    : user?.role === "admin"
    ? null
    : globalTroll;

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        refreshAuth,
        prefs,
        updatePrefs,
        resetPrefs,
        siteSettings,
        partnerThemes,
        partnerThemeDefs,
        announcements,
        bannerEnabled,
        refreshAnnouncements,
        userNotifications,
        refreshNotifications,
        markNotificationRead,
        deleteNotification,
        clearReadNotifications,
        dismissedIds,
        dismissAnnouncement,
        readIds,
        markAllRead,
        clientHydrated,
        isTypingActive,
        setTypingActive,
        isResultScreenOpen,
        setResultScreenOpen,
        paletteOpen,
        setPaletteOpen,
        paletteInitialView,
        openPalette,
        drawerOpen,
        setDrawerOpen,
        supportOpen,
        setSupportOpen,
        changelogOpen,
        setChangelogOpen,
        activeTroll,
        xpGainToast,
        notifyXpGain,
        partnerLiveEditor,
        startPartnerLiveEditor,
        updatePartnerLiveColors,
        updatePartnerLiveMeta,
        undoPartnerLiveColors,
        stopPartnerLiveEditor,
        adminAutoWrite,
        updateAdminAutoWrite,
        stopAdminAutoWrite,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
