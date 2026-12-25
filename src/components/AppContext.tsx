"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  AnnouncementDTO,
  PublicUser,
  SiteSettingsDTO,
  UserPreferences,
} from "@/lib/types";
import { DEFAULT_PREFERENCES } from "@/lib/types";
import { applyThemeToDom } from "@/lib/themes";

const PREFS_STORAGE_KEY = "typercodes:prefs";
const THEME_MIGRATION_KEY = "typercodes:theme_v2";
const MINIMAL_MIGRATION_KEY = "typercodes:minimal_v3";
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
  paletteInitialView: "root" | "language" | "theme";
  openPalette: (view?: "root" | "language" | "theme") => void;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
  initialSettings,
  initialAnnouncements,
}: {
  children: React.ReactNode;
  initialUser: PublicUser | null;
  initialSettings: SiteSettingsDTO;
  initialAnnouncements: AnnouncementDTO[];
}) {
  const [user, setUserState] = useState<PublicUser | null>(initialUser);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsDTO>(initialSettings);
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
  const [paletteInitialView, setPaletteInitialView] = useState<"root" | "language" | "theme">("root");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Hydrate local preferences & dismissed/read announcements once
  useEffect(() => {
    try {
      const migrated = localStorage.getItem(THEME_MIGRATION_KEY);
      const minimalMigrated = localStorage.getItem(MINIMAL_MIGRATION_KEY);
      const savedPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<UserPreferences>;
        let changed = false;
        if (!migrated && parsed.theme === "serika-dark") {
          parsed.theme = "carbon-dark";
          changed = true;
        }
        if (!minimalMigrated) {
          parsed.showLiveWpm = false;
          parsed.showLiveAcc = false;
          parsed.fontSize = 24;
          localStorage.setItem(MINIMAL_MIGRATION_KEY, "1");
          changed = true;
        }
        if (changed) {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(parsed));
        }
        if (!migrated) localStorage.setItem(THEME_MIGRATION_KEY, "1");
        const resolvedTheme =
          initialUser?.preferences?.theme && initialUser.preferences.theme !== "serika-dark"
            ? initialUser.preferences.theme
            : parsed.theme || initialSettings.defaultTheme || "carbon-dark";
        const merged = {
          ...DEFAULT_PREFERENCES,
          language: initialSettings.defaultLanguage || DEFAULT_PREFERENCES.language,
          ...parsed,
          ...(initialUser?.preferences ?? {}),
          theme: resolvedTheme,
        };
        setPrefs(merged);
        applyThemeToDom(merged.theme);
      } else {
        if (!migrated) localStorage.setItem(THEME_MIGRATION_KEY, "1");
        if (!minimalMigrated) localStorage.setItem(MINIMAL_MIGRATION_KEY, "1");
        const fallbackTheme =
          initialUser?.preferences?.theme && (migrated || initialUser.preferences.theme !== "serika-dark")
            ? initialUser.preferences.theme
            : initialSettings.defaultTheme || "carbon-dark";
        applyThemeToDom(fallbackTheme);
      }

      const savedDismissed = localStorage.getItem(DISMISSED_KEY);
      if (savedDismissed) setDismissedIds(JSON.parse(savedDismissed));

      const savedRead = localStorage.getItem(READ_KEY);
      if (savedRead) setReadIds(JSON.parse(savedRead));
    } catch {
      applyThemeToDom("carbon-dark");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep DOM theme variables in sync whenever theme changes
  useEffect(() => {
    applyThemeToDom(prefs.theme);
  }, [prefs.theme]);

  // Global Esc / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteInitialView("root");
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        if (paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        // Only open palette on bare Esc when not typing inside a form input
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
  }, [drawerOpen, paletteOpen]);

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
      const data = (await res.json()) as { user: PublicUser | null; settings: SiteSettingsDTO };
      setUserState(data.user);
      if (data.settings) {
        setSiteSettings(data.settings);
        setBannerEnabled(data.settings.bannerEnabled);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshAnnouncements = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        bannerEnabled: boolean;
        announcements: AnnouncementDTO[];
      };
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

  const openPalette = useCallback((view: "root" | "language" | "theme" = "root") => {
    setPaletteInitialView(view);
    setPaletteOpen(true);
  }, []);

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
