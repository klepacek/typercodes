"use client";

import Link from "next/link";
import {
  FileText,
  GitBranch,
  LifeBuoy,
  Lock,
  Mail,
  Palette,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppContext";
import { GithubIcon } from "./GithubIcon";
import { DiscordIcon, InstagramIcon, TikTokIcon, XIcon } from "./SocialIcons";
import { findThemeById } from "@/lib/themes";
import { APP_VERSION } from "@/lib/changelog";

export function Footer() {
  const { prefs, openPalette, isTypingActive, user, setSupportOpen, setChangelogOpen, partnerThemeDefs } = useApp();
  const activeTheme = findThemeById(prefs.theme, partnerThemeDefs);

  return (
    <footer
      aria-hidden={isTypingActive}
      data-focus-hidden={isTypingActive ? "true" : "false"}
      className={`mt-auto shrink-0 pt-4 pb-5 sm:pt-6 sm:pb-6 flex flex-col gap-4 sm:gap-5 tc-chrome-fade ${
        isTypingActive ? "opacity-0 translate-y-1.5 pointer-events-none" : "opacity-100 translate-y-0"
      }`}
    >
      {/* Centered shortcut legend (desktop only) */}
      {prefs.showKeyTips !== false && (
        <div className="hidden sm:flex flex-col items-center gap-1.5 text-[0.76rem] text-[var(--sub)] select-none">
          <div className="flex items-center gap-2">
            <span className="tc-kbd">tab + enter</span>
            <span>- restart test</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="tc-kbd">esc</span>
            <span>- command line</span>
          </div>
        </div>
      )}

      {/* Bottom icon + label row */}
      <div className="flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-2 sm:gap-4 text-[0.72rem] sm:text-[0.8rem] text-[var(--sub)]">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-2 sm:gap-5">
          <a
            href="mailto:vojtechklep@gmail.com"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Mail size={14} />
            <span>contact</span>
          </a>
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <LifeBuoy size={14} />
            <span>support</span>
          </button>
          <a
            href="https://github.com/klepacek/typercodes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <GithubIcon size={14} />
            <span>github</span>
          </a>
          <a
            href="https://discord.gg/tvscv9AXXz"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <DiscordIcon size={14} />
            <span>discord</span>
          </a>
          <a
            href="https://www.tiktok.com/@typer.codes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <TikTokIcon size={14} />
            <span>tiktok</span>
          </a>
          <a
            href="https://www.instagram.com/typer.codes/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <InstagramIcon size={14} />
            <span>instagram</span>
          </a>
          <a
            href="https://x.com/typercodes"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <XIcon size={13} />
            <span>x</span>
          </a>
          <Link
            href="/terms"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <FileText size={14} />
            <span>terms</span>
          </Link>
          <Link
            href="/security"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <ShieldCheck size={14} />
            <span>security</span>
          </Link>
          <Link
            href="/privacy"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150"
          >
            <Lock size={14} />
            <span>privacy</span>
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 hover:text-[var(--main)] transition-colors duration-150"
            >
              <Shield size={14} />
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
            <Palette size={14} />
            <span>{prefs.themeMode === "custom" ? "custom" : (activeTheme?.name || "typer dark")}</span>
          </button>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="changelog"
            className="flex items-center gap-1.5 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <GitBranch size={13} />
            <span>{APP_VERSION}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
