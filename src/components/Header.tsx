"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

  const navLinkCls = (active: boolean) =>
    `relative px-1.5 py-1 text-[0.8rem] transition-colors duration-150 ${
      active
        ? "text-[var(--main)]"
        : "text-[var(--sub)] hover:text-[var(--text)]"
    }`;

  return (
    <header className="pt-7 pb-4 flex flex-wrap items-center justify-between gap-4">
      {/* Left: Brand (stays ghosted in focus mode) + clear text navigation */}
      <div className="flex flex-wrap items-center gap-6 sm:gap-8">
        <Link href="/" className="flex items-center gap-2.5 group no-focus-ring">
          <svg
            width="30"
            height="24"
            viewBox="0 0 34 28"
            fill="none"
            aria-hidden="true"
            className={`shrink-0 transition-all duration-200 ${
              isTypingActive ? "opacity-55" : "opacity-100 group-hover:scale-[1.04]"
            }`}
          >
            <rect
              x="1.25"
              y="1.25"
              width="31.5"
              height="25.5"
              rx="6"
              stroke={isTypingActive ? "var(--sub)" : "var(--main)"}
              strokeWidth="2.2"
              className="transition-colors duration-200"
            />
            <path
              d="M9.5 10L14.5 14L9.5 18"
              stroke={isTypingActive ? "var(--sub)" : "var(--main)"}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-colors duration-200"
            />
            <path
              d="M17.5 18H24"
              stroke={isTypingActive ? "var(--sub)" : "var(--main)"}
              strokeWidth="2.2"
              strokeLinecap="round"
              className="transition-colors duration-200"
            />
          </svg>
          <div className="flex flex-col leading-none">
            <span
              className={`text-[0.62rem] text-[var(--sub)] tracking-tight mb-0.5 pl-0.5 transition-opacity duration-200 ${
                isTypingActive ? "opacity-0" : "opacity-100"
              }`}
            >
              {siteSettings.tagline || "code fast"}
            </span>
            <span
              className={`font-brand text-[1.45rem] sm:text-[1.6rem] font-medium tracking-[-0.03em] transition-colors duration-200 ${
                isTypingActive ? "text-[var(--sub)] opacity-55" : "text-[var(--text)]"
              }`}
            >
              {siteSettings.siteName || "typer.codes"}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Main navigation"
          className={`flex items-center gap-3 sm:gap-4 pt-2 transition-opacity duration-200 ${
            isTypingActive ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          {[
            { href: "/", label: "test" },
            { href: "/leaderboard", label: "leaderboard" },
            { href: "/about", label: "about" },
            { href: "/settings", label: "settings" },
          ].map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={navLinkCls(active)}>
                <span>{item.label}</span>
                {active && (
                  <span className="absolute left-1.5 right-1.5 -bottom-0.5 h-[1.5px] rounded-full bg-[var(--main)] transition-all duration-150" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right: Clear text actions */}
      <div
        className={`flex items-center gap-4 pt-2 text-[0.8rem] transition-opacity duration-200 ${
          isTypingActive ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(true);
            markAllRead();
          }}
          className="relative text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer flex items-center gap-1.5"
        >
          <span>updates</span>
          {unreadCount > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--main)]" aria-label={`${unreadCount} unread`} />
          )}
        </button>

        {user?.role === "admin" && (
          <Link
            href="/admin"
            className={navLinkCls(pathname.startsWith("/admin"))}
          >
            admin
          </Link>
        )}

        {user ? (
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className={navLinkCls(pathname === "/profile")}
            >
              {user.username}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="text-[var(--sub)] hover:text-[var(--error)] transition-colors duration-150 cursor-pointer"
            >
              sign out
            </button>
          </div>
        ) : (
          <Link href="/login" className={navLinkCls(pathname === "/login")}>
            sign in
          </Link>
        )}
      </div>
    </header>
  );
}
