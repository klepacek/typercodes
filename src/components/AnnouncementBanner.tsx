"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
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
  const { announcements, bannerEnabled, dismissedIds, dismissAnnouncement, isTypingActive, clientHydrated } = useApp();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const timerRef = useRef<number | null>(null);

  const activeList = announcements.filter(
    (a) =>
      a.isActive &&
      (a.placement === "banner" || a.placement === "both") &&
      !dismissedIds.includes(a.id)
  );

  const safeIndex = activeList.length > 0 ? index % activeList.length : 0;
  const active = activeList[safeIndex] ?? null;
  const hasMultiple = activeList.length > 1;

  useEffect(() => {
    if (!hasMultiple || paused || isTypingActive || collapsing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeList.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [hasMultiple, paused, isTypingActive, collapsing, activeList.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!clientHydrated || !bannerEnabled || !active) return null;

  const style = variantStyle(active.variant);
  const isExternal = active.linkUrl?.startsWith("http");

  const goPrev = () => {
    setIndex((prev) => (prev - 1 + activeList.length) % activeList.length);
  };

  const goNext = () => {
    setIndex((prev) => (prev + 1) % activeList.length);
  };

  const handleDismiss = () => {
    if (hasMultiple) {
      dismissAnnouncement(active.id);
      setIndex((prev) => (prev >= activeList.length - 1 ? 0 : prev));
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      dismissAnnouncement(active.id);
      return;
    }
    setCollapsing(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      dismissAnnouncement(active.id);
      setCollapsing(false);
      timerRef.current = null;
    }, 200);
  };

  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] tc-banner-in"
      style={{
        gridTemplateRows: collapsing || isTypingActive ? "0fr" : "1fr",
        opacity: collapsing || isTypingActive ? 0 : 1,
        pointerEvents: collapsing || isTypingActive ? "none" : undefined,
      }}
    >
      <div className="overflow-hidden">
        <div
          role="status"
          aria-hidden={isTypingActive}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          data-focus-hidden={isTypingActive ? "true" : "false"}
          style={{ backgroundColor: style.bg, color: style.fg }}
          className={`w-full py-2 px-4 text-center text-[0.82rem] font-medium relative tc-chrome-fade ${
            isTypingActive ? "opacity-0 -translate-y-1.5 pointer-events-none" : "opacity-100 translate-y-0"
          }`}
        >
          <div className="max-w-[1200px] mx-auto pr-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            {hasMultiple && (
              <div className="inline-flex items-center gap-1 mr-1 shrink-0">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous announcement"
                  className="p-0.5 rounded opacity-80 hover:opacity-100 cursor-pointer transition-opacity"
                >
                  <ChevronLeft size={14} strokeWidth={2.4} />
                </button>
                <span className="text-[0.7rem] font-semibold tabular-nums opacity-85 min-w-[2.4rem] text-center">
                  {safeIndex + 1} / {activeList.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next announcement"
                  className="p-0.5 rounded opacity-80 hover:opacity-100 cursor-pointer transition-opacity"
                >
                  <ChevronRight size={14} strokeWidth={2.4} />
                </button>
              </div>
            )}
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
