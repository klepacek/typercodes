"use client";

import Link from "next/link";
import { useApp } from "./AppContext";
import { THEME_MAP } from "@/lib/themes";

export function Footer() {
  const { prefs, openPalette, isTypingActive, user } = useApp();
  const activeTheme = THEME_MAP[prefs.theme];

  return (
    <footer
      className={`pt-6 pb-6 flex flex-col gap-5 transition-opacity duration-200 ${
        isTypingActive ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Centered shortcut legend */}
      <div className="flex flex-col items-center gap-1.5 text-[0.72rem] text-[var(--sub)] select-none">
        <div className="flex items-center gap-2">
          <span className="tc-kbd">tab</span>
          <span>+</span>
          <span className="tc-kbd">enter</span>
          <span>- restart test</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="tc-kbd">esc</span>
          <span>or</span>
          <span className="tc-kbd">cmd+k</span>
          <span>- command menu</span>
        </div>
      </div>

      {/* Bottom text links */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-[0.75rem] text-[var(--sub)]">
        <div className="flex flex-wrap items-center gap-5">
          <a
            href="https://github.com/klepacek/typercodes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--text)] transition-colors duration-150"
          >
            github
          </a>
          <Link href="/leaderboard" className="hover:text-[var(--text)] transition-colors duration-150">
            leaderboard
          </Link>
          <Link href="/about" className="hover:text-[var(--text)] transition-colors duration-150">
            about
          </Link>
          <Link href="/settings" className="hover:text-[var(--text)] transition-colors duration-150">
            settings
          </Link>
          {user?.role === "admin" && (
            <Link href="/admin" className="hover:text-[var(--main)] transition-colors duration-150">
              admin
            </Link>
          )}
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => openPalette("theme")}
            className="hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            theme: <span className="text-[var(--text)]">{activeTheme?.name || "carbon dark"}</span>
          </button>
          <span>v1.1.0</span>
        </div>
      </div>
    </footer>
  );
}
