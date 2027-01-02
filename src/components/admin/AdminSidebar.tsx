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
  maintenanceMode?: boolean;
  registrationOpen?: boolean;
  onToggleMaintenance?: () => void;
  onToggleRegistration?: () => void;
  activeTrollCount: number;
  onClearAllTrolls: () => void;
}

export function AdminSidebar({
  groups,
  activeTab,
  onSelectTab,
  maintenanceMode,
  registrationOpen,
  onToggleMaintenance,
  onToggleRegistration,
  activeTrollCount,
  onClearAllTrolls,
}: AdminSidebarProps) {
  return (
    <aside className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-3 flex flex-col gap-4 lg:sticky lg:top-6">
      <nav
        aria-label="Admin sections"
        className="flex flex-row lg:flex-col gap-2 lg:gap-5 overflow-x-auto tc-no-scrollbar pb-1 lg:pb-0"
      >
        {groups.map((group) => (
          <div key={group.title} className="flex flex-row lg:flex-col gap-1 shrink-0">
            <div className="hidden lg:block px-2.5 pb-1 text-[0.7rem] text-[var(--sub)]">
              {group.title}
            </div>
            {group.items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 h-8 rounded-lg text-xs whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--bg)] text-[var(--main)] font-medium border border-[var(--sub-alt)]/55"
                      : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 h-4 flex items-center justify-center shrink-0 opacity-90">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-[0.68rem] tabular-nums shrink-0 ${
                        item.warn ? "text-[var(--error)] font-medium" : "text-[var(--main)]"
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

      {/* Quick operational controls */}
      {(onToggleMaintenance || onToggleRegistration || activeTrollCount > 0) && (
        <div className="hidden lg:flex flex-col gap-1.5 pt-3 border-t border-[var(--bg)] text-[0.72rem]">
          <div className="px-2.5 pb-0.5 text-[0.7rem] text-[var(--sub)]">
            Quick controls
          </div>
          {onToggleMaintenance && (
            <button
              type="button"
              onClick={onToggleMaintenance}
              className="flex items-center justify-between px-2.5 h-8 rounded-lg bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--text)] cursor-pointer transition-colors"
            >
              <span>Maintenance</span>
              <span className={maintenanceMode ? "text-[var(--error)] font-medium" : "text-[var(--sub)]"}>
                {maintenanceMode ? "on" : "off"}
              </span>
            </button>
          )}
          {onToggleRegistration && (
            <button
              type="button"
              onClick={onToggleRegistration}
              className="flex items-center justify-between px-2.5 h-8 rounded-lg bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--text)] cursor-pointer transition-colors"
            >
              <span>Signups</span>
              <span className={registrationOpen ? "text-[var(--main)]" : "text-[var(--error)]"}>
                {registrationOpen ? "open" : "closed"}
              </span>
            </button>
          )}
          {activeTrollCount > 0 && (
            <button
              type="button"
              onClick={onClearAllTrolls}
              className="flex items-center justify-center px-2.5 h-8 rounded-lg bg-[var(--error)]/15 text-[var(--error)] hover:opacity-85 cursor-pointer transition-opacity tabular-nums"
            >
              Clear trolls ({activeTrollCount})
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
