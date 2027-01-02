"use client";

import { useEffect, useRef, type ReactNode } from "react";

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
  subtitle?: string;
  onSelectTab: (tab: AdminTabId) => void;
}

export function AdminSidebar({
  groups,
  activeTab,
  subtitle,
  onSelectTab,
}: AdminSidebarProps) {
  const activeGroup =
    groups.find((g) => g.items.some((item) => item.id === activeTab)) ?? groups[0];

  const lastTabByGroupRef = useRef<Record<string, AdminTabId>>({});
  useEffect(() => {
    if (activeGroup) {
      lastTabByGroupRef.current[activeGroup.title] = activeTab;
    }
  }, [activeGroup, activeTab]);

  return (
    <div className="flex flex-col gap-3">
      {/* Tier 1: Primary 4-section workspace tabs */}
      <nav
        aria-label="Admin sections"
        className="flex items-center gap-6 border-b border-[var(--bg-alt)] overflow-x-auto tc-no-scrollbar"
      >
        {groups.map((group) => {
          const isGroupActive = activeGroup?.title === group.title;
          const groupBadge = group.items.reduce((sum, it) => sum + (it.badge ?? 0), 0);
          const groupWarn = group.items.some((it) => Boolean(it.warn && (it.badge ?? 0) > 0));

          return (
            <button
              key={group.title}
              type="button"
              onClick={() => {
                const remembered = lastTabByGroupRef.current[group.title];
                const next =
                  group.items.find((it) => it.id === remembered)?.id ??
                  group.items[0]?.id;
                if (next) onSelectTab(next);
              }}
              className={`relative flex items-center gap-2 pb-3 text-sm whitespace-nowrap cursor-pointer transition-colors border-b-2 -mb-[1px] shrink-0 ${
                isGroupActive
                  ? "border-[var(--main)] text-[var(--text)] font-medium"
                  : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <span>{group.title}</span>
              {groupBadge > 0 && (
                <span
                  className={`text-[0.7rem] px-1.5 py-0.5 rounded tabular-nums leading-none ${
                    groupWarn
                      ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                      : "bg-[var(--bg-alt)] text-[var(--main)] font-medium"
                  }`}
                >
                  {groupBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Tier 2: Contextual 3-4 views for active section + subtitle */}
      {activeGroup && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeGroup.items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--bg-alt)] text-[var(--main)] font-medium"
                      : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)]/55"
                  }`}
                >
                  <span className="opacity-85 shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-[0.68rem] tabular-nums ${
                        item.warn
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
          {subtitle && (
            <span className="hidden lg:block text-xs text-[var(--sub)] truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
