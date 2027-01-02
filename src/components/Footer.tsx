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
import { CODE_FONT_MAP } from "@/lib/fonts";
import { APP_VERSION } from "@/lib/changelog";

export function Footer() {
  const { prefs, openPalette, isTypingActive, user, setSupportOpen, setChangelogOpen, partnerThemeDefs } = useApp();
  const activeTheme = findThemeById(prefs.theme, partnerThemeDefs);
  const fontScale = prefs.fontFamily !== "custom" ? CODE_FONT_MAP[prefs.fontFamily]?.scale ?? 1 : 1;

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
        <div
          style={{ fontSize: `${Math.max(0.58, 0.76 * fontScale).toFixed(3)}rem` }}
          className="hidden sm:flex flex-col items-center gap-1.5 text-[var(--sub)] select-none"
        >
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
      <div
        style={{ fontSize: `${Math.max(0.56, 0.76 * fontScale).toFixed(3)}rem` }}
        className="flex flex-wrap items-center justify-center lg:justify-between gap-x-3 gap-y-2 text-[var(--sub)]"
      >
        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-2">
          <a
            href="mailto:contact@typer.codes"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <Mail size={14} strokeWidth={1.85} />
            <span>contact</span>
          </a>
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] cursor-pointer whitespace-nowrap"
          >
            <LifeBuoy size={14} strokeWidth={1.85} />
            <span>support</span>
          </button>
          <a
            href="https://github.com/typercodes/typercodes"
            target="_blank"
            rel="noreferrer"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <GithubIcon size={14} />
            <span>github</span>
          </a>
          <a
            href="https://discord.gg/tvscv9AXXz"
            target="_blank"
            rel="noreferrer"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <DiscordIcon size={14} />
            <span>discord</span>
          </a>
          <a
            href="https://www.tiktok.com/@typer.codes"
            target="_blank"
            rel="noreferrer"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <TikTokIcon size={14} />
            <span>tiktok</span>
          </a>
          <a
            href="https://www.instagram.com/typer.codes/"
            target="_blank"
            rel="noreferrer"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <InstagramIcon size={14} />
            <span>instagram</span>
          </a>
          <a
            href="https://x.com/typercodes"
            target="_blank"
            rel="noreferrer"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <XIcon size={13} />
            <span>x</span>
          </a>
          <Link
            href="/terms"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <FileText size={14} strokeWidth={1.85} />
            <span>terms</span>
          </Link>
          <Link
            href="/security"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <ShieldCheck size={14} strokeWidth={1.85} />
            <span>security</span>
          </Link>
          <Link
            href="/privacy"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] whitespace-nowrap"
          >
            <Lock size={14} strokeWidth={1.85} />
            <span>privacy</span>
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="tc-icon-btn gap-1.5 hover:text-[var(--main)] whitespace-nowrap"
            >
              <Shield size={14} strokeWidth={1.85} />
              <span>admin</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0 whitespace-nowrap">
          <button
            type="button"
            onClick={() => openPalette("theme")}
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] cursor-pointer"
          >
            <Palette size={14} strokeWidth={1.85} />
            <span>{prefs.themeMode === "custom" ? "custom" : (activeTheme?.name || "typer dark")}</span>
          </button>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="changelog"
            className="tc-icon-btn gap-1.5 hover:text-[var(--text)] cursor-pointer"
          >
            <GitBranch size={14} strokeWidth={1.85} />
            <span>{APP_VERSION}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
