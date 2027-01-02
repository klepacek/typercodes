"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Crown,
  Flame,
  Globe,
  Info,
  Keyboard,
  LogOut,
  Palette,
  Search,
  Settings,
  Shield,
  Swords,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";
import { SeasonalBurst, type SeasonalBurstState } from "./SeasonalBurst";
import { NotificationPopover, type NotificationPeekItem } from "./NotificationPopover";
import { CustomTooltip } from "./ui/CustomTooltip";
import { resolveEffectiveSeason } from "@/lib/seasons";
import { isFirstVisitSession } from "@/lib/firstVisit";
import {
  getNextStreakMilestone,
  getStreakResetCountdown,
  isStreakUrgent,
  resolveEffectiveStreak,
} from "@/lib/streaks";
import { getLevelProgress } from "@/lib/xp";
import { getBrowserTzOffsetMinutes } from "@/lib/timezone";

const BELL_PEEK_DISMISSED_KEY = "typercodes:bell_peek_dismissed_id";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const lastNotifRefreshRef = useRef(0);
  const bellButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const profileHoverTimerRef = useRef<number | null>(null);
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
    isResultScreenOpen,
    siteSettings,
    xpGainToast,
  } = useApp();

  const [xpBarReady, setXpBarReady] = useState(false);
  useEffect(() => {
    if (!xpGainToast) {
      setXpBarReady(false);
      return;
    }
    setXpBarReady(false);
    const id = window.requestAnimationFrame(() => {
      setXpBarReady(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [xpGainToast?.seq]);

  const [hydrated, setHydrated] = useState(false);
  const [isFirstVisit, setIsFirstVisit] = useState(true);
  const [dismissedPeekKey, setDismissedPeekKey] = useState<string | null>(null);
  const [seasonalBurst, setSeasonalBurst] = useState<SeasonalBurstState | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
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
    if (profileHoverTimerRef.current !== null) window.clearTimeout(profileHoverTimerRef.current);
  }, []);

  useEffect(() => {
    setProfileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Node;
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  const openProfileMenu = () => {
    if (profileHoverTimerRef.current !== null) {
      window.clearTimeout(profileHoverTimerRef.current);
      profileHoverTimerRef.current = null;
    }
    setProfileMenuOpen(true);
  };

  const scheduleCloseProfileMenu = () => {
    if (profileHoverTimerRef.current !== null) {
      window.clearTimeout(profileHoverTimerRef.current);
    }
    profileHoverTimerRef.current = window.setTimeout(() => {
      setProfileMenuOpen(false);
      profileHoverTimerRef.current = null;
    }, 150);
  };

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

  const isRunUnlockNotif =
    latestUnread?.source === "personal" &&
    ["rank up", "achievement", "streak", "rank #1"].includes(
      (latestUnread.tag || "").toLowerCase()
    );

  const showUnreadPeek =
    hydrated &&
    !isFirstVisit &&
    !isTypingActive &&
    !isResultScreenOpen &&
    !xpGainToast &&
    !pathname.startsWith("/r/") &&
    !drawerOpen &&
    !isRunUnlockNotif &&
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
    `tc-icon-btn p-1.5 sm:p-1 ${
      active
        ? "text-[var(--main)]"
        : "text-[var(--sub)] hover:text-[var(--text)]"
    }`;

  return (
    <header className="relative z-30 pt-5 sm:pt-8 pb-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2.5">
      {/* Left: Brand mark + wordmark (dims cleanly during active typing instead of vanishing) */}
      <div
        className={`order-1 relative flex items-center gap-2 sm:gap-2.5 shrink-0 transition-opacity duration-200 ${
          isTypingActive ? "opacity-30 grayscale-[35%] pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="relative inline-flex shrink-0">
          <Link
            href="/"
            onClick={handleGoHome}
            aria-label={siteSettings.siteName || "typer.codes"}
            className="flex items-center no-focus-ring shrink-0"
          >
            <BrandLogo
              width={44}
              height={28}
              season={logoSeason}
              className="shrink-0 w-[34px] h-[22px] sm:w-[44px] sm:h-[28px]"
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
          className="font-brand text-[1.35rem] sm:text-[2rem] font-medium tracking-[-0.025em] leading-none text-[var(--text)] no-focus-ring shrink-0"
        >
          {siteSettings.siteName || "typer.codes"}
        </Link>
        <SeasonalBurst burst={seasonalBurst} />
      </div>

      {/* Main nav: full-width compact pill bar on mobile, inline beside brand on desktop */}
      <nav
        aria-label="Main navigation"
        aria-hidden={isTypingActive}
        data-focus-hidden={isTypingActive ? "true" : "false"}
        className={`order-3 sm:order-2 w-full sm:w-auto flex items-center justify-around sm:justify-start gap-3 sm:gap-6 bg-[var(--bg-alt)]/70 sm:bg-transparent rounded-lg px-2 py-1.5 sm:p-0 sm:ml-6 tc-chrome-fade ${
          isTypingActive ? "opacity-0 -translate-y-1 pointer-events-none" : "opacity-100 translate-y-0"
        }`}
      >
        <Link
          href="/"
          onClick={handleGoHome}
          onMouseEnter={() => router.prefetch("/")}
          className={navIconCls(pathname === "/" || pathname.startsWith("/r/"))}
          title="test"
          aria-label="test"
        >
          <Keyboard size={19} strokeWidth={1.85} />
        </Link>
        <Link
          href="/leaderboard"
          onMouseEnter={() => router.prefetch("/leaderboard")}
          className={navIconCls(pathname === "/leaderboard")}
          title="leaderboard"
          aria-label="leaderboard"
        >
          <Crown size={19} strokeWidth={1.85} />
        </Link>
        <Link
          href="/race"
          onMouseEnter={() => router.prefetch("/race")}
          className={navIconCls(pathname.startsWith("/race"))}
          title="live race"
          aria-label="live race"
        >
          <Swords size={19} strokeWidth={1.85} />
        </Link>
        <Link
          href="/about"
          onMouseEnter={() => router.prefetch("/about")}
          className={navIconCls(pathname === "/about")}
          title="about"
          aria-label="about"
        >
          <Info size={19} strokeWidth={1.85} />
        </Link>
        <Link
          href="/settings"
          onMouseEnter={() => router.prefetch("/settings")}
          className={navIconCls(pathname === "/settings")}
          title="settings"
          aria-label="settings"
        >
          <Settings size={19} strokeWidth={1.85} />
        </Link>
      </nav>

      {/* Right: Search + Bell + optional Admin + User */}
      <div
        aria-hidden={isTypingActive}
        data-focus-hidden={isTypingActive ? "true" : "false"}
        className={`order-2 sm:order-3 sm:ml-auto flex items-center gap-2 sm:gap-5 shrink-0 tc-chrome-fade ${
          isTypingActive ? "opacity-0 -translate-y-1 pointer-events-none" : "opacity-100 translate-y-0"
        }`}
      >
        <button
          type="button"
          onClick={() => openPalette("players")}
          title="find player"
          aria-label="find player"
          className="tc-icon-btn p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
        >
          <Search size={19} strokeWidth={1.85} />
        </button>
        <button
          ref={bellButtonRef}
          type="button"
          onClick={handleOpenUpdates}
          title="updates"
          aria-label="updates"
          className="tc-icon-btn relative p-1.5 sm:p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
        >
          <Bell size={19} strokeWidth={1.85} />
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
            <Palette size={19} strokeWidth={1.85} />
          </Link>
        )}

        {user?.role === "admin" && (
          <Link
            href="/admin"
            title="admin panel"
            aria-label="admin panel"
            className={navIconCls(pathname.startsWith("/admin"))}
          >
            <Shield size={19} strokeWidth={1.85} />
          </Link>
        )}

        {user ? (
          <div className="relative flex items-center gap-2 sm:gap-3">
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
            <div
              ref={profileMenuRef}
              className="relative"
              onMouseEnter={openProfileMenu}
              onMouseLeave={scheduleCloseProfileMenu}
            >
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                className={`tc-icon-btn gap-2 text-xs sm:text-[0.84rem] px-2 py-1.5 rounded-lg cursor-pointer ${
                  pathname === "/profile" || pathname.startsWith("/u/") || pathname === "/friends" || profileMenuOpen
                    ? "text-[var(--main)] bg-[var(--bg-alt)]/80"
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
                  <User size={19} strokeWidth={1.85} />
                )}
                <span className="hidden sm:inline font-medium">{user.username}</span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-[var(--sub-alt)] text-[var(--text)] text-[0.72rem] font-medium leading-none tabular-nums">
                  {getLevelProgress(user.xp ?? 0).level}
                </span>
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-[calc(100%+6px)] min-w-[210px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] py-1.5 z-50 tc-popover-in"
                >
                  <Link
                    role="menuitem"
                    href="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    onMouseEnter={() => router.prefetch("/profile")}
                    className="flex items-center gap-3 px-4 py-2.5 text-[0.84rem] text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors"
                  >
                    <TrendingUp size={15} strokeWidth={1.85} className="text-[var(--sub)] shrink-0" />
                    <span>User stats</span>
                  </Link>
                  <Link
                    role="menuitem"
                    href="/friends"
                    onClick={() => setProfileMenuOpen(false)}
                    onMouseEnter={() => router.prefetch("/friends")}
                    className="flex items-center gap-3 px-4 py-2.5 text-[0.84rem] text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors"
                  >
                    <Users size={15} strokeWidth={1.85} className="text-[var(--sub)] shrink-0" />
                    <span>Friends</span>
                  </Link>
                  <Link
                    role="menuitem"
                    href={`/u/${encodeURIComponent(user.username)}`}
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-[0.84rem] text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors"
                  >
                    <Globe size={15} strokeWidth={1.85} className="text-[var(--sub)] shrink-0" />
                    <span>Public profile</span>
                  </Link>
                  <Link
                    role="menuitem"
                    href="/settings#account"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-[0.84rem] text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors"
                  >
                    <Settings size={15} strokeWidth={1.85} className="text-[var(--sub)] shrink-0" />
                    <span>Account settings</span>
                  </Link>
                  <div className="my-1 border-t border-[var(--bg)]" />
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-[0.84rem] text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--error)] transition-colors cursor-pointer text-left"
                  >
                    <LogOut size={15} strokeWidth={1.85} className="text-[var(--sub)] shrink-0" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>

            {xpGainToast && isResultScreenOpen && !isTypingActive && (() => {
              const prevProg = getLevelProgress(xpGainToast.prevXp);
              const nextProg = getLevelProgress(xpGainToast.nextXp);
              const leveledUp = nextProg.level > prevProg.level;
              const startRatio = leveledUp ? 0 : prevProg.progressRatio;
              const targetRatio = nextProg.progressRatio;
              return (
                <div
                  key={xpGainToast.seq}
                  aria-live="polite"
                  className="hidden sm:flex flex-col gap-2 absolute right-0 top-[calc(100%+10px)] w-52 pointer-events-none z-40 rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/60 px-3 py-2 tc-popover-in"
                >
                  <div className="h-[3px] w-full rounded-full bg-[var(--sub-alt)] overflow-hidden">
                    <div
                      className="h-full w-full origin-left bg-[var(--main)] transition-transform duration-700 ease-[var(--ease-out-expo)]"
                      style={{
                        transform: `scaleX(${xpBarReady ? targetRatio : startRatio})`,
                      }}
                    />
                  </div>
                  <div className="flex items-baseline justify-end gap-2 leading-none tabular-nums">
                    {leveledUp && (
                      <span className="text-[0.72rem] font-medium text-[var(--main)]">
                        level {nextProg.level}
                      </span>
                    )}
                    <span className="text-[1.05rem] font-medium text-[var(--text)]">
                      +{xpGainToast.total}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 text-[0.72rem] leading-tight tabular-nums">
                    {xpGainToast.breakdown.map((item) => (
                      <div key={item.label} className="flex items-center justify-between gap-3">
                        <span className="text-[var(--sub)]">{item.label}</span>
                        <span className={item.amount >= 0 ? "text-[var(--text)]" : "text-[var(--error)]"}>
                          {item.amount >= 0 ? `+${item.amount}` : item.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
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
