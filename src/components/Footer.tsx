"use client";

import Link from "next/link";
import {
  Code2,
  Crown,
  GitBranch,
  Info,
  Palette,
  Settings,
  Shield,
} from "lucide-react";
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
          <span>- command line</span>
        </div>
      </div>

      {/* Bottom meta row */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-[0.74rem] text-[var(--sub)]">
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://github.com/klepacek/typercodes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors"
          >
            <Code2 size={13} />
            <span>github</span>
          </a>
          <Link
            href="/leaderboard"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors"
          >
            <Crown size={13} />
            <span>leaderboard</span>
          </Link>
          <Link
            href="/about"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors"
          >
            <Info size={13} />
            <span>about</span>
          </Link>
          <Link
            href="/settings"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors"
          >
            <Settings size={13} />
            <span>settings</span>
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 hover:text-[var(--main)] transition-colors"
            >
              <Shield size={13} />
              <span>admin</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => openPalette("theme")}
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <Palette size={13} />
            <span>{activeTheme?.name || "serika dark"}</span>
          </button>
          <span className="flex items-center gap-1">
            <GitBranch size={12} />
            <span>v1.0.0</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
