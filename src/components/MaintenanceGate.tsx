"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wrench } from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";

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
          <span>maintenance mode is active — public visitors see the maintenance screen</span>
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
          <span className="text-xs text-[var(--sub)]">maintenance mode — admin sign-in only</span>
        </header>
        <main className="flex-1 flex flex-col justify-center w-full max-w-[1536px] mx-auto px-4 sm:px-10 lg:px-14">
          {pageContent}
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-dvh px-6 py-16 text-center gap-4">
      <div className="flex items-center gap-3">
        <BrandLogo width={44} height={29} className="shrink-0" />
        <span className="font-brand text-2xl font-medium tracking-[-0.03em] leading-none text-[var(--text)]">
          {siteSettings.siteName || "typer.codes"}
        </span>
      </div>
      <Wrench size={26} className="text-[var(--main)] mt-2" />
      <h1 className="text-lg font-medium text-[var(--text)]">under maintenance</h1>
      <p className="max-w-sm text-xs text-[var(--sub)] leading-relaxed">
        typer.codes is getting an update right now. check back in a few minutes.
      </p>
      <Link
        href="/login?next=/admin"
        className="mt-4 text-xs text-[var(--sub)] hover:text-[var(--text)] transition-colors"
      >
        admin sign in
      </Link>
    </div>
  );
}
