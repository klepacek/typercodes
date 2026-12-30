"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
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
  Palette,
  Search,
  Settings,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  User,
} from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";
import { SeasonalBurst, type SeasonalBurstState } from "./SeasonalBurst";
import { NotificationPopover, type NotificationPeekItem } from "./NotificationPopover";
import { CustomTooltip } from "./ui/CustomTooltip";
import { resolveEffectiveSeason, SEASON_MAP } from "@/lib/seasons";
import { isFirstVisitSession } from "@/lib/firstVisit";
import {
  getNextStreakMilestone,
  getStreakResetCountdown,
  isStreakUrgent,
  resolveEffectiveStreak,
} from "@/lib/streaks";
import { getBrowserTzOffsetMinutes } from "@/lib/timezone";

const BELL_PEEK_DISMISSED_KEY = "typercodes:bell_peek_dismissed_id";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const lastNotifRefreshRef = useRef(0);
  const bellButtonRef = useRef<HTMLButtonElement | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const burstIdRef = useRef(0);
  const {
    user,
    setUser,
    announcements,
    userNotifications,
    refreshNotifications,
    readIds,
    markAllRead,
    drawerOpen,
    setDrawerOpen,
    openPalette,
    isTypingActive,
    siteSettings,
  } = useApp();

  const [hydrated, setHydrated] = useState(false);
  const [isFirstVisit, setIsFirstVisit] = useState(true);
  const [dismissedPeekKey, setDismissedPeekKey] = useState<string | null>(null);
  const [seasonalBurst, setSeasonalBurst] = useState<SeasonalBurstState | null>(null);
  const logoSeason = siteSettings.seasonal?.headerBadge
    ? resolveEffectiveSeason(siteSettings.seasonal)
    : "none";
  const canCelebrate = logoSeason !== "none";

  useEffect(() => {
    try {
      setDismissedPeekKey(localStorage.getItem(BELL_PEEK_DISMISSED_KEY));
    } catch {
      // ignore storage errors
    }
    setIsFirstVisit(isFirstVisitSession());
    setHydrated(true);
  }, []);

  useEffect(() => () => {
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
  }, []);

  const handleSeasonalBurst = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setSeasonalBurst({
      id: ++burstIdRef.current,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      season: logoSeason === "none" ? "christmas" : logoSeason,
    });
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setSeasonalBurst(null), 1500);
  };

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

  const latestUnread = useMemo<NotificationPeekItem | null>(() => {
    const items: NotificationPeekItem[] = [
      ...unreadPersonal.map((n) => ({
        key: `u:${n.id}`,
        source: "personal" as const,
        category: n.category || "inbox",
        title: n.title,
        message: n.message,
        tag: n.tag || n.category || "",
        createdAt: n.createdAt,
      })),
      ...unreadAnnouncements.map((a) => ({
        key: `g:${a.id}`,
        source: "announcement" as const,
        category: a.category || "announcement",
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
    !isFirstVisit &&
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

  const handleMarkAllReadFromPeek = () => {
    markAllRead();
    handleDismissPeek();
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

  const tzOffset = getBrowserTzOffsetMinutes();
  const userStreak = user
    ? resolveEffectiveStreak(
        user.streakCurrent ?? 0,
        user.streakLongest ?? 0,
        user.streakLastDay ?? "",
        new Date(),
        tzOffset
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
      data-focus-hidden={isTypingActive ? "true" : "false"}
      className={`relative z-30 pt-4 sm:pt-8 pb-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2.5 tc-chrome-fade ${
        isTypingActive ? "opacity-0 -translate-y-1.5 pointer-events-none" : "opacity-100 translate-y-0"
      }`}
    >
      {/* Left: Brand mark + wordmark */}
      <div className="order-1 relative flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div className="relative inline-flex shrink-0">
          <Link
            href="/"
            onClick={handleGoHome}
            aria-label={siteSettings.siteName || "typer.codes"}
            className="flex items-center no-focus-ring shrink-0"
          >
            <BrandLogo
              width={40}
              height={26}
              season={logoSeason}
              className="shrink-0 w-[32px] h-[21px] sm:w-[40px] sm:h-[26px]"
            />
          </Link>
          {canCelebrate && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSeasonalBurst(e);
              }}
              aria-label={`Celebrate ${logoSeason} with themed confetti`}
              title={`celebrate ${logoSeason}`}
              className={`absolute -top-2 z-10 w-6 h-5 cursor-pointer rounded-full opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--main)] ${
                ["christmas", "halloween", "new-year"].includes(logoSeason) ? "left-0" : "right-0"
              }`}
            />
          )}
        </div>
        <Link
          href="/"
          onClick={handleGoHome}
          className="font-brand text-[1.2rem] sm:text-[1.85rem] font-medium tracking-[-0.03em] leading-none text-[var(--text)] no-focus-ring shrink-0"
        >
          {siteSettings.siteName || "typer.codes"}
        </Link>
        {logoSeason !== "none" && (() => {
          const seasonDef = SEASON_MAP[logoSeason];
          const Icon =
            logoSeason === "christmas"
              ? Snowflake
              : logoSeason === "halloween"
              ? Ghost
              : logoSeason === "new-year"
              ? Sparkles
              : logoSeason === "summer"
              ? Sun
              : logoSeason === "spring"
              ? Flower2
              : Heart;
          return (
            <CustomTooltip
              heading={`${seasonDef.name} event active`}
              detail={`${seasonDef.description}. Click to browse limited seasonal themes.`}
            >
              <button
                type="button"
                onClick={() => openPalette("theme")}
                className="hidden sm:inline-flex items-center gap-1.5 ml-1 px-2 py-1 rounded-md bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 text-[0.7rem] text-[var(--text)] hover:border-[var(--sub)] transition-colors cursor-pointer leading-none"
              >
                <Icon size={12} strokeWidth={2} style={{ color: seasonDef.accent }} />
                <span>{seasonDef.badgeLabel}</span>
              </button>
            </CustomTooltip>
          );
        })()}
        <SeasonalBurst burst={seasonalBurst} />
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
      <div className="order-2 sm:order-3 sm:ml-auto flex items-center gap-1.5 sm:gap-5 shrink-0">
        <button
          type="button"
          onClick={() => openPalette("players")}
          title="find player"
          aria-label="find player"
          className="p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
        >
          <Search size={17} strokeWidth={2.1} />
        </button>
        <button
          ref={bellButtonRef}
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

        {(user?.isPartner || user?.role === "admin") && (
          <Link
            href="/theme-studio"
            title="theme studio"
            aria-label="theme studio"
            className={navIconCls(pathname.startsWith("/theme-studio"))}
          >
            <Palette size={17} strokeWidth={2.1} />
          </Link>
        )}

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
            {userStreak && userStreak.current >= 1 && (() => {
              const nextMilestone = getNextStreakMilestone(userStreak.current);
              const streakUrgent = isStreakUrgent(Boolean(userStreak.atRisk), new Date(), tzOffset);
              const detail = streakUrgent
                ? `Best ${userStreak.longest}d. At risk, ${getStreakResetCountdown(new Date(), tzOffset)} left today to keep it alive.`
                : userStreak.atRisk
                ? `Best ${userStreak.longest}d. ${userStreak.current} day streak. Type today to extend.`
                : `Best ${userStreak.longest}d. Secured today${
                    nextMilestone ? `, ${nextMilestone.remaining}d to ${nextMilestone.target}d` : ""
                  }.`;
              return (
                <CustomTooltip
                  heading={`${userStreak.current} day streak`}
                  detail={detail}
                >
                  <Link
                    href="/profile"
                    className={`hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--bg-alt)] text-[0.7rem] tabular-nums transition-colors ${
                      streakUrgent ? "text-[var(--error)]" : "text-[var(--main)]"
                    }`}
                  >
                    <Flame size={12} strokeWidth={2.2} />
                    <span>{userStreak.current}</span>
                  </Link>
                </CustomTooltip>
              );
            })()}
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

      <NotificationPopover
        open={showUnreadPeek}
        anchorRef={bellButtonRef}
        item={latestUnread}
        unreadCount={unreadCount}
        onOpenDrawer={handleOpenUpdates}
        onDismiss={handleDismissPeek}
        onMarkAllRead={handleMarkAllReadFromPeek}
      />
    </header>
  );
}
