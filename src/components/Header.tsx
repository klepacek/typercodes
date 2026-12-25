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
    `p-1.5 rounded transition-colors ${
      active
        ? "text-[var(--main)]"
        : "text-[var(--sub)] hover:text-[var(--text)]"
    }`;

  return (
    <header
      className={`pt-7 pb-4 flex items-center justify-between gap-4 transition-opacity duration-200 ${
        isTypingActive ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Left: Brand + compact icon navigation */}
      <div className="flex items-center gap-5 sm:gap-7">
        <Link href="/" className="flex items-center gap-2.5 group no-focus-ring">
          {/* Custom minimal keycap/prompt mark */}
          <svg
            width="34"
            height="28"
            viewBox="0 0 34 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.25"
              y="1.25"
              width="31.5"
              height="25.5"
              rx="6"
              stroke="var(--main)"
              strokeWidth="2.2"
            />
            <path
              d="M9.5 10L14.5 14L9.5 18"
              stroke="var(--main)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M17.5 18H24"
              stroke="var(--main)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <div className="flex flex-col leading-none">
            <span className="text-[0.62rem] text-[var(--sub)] tracking-tight mb-0.5 pl-0.5">
              {siteSettings.tagline || "code fast"}
            </span>
            <span className="font-brand text-[1.55rem] sm:text-[1.7rem] font-medium tracking-[-0.03em] text-[var(--text)] group-hover:text-[var(--text)]">
              {siteSettings.siteName || "typer.codes"}
            </span>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2 pt-2">
          <Link href="/" className={navIconCls(pathname === "/")} title="Start typing test">
            <Keyboard size={18} strokeWidth={2} />
          </Link>
          <Link
            href="/leaderboard"
            className={navIconCls(pathname === "/leaderboard")}
            title="Leaderboards"
          >
            <Crown size={18} strokeWidth={2} />
          </Link>
          <Link href="/about" className={navIconCls(pathname === "/about")} title="About">
            <Info size={18} strokeWidth={2} />
          </Link>
          <Link
            href="/settings"
            className={navIconCls(pathname === "/settings")}
            title="Settings"
          >
            <Settings size={18} strokeWidth={2} />
          </Link>
        </nav>
      </div>

      {/* Right: Notifications, optional Admin link, Account */}
      <div className="flex items-center gap-2 sm:gap-3 pt-2">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(true);
            markAllRead();
          }}
          title="Announcements"
          aria-label="Open announcements"
          className="relative p-1.5 rounded text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
        >
          <Bell size={18} strokeWidth={2} />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--main)]" />
          )}
        </button>

        {user?.role === "admin" && (
          <Link
            href="/admin"
            title="Admin panel"
            className={`${navIconCls(pathname.startsWith("/admin"))} flex items-center gap-1.5 text-xs`}
          >
            <Shield size={17} strokeWidth={2} />
            <span className="hidden md:inline">admin</span>
          </Link>
        )}

        {user ? (
          <div className="flex items-center gap-2">
            <Link
              href="/profile"
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors ${
                pathname === "/profile"
                  ? "text-[var(--main)]"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
              title={`Profile (${user.username})`}
            >
              <User size={16} strokeWidth={2} />
              <span className="hidden sm:inline">{user.username}</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded text-[var(--sub)] hover:text-[var(--error)] transition-colors cursor-pointer"
            >
              <LogOut size={16} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            title="Sign in or register"
            aria-label="Sign in or register"
            className={navIconCls(pathname === "/login")}
          >
            <User size={18} strokeWidth={2} />
          </Link>
        )}
      </div>
    </header>
  );
}
