"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type {
  AnnouncementDTO,
  PublicUser,
  SiteSettingsDTO,
  TrollConfig,
  UserPreferences,
} from "@/lib/types";
import { DEFAULT_PREFERENCES } from "@/lib/types";
import { applyThemeToDom } from "@/lib/themes";
import { safeJson } from "@/lib/http";
import { trackAnalyticsEvent } from "@/lib/analyticsClient";

const PREFS_STORAGE_KEY = "typercodes:prefs";
const SERIKA_MIGRATION_KEY = "typercodes:serika_v4";
const SIZE_MIGRATION_KEY = "typercodes:size_v5";
const ERR_SOUND_MIGRATION_KEY = "typercodes:err_sound_off_v6";
const DISMISSED_KEY = "typercodes:dismissed_announcements";
const READ_KEY = "typercodes:read_announcements";

interface AppContextValue {
  user: PublicUser | null;
  setUser: (u: PublicUser | null) => void;
  refreshAuth: () => Promise<void>;
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  resetPrefs: () => void;
  siteSettings: SiteSettingsDTO;
  announcements: AnnouncementDTO[];
  bannerEnabled: boolean;
  refreshAnnouncements: () => Promise<void>;
  dismissedIds: string[];
  dismissAnnouncement: (id: string) => void;
  readIds: string[];
  markAllRead: () => void;
  isTypingActive: boolean;
  setTypingActive: (v: boolean) => void;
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
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
  initialSettings,
  initialAnnouncements,
  initialGlobalTroll = null,
}: {
  children: React.ReactNode;
  initialUser: PublicUser | null;
  initialSettings: SiteSettingsDTO;
  initialAnnouncements: AnnouncementDTO[];
  initialGlobalTroll?: TrollConfig | null;
}) {
  const pathname = usePathname();
  const [user, setUserState] = useState<PublicUser | null>(initialUser);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsDTO>(initialSettings);
  const [globalTroll, setGlobalTroll] = useState<TrollConfig | null>(initialGlobalTroll);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>(initialAnnouncements);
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteInitialView, setPaletteInitialView] = useState<"root" | "language" | "theme" | "players">("root");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);

  // Hydrate local preferences & dismissed/read announcements once
  useEffect(() => {
    try {
      const serikaMigrated = localStorage.getItem(SERIKA_MIGRATION_KEY);
      const sizeMigrated = localStorage.getItem(SIZE_MIGRATION_KEY);
      const errSoundMigrated = localStorage.getItem(ERR_SOUND_MIGRATION_KEY);
      const savedPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<UserPreferences>;
        let changed = false;
        if (!serikaMigrated) {
          parsed.theme = "serika-dark";
          parsed.showLiveWpm = false;
          parsed.showLiveAcc = false;
          localStorage.setItem(SERIKA_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!sizeMigrated) {
          parsed.fontSize = 30;
          localStorage.setItem(SIZE_MIGRATION_KEY, "1");
          changed = true;
        }
        if (!errSoundMigrated) {
          parsed.soundOnError = "off";
          localStorage.setItem(ERR_SOUND_MIGRATION_KEY, "1");
          changed = true;
        }
        if (changed) {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(parsed));
        }
        const resolvedTheme =
          !serikaMigrated
            ? "serika-dark"
            : initialUser?.preferences?.theme || parsed.theme || initialSettings.defaultTheme || "serika-dark";
        const merged = {
          ...DEFAULT_PREFERENCES,
          language: initialSettings.defaultLanguage || DEFAULT_PREFERENCES.language,
          ...parsed,
          ...(initialUser?.preferences ?? {}),
          theme: resolvedTheme,
          fontSize: !sizeMigrated ? 30 : (parsed.fontSize ?? initialUser?.preferences?.fontSize ?? 30),
          soundOnError: !errSoundMigrated
            ? "off"
            : (parsed.soundOnError ?? initialUser?.preferences?.soundOnError ?? "off"),
        };
        setPrefs(merged);
        applyThemeToDom(merged.theme);
      } else {
        if (!serikaMigrated) localStorage.setItem(SERIKA_MIGRATION_KEY, "1");
        if (!sizeMigrated) localStorage.setItem(SIZE_MIGRATION_KEY, "1");
        if (!errSoundMigrated) localStorage.setItem(ERR_SOUND_MIGRATION_KEY, "1");
        const fallbackTheme =
          !serikaMigrated
            ? "serika-dark"
            : initialUser?.preferences?.theme || initialSettings.defaultTheme || "serika-dark";
        applyThemeToDom(fallbackTheme);
      }

      const savedDismissed = localStorage.getItem(DISMISSED_KEY);
      if (savedDismissed) setDismissedIds(JSON.parse(savedDismissed));

      const savedRead = localStorage.getItem(READ_KEY);
      if (savedRead) setReadIds(JSON.parse(savedRead));
    } catch {
      applyThemeToDom("serika-dark");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep DOM theme variables in sync whenever theme changes
  useEffect(() => {
    applyThemeToDom(prefs.theme);
  }, [prefs.theme]);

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

  const setUser = useCallback((u: PublicUser | null) => {
    setUserState(u);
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
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{
        user: PublicUser | null;
        settings: SiteSettingsDTO;
        globalTroll?: TrollConfig | null;
      } | null>(res, null);
      if (!data) return;
      setUserState(data.user);
      if (data.settings) {
        setSiteSettings(data.settings);
        setBannerEnabled(data.settings.bannerEnabled);
      }
      if ("globalTroll" in data) {
        setGlobalTroll(data.globalTroll ?? null);
      }
    } catch {
      // ignore
    }
  }, []);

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

  const markAllRead = useCallback(() => {
    const ids = announcements.map((a) => a.id);
    setReadIds(ids);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(ids));
    } catch {
      // ignore
    }
  }, [announcements]);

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
        announcements,
        bannerEnabled,
        refreshAnnouncements,
        dismissedIds,
        dismissAnnouncement,
        readIds,
        markAllRead,
        isTypingActive,
        setTypingActive,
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
