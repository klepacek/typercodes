"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useApp } from "./AppContext";
import type { AnnouncementVariant } from "@/lib/types";

function variantStyle(variant: AnnouncementVariant): { bg: string; fg: string } {
  switch (variant) {
    case "info":
      return { bg: "#3b82f6", fg: "#0f172a" };
    case "warning":
      return { bg: "#ca4754", fg: "#fdf6f6" };
    case "release":
      return { bg: "#5fa886", fg: "#0e1e17" };
    case "accent":
    default:
      return { bg: "var(--main)", fg: "var(--bg-alt)" };
  }
}

export function AnnouncementBanner() {
  const { announcements, bannerEnabled, dismissedIds, dismissAnnouncement, isTypingActive } = useApp();
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  if (!bannerEnabled) return null;

  const active = announcements.find(
    (a) =>
      a.isActive &&
      (a.placement === "banner" || a.placement === "both") &&
      !dismissedIds.includes(a.id)
  );

  if (!active) return null;

  const style = variantStyle(active.variant);
  const isExternal = active.linkUrl?.startsWith("http");
  const isDismissing = dismissingId === active.id;

  const handleDismiss = () => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      dismissAnnouncement(active.id);
      return;
    }
    setDismissingId(active.id);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      dismissAnnouncement(active.id);
      setDismissingId(null);
      timerRef.current = null;
    }, 200);
  };

  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] tc-banner-in"
      style={{
        gridTemplateRows: isDismissing ? "0fr" : "1fr",
        opacity: isDismissing ? 0 : 1,
      }}
    >
      <div className="overflow-hidden">
        <div
          role="status"
          aria-hidden={isTypingActive}
          style={{ backgroundColor: style.bg, color: style.fg }}
          className={`w-full py-2 px-4 text-center text-[0.82rem] font-medium relative tc-chrome-fade ${
            isTypingActive ? "opacity-0 -translate-y-1 pointer-events-none" : "opacity-100 translate-y-0"
          }`}
        >
          <div className="max-w-[1536px] mx-auto pr-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            {active.tag && (
              <span className="text-[0.68rem] px-1.5 py-0.5 rounded bg-black/15 font-medium leading-none">
                {active.tag}
              </span>
            )}
            <span className="font-semibold">{active.title}:</span>
            <span className="opacity-90">{active.message}</span>
            {active.linkUrl && active.linkText && (
              isExternal ? (
                <a
                  href={active.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 font-semibold hover:opacity-75 transition-opacity"
                >
                  {active.linkText}
                </a>
              ) : (
                <Link
                  href={active.linkUrl}
                  className="underline underline-offset-2 font-semibold hover:opacity-75 transition-opacity"
                >
                  {active.linkText}
                </Link>
              )
            )}
          </div>
          {active.dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss announcement"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded opacity-80 hover:opacity-100 cursor-pointer transition-opacity"
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
