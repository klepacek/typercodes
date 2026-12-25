"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Crown,
  Info,
  Keyboard,
  LogOut,
  Settings,
  Shield,
  Swords,
  User,
} from "lucide-react";
import { useApp } from "./AppContext";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    setUser,
    announcements,
    readIds,
    setDrawerOpen,
    markAllRead,
    isTypingActive,
    siteSettings,
  } = useApp();

  const unreadCount = announcements.filter(
    (a) => a.isActive && (a.placement === "inbox" || a.placement === "both") && !readIds.includes(a.id)
  ).length;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    if (pathname === "/admin" || pathname === "/profile") {
      router.push("/");
    }
    router.refresh();
  };

  const navIconCls = (active: boolean) =>
    `p-1 transition-colors duration-150 ${
      active
        ? "text-[var(--main)]"
        : "text-[var(--sub)] hover:text-[var(--text)]"
    }`;

  return (
    <header
      aria-hidden={isTypingActive}
      className={`pt-8 pb-2 flex items-center justify-between gap-4 transition-opacity duration-200 ${
        isTypingActive ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Left: Brand mark + wordmark + 4 Monkeytype-style icon links */}
      <div className="flex items-center gap-6">
        <Link href="/" className="flex items-center gap-2.5 group no-focus-ring">
          <svg
            width="36"
            height="26"
            viewBox="0 0 36 26"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.25"
              y="1.25"
              width="33.5"
              height="23.5"
              rx="5.5"
              stroke="var(--main)"
              strokeWidth="2.1"
            />
            <path
              d="M9.5 9L14.5 13L9.5 17"
              stroke="var(--main)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18 17H26"
              stroke="var(--main)"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
          <div className="flex flex-col leading-none">
            <span className="text-[0.64rem] text-[var(--sub)] tracking-tight mb-0.5 pl-0.5">
              {siteSettings.tagline || "code fast"}
            </span>
            <span className="font-brand text-[1.75rem] sm:text-[1.85rem] font-medium tracking-[-0.03em] text-[var(--text)]">
              {siteSettings.siteName || "typer.codes"}
            </span>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="flex items-center gap-4 sm:gap-5 pt-2.5">
          <Link href="/" className={navIconCls(pathname === "/")} title="test" aria-label="test">
            <Keyboard size={18} strokeWidth={2.1} />
          </Link>
          <Link
            href="/leaderboard"
            className={navIconCls(pathname === "/leaderboard")}
            title="leaderboard"
            aria-label="leaderboard"
          >
            <Crown size={18} strokeWidth={2.1} />
          </Link>
          <Link
            href="/race"
            className={navIconCls(pathname.startsWith("/race"))}
            title="live race"
            aria-label="live race"
          >
            <Swords size={17} strokeWidth={2.1} />
          </Link>
          <Link
            href="/about"
            className={navIconCls(pathname === "/about")}
            title="about"
            aria-label="about"
          >
            <Info size={18} strokeWidth={2.1} />
          </Link>
          <Link
            href="/settings"
            className={navIconCls(pathname === "/settings")}
            title="settings"
            aria-label="settings"
          >
            <Settings size={18} strokeWidth={2.1} />
          </Link>
        </nav>
      </div>

      {/* Right: Bell + optional Admin + User */}
      <div className="flex items-center gap-4 sm:gap-5 pt-2.5">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(true);
            markAllRead();
          }}
          title="announcements"
          aria-label="announcements"
          className="relative p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
        >
          <Bell size={18} strokeWidth={2.1} />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[var(--main)]" />
          )}
        </button>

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
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className={`flex items-center gap-1.5 text-xs transition-colors duration-150 ${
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
              className="p-1 text-[var(--sub)] hover:text-[var(--error)] transition-colors duration-150 cursor-pointer"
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
    </header>
  );
}
