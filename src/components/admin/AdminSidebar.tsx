"use client";

import type { ReactNode } from "react";

export type AdminTabId =
  | "overview"
  | "insights"
  | "results"
  | "users"
  | "sessions"
  | "announcements"
  | "moderation"
  | "reports"
  | "troll"
  | "partner-themes"
  | "settings"
  | "sources"
  | "system";

export interface AdminNavItem {
  id: AdminTabId;
  label: string;
  icon: ReactNode;
  badge?: number;
  warn?: boolean;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

interface AdminSidebarProps {
  groups: AdminNavGroup[];
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
}

export function AdminSidebar({
  groups,
  activeTab,
  onSelectTab,
}: AdminSidebarProps) {
  return (
    <nav
      aria-label="Admin sections"
      className="rounded-xl bg-[var(--bg-alt)] p-1.5 flex flex-wrap items-center gap-1"
    >
      {groups.map((group, gIdx) => (
        <div key={group.title} className="flex flex-wrap items-center gap-1">
          {gIdx > 0 && (
            <span
              aria-hidden="true"
              className="hidden sm:block mx-1 h-4 w-px bg-[var(--bg)] shrink-0"
            />
          )}
          {group.items.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/60"
                }`}
              >
                <span className="opacity-85 shrink-0">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`text-[0.68rem] tabular-nums ${
                      active
                        ? "text-[var(--bg)] opacity-90"
                        : item.warn
                        ? "text-[var(--error)] font-medium"
                        : "text-[var(--main)]"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
