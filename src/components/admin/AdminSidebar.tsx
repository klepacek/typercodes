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
    <div className="flex flex-col gap-3">
      {/* Top-ribbon borderless horizontal navigation bar */}
      <nav
        aria-label="Admin sections"
        className="flex items-center gap-1 overflow-x-auto tc-no-scrollbar border-b border-[var(--bg-alt)]"
      >
        {groups.map((group, gIdx) => (
          <div key={group.title} className="flex items-center gap-1 shrink-0">
            {gIdx > 0 && (
              <span
                aria-hidden="true"
                className="mx-2 h-4 w-px bg-[var(--bg-alt)] shrink-0"
              />
            )}
            {group.items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-2 px-3 py-2.5 text-xs whitespace-nowrap cursor-pointer transition-colors border-b-2 -mb-[1px] ${
                    active
                      ? "border-[var(--main)] text-[var(--main)] font-medium"
                      : "border-transparent text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  <span className="opacity-85 shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-[0.68rem] tabular-nums ${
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

      {/* Inline operational controls strip */}
      {(onToggleMaintenance || onToggleRegistration || activeTrollCount > 0) && (
        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
          {onToggleMaintenance && (
            <button
              type="button"
              onClick={onToggleMaintenance}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                maintenanceMode
                  ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                  : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              maintenance: {maintenanceMode ? "on" : "off"}
            </button>
          )}
          {onToggleRegistration && (
            <button
              type="button"
              onClick={onToggleRegistration}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)] cursor-pointer transition-colors"
            >
              signups:{" "}
              <span className={registrationOpen ? "text-[var(--main)]" : "text-[var(--error)]"}>
                {registrationOpen ? "open" : "closed"}
              </span>
            </button>
          )}
          {activeTrollCount > 0 && (
            <button
              type="button"
              onClick={onClearAllTrolls}
              className="px-3 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] hover:opacity-85 cursor-pointer transition-opacity tabular-nums"
            >
              clear trolls ({activeTrollCount})
            </button>
          )}
        </div>
      )}
    </div>
  );
}
