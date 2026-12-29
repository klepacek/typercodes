"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshCw, Wrench } from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";
import { DiscordIcon } from "./SocialIcons";

export function MaintenanceGate({
  shell,
  pageContent,
}: {
  shell: React.ReactNode;
  pageContent: React.ReactNode;
}) {
  const { user, siteSettings } = useApp();
  const pathname = usePathname();

  if (!siteSettings.maintenanceMode) {
    return <>{shell}</>;
  }

  if (user?.role === "admin") {
    return (
      <>
        <div
          role="status"
          className="w-full bg-[var(--bg-alt)] border-b border-[var(--sub-alt)] px-4 py-1.5 text-center text-xs text-[var(--sub)]"
        >
          <span>maintenance mode is active. public visitors see the maintenance screen.</span>
          <Link href="/admin" className="ml-2 text-[var(--main)] hover:underline">
            manage
          </Link>
        </div>
        {shell}
      </>
    );
  }

  if (pathname === "/login") {
    return (
      <div className="flex-1 flex flex-col min-h-dvh w-full">
        <header className="w-full max-w-[1536px] mx-auto px-4 sm:px-10 lg:px-14 pt-6 pb-2 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 no-focus-ring shrink-0">
            <BrandLogo width={36} height={24} className="shrink-0" />
            <span className="font-brand text-[1.4rem] font-medium tracking-[-0.03em] leading-none text-[var(--text)]">
              {siteSettings.siteName || "typer.codes"}
            </span>
          </Link>
          <span className="text-xs text-[var(--sub)]">maintenance mode (admin sign in only)</span>
        </header>
        <main className="flex-1 flex flex-col justify-center w-full max-w-[1536px] mx-auto px-4 sm:px-10 lg:px-14">
          {pageContent}
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-dvh px-4 py-14">
      <div className="max-w-md w-full rounded-2xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/60 p-7 sm:p-8 flex flex-col items-center text-center gap-5">
        <div className="flex items-center gap-2.5">
          <BrandLogo width={38} height={25} className="shrink-0" />
          <span className="font-brand text-xl font-medium tracking-[-0.03em] leading-none text-[var(--text)]">
            {siteSettings.siteName || "typer.codes"}
          </span>
        </div>

        <div className="w-12 h-12 rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/50 flex items-center justify-center text-[var(--main)]">
          <Wrench size={22} />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-medium text-[var(--text)] tracking-[-0.01em]">
            under maintenance
          </h1>
          <p className="text-xs text-[var(--sub)] leading-relaxed max-w-xs mx-auto">
            we are pushing an update to typer.codes right now. check back in a few minutes or watch status updates in discord.
          </p>
        </div>

        <div className="w-full grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="tc-btn-primary text-xs px-4 py-2.5 w-full"
          >
            <RefreshCw size={13} />
            <span>check status</span>
          </button>
          <a
            href="https://discord.gg/tvscv9AXXz"
            target="_blank"
            rel="noreferrer"
            className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)]/60 text-xs px-4 py-2.5 w-full"
          >
            <DiscordIcon size={13} />
            <span>discord</span>
          </a>
        </div>

        <div className="w-full pt-4 border-t border-[var(--sub-alt)]/40">
          <Link
            href="/login?next=/admin"
            className="text-xs text-[var(--sub)] hover:text-[var(--text)] transition-colors"
          >
            admin sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
