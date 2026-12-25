"use client";

import Link from "next/link";
import { Bell, Check, ExternalLink, X } from "lucide-react";
import { useApp } from "./AppContext";

export function NotificationDrawer() {
  const { drawerOpen, setDrawerOpen, announcements, readIds, markAllRead } = useApp();

  if (!drawerOpen) return null;

  const inboxItems = announcements.filter(
    (a) => a.isActive && (a.placement === "inbox" || a.placement === "both")
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        aria-label="Announcements"
        className="relative w-full max-w-sm h-full bg-[var(--bg)] border-l border-[var(--sub-alt)] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[var(--sub-alt)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--text)] font-medium text-sm">
            <Bell size={16} className="text-[var(--main)]" />
            <span>announcements</span>
          </div>
          <div className="flex items-center gap-2">
            {inboxItems.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs text-[var(--sub)] hover:text-[var(--text)] flex items-center gap-1 cursor-pointer"
              >
                <Check size={13} />
                mark read
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close notifications"
              className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {inboxItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--sub)]">
              no announcements right now.
            </div>
          ) : (
            inboxItems.map((item) => {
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
                    <h3 className="text-sm font-medium text-[var(--text)] flex items-center gap-2">
                      {unread && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" />
                      )}
                      {item.title}
                    </h3>
                    <span className="text-[0.7rem] text-[var(--sub)] shrink-0">{date}</span>
                  </div>
                  <p className="text-xs text-[var(--sub)] leading-relaxed">{item.message}</p>
                  {item.linkUrl && item.linkText && (
                    isExternal ? (
                      <a
                        href={item.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--main)] hover:underline"
                      >
                        {item.linkText}
                        <ExternalLink size={11} />
                      </a>
                    ) : (
                      <Link
                        href={item.linkUrl}
                        onClick={() => setDrawerOpen(false)}
                        className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--main)] hover:underline"
                      >
                        {item.linkText}
                      </Link>
                    )
                  )}
                </article>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
