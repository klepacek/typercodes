"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Crown,
  Flame,
  Flower2,
  Ghost,
  Heart,
  Info,
  Keyboard,
  LogOut,
  Search,
  Settings,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  User,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";
import { CustomTooltip } from "./ui/CustomTooltip";
import { SEASON_MAP } from "@/lib/seasons";
import { resolveEffectiveStreak } from "@/lib/streaks";
import type { ActiveSeasonId } from "@/lib/types";

function renderSeasonIcon(season: ActiveSeasonId) {
  const props = { size: 11, strokeWidth: 2.2 };
  switch (season) {
    case "christmas":
      return <Snowflake {...props} />;
    case "new-year":
      return <Sparkles {...props} />;
    case "halloween":
      return <Ghost {...props} />;
    case "summer":
      return <Sun {...props} />;
    case "spring":
      return <Flower2 {...props} />;
    case "valentines":
      return <Heart {...props} />;
  }
}

const BELL_PEEK_DISMISSED_KEY = "typercodes:bell_peek_dismissed_id";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const lastNotifRefreshRef = useRef(0);
  const {
    user,
    setUser,
    announcements,
    userNotifications,
    refreshNotifications,
    readIds,
    drawerOpen,
    setDrawerOpen,
    openPalette,
    isTypingActive,
    siteSettings,
  } = useApp();

  const [hydrated, setHydrated] = useState(false);
  const [dismissedPeekKey, setDismissedPeekKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      setDismissedPeekKey(localStorage.getItem(BELL_PEEK_DISMISSED_KEY));
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  // Warm core tab routes once idle so switching tabs feels instant
  useEffect(() => {
    const id = window.setTimeout(() => {
      const routes = ["/", "/leaderboard", "/race", "/about", "/settings"];
      if (user) routes.push("/profile");
      for (const r of routes) {
        if (r !== pathname) {
          router.prefetch(r);
        }
      }
    }, 350);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(user)]);

  const unreadAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          a.isActive &&
          (a.placement === "inbox" || a.placement === "both") &&
          !readIds.includes(a.id)
      ),
    [announcements, readIds]
  );

  const unreadPersonal = useMemo(
    () => userNotifications.filter((n) => !n.isRead),
    [userNotifications]
  );

  const unreadCount = unreadAnnouncements.length + unreadPersonal.length;

  const latestUnread = useMemo(() => {
    const items = [
      ...unreadPersonal.map((n) => ({
        key: `u:${n.id}`,
        title: n.title,
        message: n.message,
        tag: n.tag || n.category,
        createdAt: n.createdAt,
      })),
      ...unreadAnnouncements.map((a) => ({
        key: `g:${a.id}`,
        title: a.title,
        message: a.message,
        tag: a.tag || a.category || "update",
        createdAt: a.createdAt,
      })),
    ];
    if (items.length === 0) return null;
    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return items[0] ?? null;
  }, [unreadAnnouncements, unreadPersonal]);

  const showUnreadPeek =
    hydrated &&
    !isTypingActive &&
    !drawerOpen &&
    unreadCount > 0 &&
    Boolean(latestUnread) &&
    dismissedPeekKey !== latestUnread?.key;

  const persistDismissedPeek = (key: string) => {
    setDismissedPeekKey(key);
    try {
      localStorage.setItem(BELL_PEEK_DISMISSED_KEY, key);
    } catch {
      // ignore storage errors
    }
  };

  const handleDismissPeek = () => {
    if (latestUnread) {
      persistDismissedPeek(latestUnread.key);
    }
  };

  const handleOpenUpdates = () => {
    if (latestUnread) {
      persistDismissedPeek(latestUnread.key);
    }
    setDrawerOpen(true);
    const now = Date.now();
    if (user && now - lastNotifRefreshRef.current > 10_000) {
      lastNotifRefreshRef.current = now;
      void refreshNotifications();
    }
  };

  const userStreak = user
    ? resolveEffectiveStreak(
        user.streakCurrent ?? 0,
        user.streakLongest ?? 0,
        user.streakLastDay ?? ""
      )
    : null;

  const handleGoHome = () => {
    if (
      typeof window !== "undefined" &&
      (pathname === "/" ||
        pathname.startsWith("/r/") ||
        window.location.pathname.startsWith("/r/"))
    ) {
      if (window.location.pathname.startsWith("/r/") && pathname === "/") {
        window.history.replaceState(null, "", "/");
      }
      window.dispatchEvent(new CustomEvent("typercodes:home-reset"));
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    if (pathname === "/admin" || pathname === "/profile") {
      router.push("/");
    }
    router.refresh();
  };

  const navIconCls = (active: boolean) =>
    `p-1.5 sm:p-1 transition-colors duration-150 ${
      active
        ? "text-[var(--main)]"
        : "text-[var(--sub)] hover:text-[var(--text)]"
    }`;

  return (
    <header
      aria-hidden={isTypingActive}
      className={`relative z-30 pt-4 sm:pt-8 pb-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2.5 tc-chrome-fade ${
        isTypingActive ? "opacity-0 -translate-y-1 pointer-events-none" : "opacity-100 translate-y-0"
      }`}
    >
      {/* Left: Brand mark + wordmark + optional seasonal event pill */}
      <div className="order-1 flex items-center gap-2.5 shrink-0">
        <Link
          href="/"
          onClick={handleGoHome}
          className="flex items-center gap-2 sm:gap-2.5 group no-focus-ring shrink-0"
        >
          <BrandLogo width={40} height={26} className="shrink-0 w-[32px] h-[21px] sm:w-[40px] sm:h-[26px]" />
          <span className="font-brand text-[1.4rem] sm:text-[1.85rem] font-medium tracking-[-0.03em] leading-none text-[var(--text)]">
            {siteSettings.siteName || "typer.codes"}
          </span>
        </Link>
        {siteSettings.seasonal?.activeSeason !== "none" &&
          siteSettings.seasonal?.headerBadge &&
          (() => {
            const season = SEASON_MAP[siteSettings.seasonal.activeSeason];
            if (!season) return null;
            const label = (siteSettings.seasonal.customLabel || season.badgeLabel).toLowerCase();
            return (
              <CustomTooltip
                heading={season.name}
                detail="limited seasonal event · click to browse themes"
              >
                <button
                  type="button"
                  onClick={() => openPalette("theme")}
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-alt)] ring-1 ring-[var(--main)]/25 text-[0.68rem] text-[var(--main)] hover:bg-[var(--sub-alt)]/40 transition-colors cursor-pointer leading-none"
                >
                  {renderSeasonIcon(season.id)}
                  <span>{label}</span>
                </button>
              </CustomTooltip>
            );
          })()}
      </div>

      {/* Main nav: full-width compact pill bar on mobile, inline beside brand on desktop */}
      <nav
        aria-label="Main navigation"
        className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-around sm:justify-start gap-2 sm:gap-5 bg-[var(--bg-alt)]/70 sm:bg-transparent rounded-lg px-2 py-1.5 sm:p-0 sm:ml-6"
      >
        <Link
          href="/"
          onClick={handleGoHome}
          onMouseEnter={() => router.prefetch("/")}
          className={navIconCls(pathname === "/" || pathname.startsWith("/r/"))}
          title="test"
          aria-label="test"
        >
          <Keyboard size={18} strokeWidth={2.1} />
        </Link>
        <Link
          href="/leaderboard"
          onMouseEnter={() => router.prefetch("/leaderboard")}
          className={navIconCls(pathname === "/leaderboard")}
          title="leaderboard"
          aria-label="leaderboard"
        >
          <Crown size={18} strokeWidth={2.1} />
        </Link>
        <Link
          href="/race"
          onMouseEnter={() => router.prefetch("/race")}
          className={navIconCls(pathname.startsWith("/race"))}
          title="live race"
          aria-label="live race"
        >
          <Swords size={17} strokeWidth={2.1} />
        </Link>
        <Link
          href="/about"
          onMouseEnter={() => router.prefetch("/about")}
          className={navIconCls(pathname === "/about")}
          title="about"
          aria-label="about"
        >
          <Info size={18} strokeWidth={2.1} />
        </Link>
        <Link
          href="/settings"
          onMouseEnter={() => router.prefetch("/settings")}
          className={navIconCls(pathname === "/settings")}
          title="settings"
          aria-label="settings"
        >
          <Settings size={18} strokeWidth={2.1} />
        </Link>
      </nav>

      {/* Right: Search + Bell + optional Admin + User */}
      <div className="order-2 sm:order-3 sm:ml-auto flex items-center gap-3 sm:gap-5 shrink-0">
        <button
          type="button"
          onClick={() => openPalette("players")}
          title="find player"
          aria-label="find player"
          className="p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
        >
          <Search size={17} strokeWidth={2.1} />
        </button>
        <div className="flex items-center gap-2">
          {showUnreadPeek && latestUnread && (
            <div
              role="status"
              aria-live="polite"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-alt)] ring-1 ring-[var(--main)]/20 pl-2.5 pr-1.5 py-1 text-[0.72rem] leading-none tc-stagger-1"
            >
              <CustomTooltip
                heading={latestUnread.title.toLowerCase()}
                detail={latestUnread.message}
              >
                <button
                  type="button"
                  onClick={handleOpenUpdates}
                  className="group inline-flex items-center gap-1.5 text-left cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" />
                  <span className="text-[var(--text)] group-hover:text-[var(--main)] transition-colors truncate max-w-[175px] xl:max-w-[235px]">
                    {latestUnread.title.toLowerCase()}
                  </span>
                  {unreadCount > 1 && (
                    <span className="text-[0.66rem] text-[var(--sub)] tabular-nums shrink-0">
                      +{unreadCount - 1}
                    </span>
                  )}
                </button>
              </CustomTooltip>
              <button
                type="button"
                onClick={handleDismissPeek}
                aria-label="dismiss notification preview"
                className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
              >
                <X size={12} />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleOpenUpdates}
            title="updates"
            aria-label="updates"
            className="relative p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <Bell size={18} strokeWidth={2.1} />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[var(--main)]" />
            )}
          </button>
        </div>

        {user?.role === "admin" && (
          <Link
            href="/admin"
            title="admin panel"
            aria-label="admin panel"
            className={navIconCls(pathname.startsWith("/admin"))}
          >
            <Shield size={18} strokeWidth={2.1} />
          </Link>
        )}

        {user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            {userStreak && userStreak.current >= 1 && (
              <Link
                href="/profile"
                title={
                  userStreak.atRisk
                    ? `${userStreak.current}-day streak — complete a test today to keep it!`
                    : `${userStreak.current}-day streak`
                }
                className={`hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--bg-alt)] text-[0.7rem] tabular-nums transition-colors ${
                  userStreak.atRisk
                    ? "text-[var(--text)] ring-1 ring-[var(--main)]/40"
                    : "text-[var(--main)]"
                }`}
              >
                <Flame size={12} strokeWidth={2.2} />
                <span>{userStreak.current}</span>
              </Link>
            )}
            <Link
              href="/profile"
              onMouseEnter={() => router.prefetch("/profile")}
              className={`flex items-center gap-1.5 text-xs p-1 sm:p-0 transition-colors duration-150 ${
                pathname === "/profile"
                  ? "text-[var(--main)]"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
              title={user.username}
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-[var(--sub-alt)]"
                />
              ) : (
                <User size={18} strokeWidth={2.1} />
              )}
              <span className="hidden sm:inline">{user.username}</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="sign out"
              aria-label="sign out"
              className="p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--error)] transition-colors duration-150 cursor-pointer"
            >
              <LogOut size={16} strokeWidth={2.1} />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            title="sign in"
            aria-label="sign in"
            className={navIconCls(pathname === "/login")}
          >
            <User size={18} strokeWidth={2.1} />
          </Link>
        )}
      </div>

      {showUnreadPeek && latestUnread && (
        <div
          role="status"
          aria-live="polite"
          className="flex lg:hidden order-4 w-full items-center justify-between gap-2 rounded-lg bg-[var(--bg-alt)]/80 ring-1 ring-[var(--main)]/20 px-2.5 py-1.5 text-[0.72rem] leading-none tc-stagger-1"
        >
          <button
            type="button"
            onClick={handleOpenUpdates}
            className="group flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" />
            <span className="text-[var(--text)] group-hover:text-[var(--main)] transition-colors truncate">
              {latestUnread.title.toLowerCase()}
            </span>
            {unreadCount > 1 && (
              <span className="text-[0.66rem] text-[var(--sub)] tabular-nums shrink-0">
                +{unreadCount - 1}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleDismissPeek}
            aria-label="dismiss notification preview"
            className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </header>
  );
}
