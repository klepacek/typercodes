"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Bell, Inbox, Swords, Trophy, X } from "lucide-react";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { BrandLogo } from "./BrandLogo";

export interface NotificationPeekItem {
  key: string;
  source: "personal" | "announcement";
  category: string;
  title: string;
  message: string;
  tag: string;
  createdAt: string;
}

interface NotificationPopoverProps {
  open: boolean;
  anchorRef: RefObject<HTMLButtonElement | null>;
  item: NotificationPeekItem | null;
  unreadCount: number;
  onOpenDrawer: () => void;
  onDismiss: () => void;
  onMarkAllRead: () => void;
}

function formatPeekTimestamp(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderSourceIcon(item: NotificationPeekItem) {
  if (item.source === "announcement") {
    return <BrandLogo width={22} height={14} />;
  }
  const haystack = `${item.tag} ${item.category}`.toLowerCase();
  if (
    haystack.includes("achieve") ||
    haystack.includes("rank") ||
    haystack.includes("streak")
  ) {
    return <Trophy size={15} strokeWidth={2} />;
  }
  if (haystack.includes("challenge") || haystack.includes("race")) {
    return <Swords size={15} strokeWidth={2} />;
  }
  if (item.category === "inbox") {
    return <Inbox size={15} strokeWidth={2} />;
  }
  return <Bell size={15} strokeWidth={2} />;
}

export function NotificationPopover({
  open,
  anchorRef,
  item,
  unreadCount,
  onOpenDrawer,
  onDismiss,
  onMarkAllRead,
}: NotificationPopoverProps) {
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const lastSnapRef = useRef<{
    item: NotificationPeekItem;
    pos: { top: number; left: number; width: number };
    unreadCount: number;
  } | null>(null);

  useEffect(() => {
    if (!open || !item) {
      return;
    }

    const update = () => {
      const el = anchorRef.current;
      if (!el) {
        setPos(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPos(null);
        return;
      }
      const width = Math.min(340, window.innerWidth - 24);
      const top = Math.round(rect.bottom + 10);
      const rightEdge = Math.min(window.innerWidth - 12, rect.right + 28);
      const left = Math.max(12, Math.round(rightEdge - width));
      setPos({ top, left, width });
    };

    update();
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [open, item, anchorRef]);

  const isVisible = open && Boolean(item) && Boolean(pos);
  if (isVisible && item && pos) {
    lastSnapRef.current = { item, pos, unreadCount };
  }
  const { mounted, closing } = useAnimatedPresence(isVisible, 135);
  const snap = isVisible && item && pos ? { item, pos, unreadCount } : lastSnapRef.current;

  if (!mounted || !snap || typeof document === "undefined") {
    return null;
  }

  const activeItem = snap.item;
  const activePos = snap.pos;
  const activeUnread = snap.unreadCount;

  const sourceLabel =
    activeItem.source === "announcement"
      ? "typer.codes"
      : (activeItem.tag || activeItem.category || "inbox").toLowerCase();
  const timestamp = formatPeekTimestamp(activeItem.createdAt);

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      style={{ top: activePos.top, left: activePos.left, width: activePos.width }}
      className={`fixed z-40 rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.32)] flex flex-col gap-2.5 origin-top-right ${
        closing ? "tc-popover-out pointer-events-none" : "tc-popover-in"
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-0.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-sm font-medium text-[var(--text)]">notifications</span>
          {activeUnread > 1 && (
            <span className="text-xs text-[var(--sub)] tabular-nums">({activeUnread})</span>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenDrawer}
          className="text-xs text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer"
        >
          view all
        </button>
      </div>

      <div className="rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/50 hover:border-[var(--sub-alt)] transition-colors p-3 flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--bg-alt)] flex items-center justify-center shrink-0 text-[var(--main)]">
              {renderSourceIcon(activeItem)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--text)] leading-tight truncate">
                {sourceLabel}
              </div>
              {timestamp && (
                <div className="text-[0.68rem] text-[var(--sub)] leading-tight mt-0.5 tabular-nums">
                  {timestamp}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="dismiss notification"
            className="p-1 -mr-1 -mt-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenDrawer}
          className="group text-left cursor-pointer focus:outline-none"
        >
          <div className="text-[0.82rem] font-medium text-[var(--text)] group-hover:text-[var(--main)] transition-colors leading-snug line-clamp-1">
            {activeItem.title}
          </div>
          <p className="text-xs text-[var(--sub)] leading-relaxed line-clamp-2 mt-1">
            {activeItem.message}
          </p>
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 px-0.5 text-[0.7rem]">
        {activeUnread > 1 ? (
          <button
            type="button"
            onClick={onOpenDrawer}
            className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer tabular-nums"
          >
            +{activeUnread - 1} more unread
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onMarkAllRead}
          className="text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer"
        >
          mark read
        </button>
      </div>
    </div>,
    document.body
  );
}
