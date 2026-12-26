"use client";

import Link from "next/link";
import { Inbox, Megaphone, MessageSquare } from "lucide-react";
import { useApp } from "./AppContext";
import type { AnnouncementDTO } from "@/lib/types";

export function NotificationDrawer() {
  const { drawerOpen, setDrawerOpen, announcements, readIds, markAllRead } = useApp();

  if (!drawerOpen) return null;

  const drawerItems = announcements.filter(
    (a) => a.isActive && (a.placement === "inbox" || a.placement === "both")
  );

  const inboxItems = drawerItems.filter((a) => a.category === "inbox");
  const announcementItems = drawerItems.filter(
    (a) => !a.category || a.category === "announcement"
  );
  const notificationItems = drawerItems.filter((a) => a.category === "notification");
  const inboxUnread = inboxItems.filter((a) => !readIds.includes(a.id)).length;

  const renderCard = (item: AnnouncementDTO) => {
    const unread = !readIds.includes(item.id);
    const date = new Date(item.createdAt).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const isExternal = item.linkUrl?.startsWith("http");
    return (
      <article
        key={item.id}
        className="p-3.5 rounded-lg bg-[var(--bg-alt)] border border-transparent hover:border-[var(--sub-alt)] transition-colors"
      >
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="text-sm font-medium text-[var(--text)] flex flex-wrap items-center gap-1.5">
            {unread && (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" />
            )}
            <span>{item.title}</span>
            {item.tag && (
              <span className="text-[0.65rem] font-normal px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--main)] border border-[var(--sub-alt)]/60">
                {item.tag}
              </span>
            )}
          </h3>
          <span className="text-[0.68rem] text-[var(--sub)] shrink-0">{date}</span>
        </div>
        <p className="text-xs text-[var(--sub)] leading-relaxed">{item.message}</p>
        {item.linkUrl && item.linkText && (
          isExternal ? (
            <a
              href={item.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs text-[var(--main)] hover:underline"
            >
              {item.linkText}
            </a>
          ) : (
            <Link
              href={item.linkUrl}
              onClick={() => setDrawerOpen(false)}
              className="mt-2 inline-block text-xs text-[var(--main)] hover:underline"
            >
              {item.linkText}
            </Link>
          )
        )}
      </article>
    );
  };

  const renderSection = (
    title: string,
    icon: React.ReactNode,
    items: AnnouncementDTO[],
    rightMeta?: React.ReactNode
  ) => (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-normal text-[var(--sub)]">
          {icon}
          <span>{title}</span>
        </h2>
        {rightMeta}
      </div>
      {items.length === 0 ? (
        <div className="py-7 text-center text-xs text-[var(--text)]/80">Nothing to show</div>
      ) : (
        <div className="flex flex-col gap-2.5">{items.map(renderCard)}</div>
      )}
    </section>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="tc-modal-backdrop absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        aria-label="Updates"
        className="tc-drawer-panel relative w-full max-w-sm h-full bg-[var(--bg)] border-l border-[var(--sub-alt)] flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--sub-alt)] flex items-center justify-between text-xs">
          <span className="text-[var(--sub)]">updates</span>
          <div className="flex items-center gap-4">
            {drawerItems.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                mark read
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              close
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-5">
          {renderSection(
            "Inbox",
            <Inbox size={18} strokeWidth={2} />,
            inboxItems,
            <span className="text-xs font-medium text-[var(--error)] tabular-nums">
              {inboxUnread}/{inboxItems.length}
            </span>
          )}
          <hr className="border-0 border-t border-[var(--sub-alt)]" />
          {renderSection(
            "Announcements",
            <Megaphone size={18} strokeWidth={2} />,
            announcementItems
          )}
          <hr className="border-0 border-t border-[var(--sub-alt)]" />
          {renderSection(
            "Notifications",
            <MessageSquare size={18} strokeWidth={2} />,
            notificationItems
          )}
        </div>
      </aside>
    </div>
  );
}
