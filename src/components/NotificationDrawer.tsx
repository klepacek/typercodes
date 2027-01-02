"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Inbox, Megaphone, MessageSquare, X } from "lucide-react";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { useApp } from "./AppContext";

interface DrawerItem {
  id: string;
  isPersonal: boolean;
  title: string;
  message: string;
  tag: string;
  linkText: string | null;
  linkUrl: string | null;
  unread: boolean;
  createdAt: string;
}

export function NotificationDrawer() {
  const {
    drawerOpen,
    setDrawerOpen,
    announcements,
    userNotifications,
    readIds,
    markAllRead,
    markNotificationRead,
    deleteNotification,
    clearReadNotifications,
  } = useApp();

  const [filter, setFilter] = useState<"all" | "inbox" | "updates">("all");
  const { mounted, closing } = useAnimatedPresence(drawerOpen, 160);
  const [dismissingIds, setDismissingIds] = useState<Set<string>>(() => new Set());
  const timersRef = useRef<number[]>([]);

  if (!mounted) return null;

  const scheduleDismiss = (ids: string[], onDone: () => void) => {
    if (ids.length === 0) {
      onDone();
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onDone();
      return;
    }
    setDismissingIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
    const t = window.setTimeout(() => {
      onDone();
      setDismissingIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
    }, 190);
    timersRef.current.push(t);
  };

  const drawerAnnouncements = announcements.filter(
    (a) => a.isActive && (a.placement === "inbox" || a.placement === "both")
  );

  const mapAnnouncement = (a: (typeof drawerAnnouncements)[number]): DrawerItem => ({
    id: a.id,
    isPersonal: false,
    title: a.title,
    message: a.message,
    tag: a.tag || "",
    linkText: a.linkText,
    linkUrl: a.linkUrl,
    unread: !readIds.includes(a.id),
    createdAt: a.createdAt,
  });

  const mapPersonal = (n: (typeof userNotifications)[number]): DrawerItem => ({
    id: n.id,
    isPersonal: true,
    title: n.title,
    message: n.message,
    tag: n.tag || "",
    linkText: n.linkText,
    linkUrl: n.linkUrl,
    unread: !n.isRead,
    createdAt: n.createdAt,
  });

  const sortNewest = (a: DrawerItem, b: DrawerItem) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

  const inboxItems = [
    ...userNotifications.filter((n) => n.category === "inbox").map(mapPersonal),
    ...drawerAnnouncements.filter((a) => a.category === "inbox").map(mapAnnouncement),
  ].sort(sortNewest);

  const announcementItems = drawerAnnouncements
    .filter((a) => !a.category || a.category === "announcement")
    .map(mapAnnouncement)
    .sort(sortNewest);

  const notificationItems = [
    ...userNotifications.filter((n) => n.category === "notification").map(mapPersonal),
    ...drawerAnnouncements.filter((a) => a.category === "notification").map(mapAnnouncement),
  ].sort(sortNewest);

  const inboxUnread = inboxItems.filter((i) => i.unread).length;
  const hasAnyUnread =
    inboxUnread > 0 ||
    announcementItems.some((i) => i.unread) ||
    notificationItems.some((i) => i.unread);
  const readPersonalIds = userNotifications.filter((n) => n.isRead).map((n) => n.id);
  const hasAnyReadPersonal = readPersonalIds.length > 0;

  const renderCard = (item: DrawerItem, idx: number) => {
    const date = new Date(item.createdAt).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const isExternal = item.linkUrl?.startsWith("http");
    const isDismissing = item.isPersonal && dismissingIds.has(item.id);
    return (
      <div
        key={`${item.isPersonal ? "u" : "g"}-${item.id}`}
        data-dismissing={isDismissing ? "true" : "false"}
        className="tc-notif-collapse"
      >
        <div className="tc-notif-collapse-inner pb-2.5">
          <article
            style={{ animationDelay: `${Math.min(idx * 25, 150)}ms` }}
            onClick={() => {
              if (item.isPersonal && item.unread) {
                markNotificationRead(item.id);
              }
            }}
            className={`tc-stagger-1 group p-4 rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/55 hover:border-[var(--sub)]/70 transition-colors ${
              item.unread ? "border-l-2 border-l-[var(--main)]" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3 mb-1.5">
              <h3 className="text-[0.88rem] font-medium text-[var(--text)] leading-snug flex flex-wrap items-center gap-2">
                <span>{item.title}</span>
                {item.tag && (
                  <span className="text-[0.7rem] font-normal px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--main)]">
                    {item.tag.toLowerCase()}
                  </span>
                )}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[0.72rem] text-[var(--sub)] tabular-nums">{date}</span>
                {item.isPersonal && (
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={(e) => {
                      e.stopPropagation();
                      scheduleDismiss([item.id], () => {
                        void deleteNotification(item.id);
                      });
                    }}
                    className="tc-icon-btn p-1 rounded text-[var(--sub)]/75 hover:text-[var(--error)] cursor-pointer"
                  >
                    <X size={14} strokeWidth={1.85} />
                  </button>
                )}
              </div>
            </div>
            <p className="text-[0.8rem] text-[var(--sub)] leading-relaxed">{item.message}</p>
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
                  onClick={() => {
                    if (item.isPersonal && item.unread) {
                      markNotificationRead(item.id);
                    }
                    setDrawerOpen(false);
                  }}
                  className="mt-2 inline-block text-xs text-[var(--main)] hover:underline"
                >
                  {item.linkText}
                </Link>
              )
            )}
          </article>
        </div>
      </div>
    );
  };

  const renderSection = (
    title: string,
    icon: React.ReactNode,
    items: DrawerItem[],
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
        <div className="flex flex-col">{items.map((item, idx) => renderCard(item, idx))}</div>
      )}
    </section>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className={`absolute inset-0 bg-black/60 ${
          closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
        }`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        aria-label="Updates"
        className={`relative w-full max-w-sm h-full bg-[var(--bg)] border-l border-[var(--sub-alt)] flex flex-col ${
          closing ? "tc-drawer-panel-out" : "tc-drawer-panel"
        }`}
      >
        <div className="px-5 pt-4 pb-3 border-b border-[var(--sub-alt)] flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-sm font-medium text-[var(--text)]">notifications</span>
            <div className="flex items-center gap-3.5">
              {hasAnyReadPersonal && (
                <button
                  type="button"
                  onClick={() =>
                    scheduleDismiss(readPersonalIds, () => {
                      void clearReadNotifications();
                    })
                  }
                  className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  clear read
                </button>
              )}
              {hasAnyUnread && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer"
                >
                  mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close notifications"
                className="tc-icon-btn p-1.5 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)] cursor-pointer"
              >
                <X size={16} strokeWidth={1.85} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--bg-alt)] p-1 text-xs">
            {(
              [
                { id: "all", label: "all", count: inboxItems.length + announcementItems.length + notificationItems.length },
                { id: "inbox", label: "inbox", count: inboxItems.length },
                { id: "updates", label: "updates", count: announcementItems.length + notificationItems.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  filter === tab.id
                    ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="text-[0.68rem] opacity-80 tabular-nums">{tab.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-5">
          {(filter === "all" || filter === "inbox") &&
            renderSection(
              "Inbox",
              <Inbox size={16} strokeWidth={1.85} />,
              inboxItems,
              <span className="text-xs font-medium text-[var(--main)] tabular-nums">
                {inboxUnread} unread
              </span>
            )}
          {filter === "all" && <hr className="border-0 border-t border-[var(--sub-alt)]" />}
          {(filter === "all" || filter === "updates") &&
            renderSection(
              "Announcements",
              <Megaphone size={16} strokeWidth={1.85} />,
              announcementItems
            )}
          {filter === "all" && <hr className="border-0 border-t border-[var(--sub-alt)]" />}
          {(filter === "all" || filter === "updates") &&
            renderSection(
              "Activity",
              <MessageSquare size={16} strokeWidth={1.85} />,
              notificationItems
            )}
        </div>
      </aside>
    </div>
  );
}
