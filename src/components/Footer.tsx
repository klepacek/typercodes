"use client";

import Link from "next/link";
import {
  Crown,
  FileText,
  GitBranch,
  Info,
  LifeBuoy,
  Lock,
  Mail,
  Palette,
  Settings,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppContext";
import { GithubIcon } from "./GithubIcon";
import { InstagramIcon, TikTokIcon } from "./SocialIcons";
import { THEME_MAP } from "@/lib/themes";
import { APP_VERSION } from "@/lib/changelog";

export function Footer() {
  const { prefs, openPalette, isTypingActive, user, setSupportOpen, setChangelogOpen } = useApp();
  const activeTheme = THEME_MAP[prefs.theme];

  return (
    <footer
      aria-hidden={isTypingActive}
      className={`mt-auto shrink-0 pt-4 pb-5 sm:pt-6 sm:pb-6 flex flex-col gap-4 sm:gap-5 tc-chrome-fade ${
        isTypingActive ? "opacity-0 translate-y-1 pointer-events-none" : "opacity-100 translate-y-0"
      }`}
    >
      {/* Centered shortcut legend (desktop only) */}
      <div className="hidden sm:flex flex-col items-center gap-1.5 text-[0.72rem] text-[var(--sub)] select-none">
        <div className="flex items-center gap-2">
          <span className="tc-kbd">tab + enter</span>
          <span>- restart test</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="tc-kbd">esc</span>
          <span>- command line</span>
        </div>
      </div>

      {/* Bottom icon + label row */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 sm:gap-4 text-[0.74rem] text-[var(--sub)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:gap-5">
          <a
            href="mailto:vojtechklep@gmail.com"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Mail size={13} />
            <span>contact</span>
          </a>
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <LifeBuoy size={13} />
            <span>support</span>
          </button>
          <a
            href="https://github.com/klepacek/typercodes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <GithubIcon size={13} />
            <span>github</span>
          </a>
          <a
            href="https://www.tiktok.com/@typer.codes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <TikTokIcon size={13} />
            <span>tiktok</span>
          </a>
          <a
            href="https://www.instagram.com/typer.codes/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <InstagramIcon size={13} />
            <span>instagram</span>
          </a>
          <Link
            href="/leaderboard"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Crown size={13} />
            <span>leaderboard</span>
          </Link>
          <Link
            href="/about"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Info size={13} />
            <span>about</span>
          </Link>
          <Link
            href="/settings"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Settings size={13} />
            <span>settings</span>
          </Link>
          <Link
            href="/terms"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <FileText size={13} />
            <span>terms</span>
          </Link>
          <Link
            href="/security"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <ShieldCheck size={13} />
            <span>security</span>
          </Link>
          <Link
            href="/privacy"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Lock size={13} />
            <span>privacy</span>
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 hover:text-[var(--main)] transition-colors duration-150"
            >
              <Shield size={13} />
              <span>admin</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => openPalette("theme")}
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <Palette size={13} />
            <span>{activeTheme?.name || "serika dark"}</span>
          </button>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="changelog"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <GitBranch size={12} />
            <span>{APP_VERSION}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
