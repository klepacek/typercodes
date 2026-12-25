"use client";

import Link from "next/link";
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
        className="tc-modal-backdrop absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        aria-label="Updates"
        className="tc-drawer-panel relative w-full max-w-sm h-full bg-[var(--bg)] border-l border-[var(--sub-alt)] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[var(--sub-alt)] flex items-center justify-between">
          <span className="text-[var(--text)] font-medium text-sm">updates</span>
          <div className="flex items-center gap-4 text-xs">
            {inboxItems.length > 0 && (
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

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {inboxItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--sub)]">
              no updates right now.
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
            })
          )}
        </div>
      </aside>
    </div>
  );
}
