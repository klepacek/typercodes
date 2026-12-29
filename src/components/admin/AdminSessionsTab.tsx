"use client";

import { ChevronDown, Monitor, RefreshCw, Search, Smartphone, Tablet, User } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { UserTag } from "@/components/UserTag";
import { isCreatorUsername } from "@/lib/gamification";

export interface AdminSessionRow {
  id: string;
  userId: string;
  username: string;
  role: "user" | "admin";
  avatarUrl?: string;
  githubHandle?: string;
  userAgent: string;
  browser?: string;
  os?: string;
  deviceType?: "desktop" | "mobile" | "tablet";
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

function formatRelPast(iso: string): string {
  const ms = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatRelFuture(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "expired";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `in ${Math.max(1, mins)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `in ${days}d`;
}

function SessionDeviceIcon({ type }: { type?: "desktop" | "mobile" | "tablet" }) {
  if (type === "mobile") return <Smartphone size={14} className="text-[var(--sub)] shrink-0" />;
  if (type === "tablet") return <Tablet size={14} className="text-[var(--sub)] shrink-0" />;
  return <Monitor size={14} className="text-[var(--sub)] shrink-0" />;
}

interface AdminSessionsTabProps {
  sessionsList: AdminSessionRow[];
  sessionsLoading: boolean;
  sessionSearch: string;
  onSessionSearchChange: (v: string) => void;
  sessionRoleFilter: "all" | "admin" | "user";
  onSessionRoleFilterChange: (v: "all" | "admin" | "user") => void;
  sessionDeviceFilter: "all" | "desktop" | "mobile" | "tablet";
  onSessionDeviceFilterChange: (v: "all" | "desktop" | "mobile" | "tablet") => void;
  sessionViewMode: "grouped" | "timeline";
  onSessionViewModeChange: (v: "grouped" | "timeline") => void;
  collapsedSessionUsers: Record<string, boolean>;
  onToggleCollapseUser: (userId: string, nextCollapsed: boolean) => void;
  onRefresh: () => void;
  onRevokeSession: (id: string) => Promise<void> | void;
  onRevokeUserSessions: (userId: string, username: string, keepCurrent: boolean) => Promise<void> | void;
  onRevokeNonAdminSessions: () => Promise<void> | void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

export function AdminSessionsTab({
  sessionsList,
  sessionsLoading,
  sessionSearch,
  onSessionSearchChange,
  sessionRoleFilter,
  onSessionRoleFilterChange,
  sessionDeviceFilter,
  onSessionDeviceFilterChange,
  sessionViewMode,
  onSessionViewModeChange,
  collapsedSessionUsers,
  onToggleCollapseUser,
  onRefresh,
  onRevokeSession,
  onRevokeUserSessions,
  onRevokeNonAdminSessions,
  askConfirm,
}: AdminSessionsTabProps) {
  const q = sessionSearch.trim().toLowerCase();
  const filteredSessions = sessionsList.filter((s) => {
    if (sessionRoleFilter !== "all" && s.role !== sessionRoleFilter) return false;
    if (sessionDeviceFilter !== "all" && (s.deviceType || "desktop") !== sessionDeviceFilter) {
      return false;
    }
    if (q) {
      const hay = `${s.username} ${s.browser || ""} ${s.os || ""} ${s.userAgent}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const uniqueUserIds = new Set(sessionsList.map((s) => s.userId));
  const adminSessionCount = sessionsList.filter((s) => s.role === "admin").length;
  const mobileSessionCount = sessionsList.filter(
    (s) => s.deviceType === "mobile" || s.deviceType === "tablet"
  ).length;
  const desktopSessionCount = sessionsList.length - mobileSessionCount;

  const groupedMap = new Map<
    string,
    {
      userId: string;
      username: string;
      role: "user" | "admin";
      avatarUrl: string;
      githubHandle: string;
      sessions: AdminSessionRow[];
      hasCurrent: boolean;
      latestAt: string;
    }
  >();
  for (const s of filteredSessions) {
    const existing = groupedMap.get(s.userId);
    if (existing) {
      existing.sessions.push(s);
      if (s.isCurrent) existing.hasCurrent = true;
      if (s.createdAt > existing.latestAt) existing.latestAt = s.createdAt;
    } else {
      groupedMap.set(s.userId, {
        userId: s.userId,
        username: s.username,
        role: s.role,
        avatarUrl: s.avatarUrl || "",
        githubHandle: s.githubHandle || "",
        sessions: [s],
        hasCurrent: s.isCurrent,
        latestAt: s.createdAt,
      });
    }
  }
  const userGroups = Array.from(groupedMap.values()).sort((a, b) => {
    if (a.hasCurrent !== b.hasCurrent) return Number(b.hasCurrent) - Number(a.hasCurrent);
    if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
    return b.latestAt.localeCompare(a.latestAt);
  });

  return (
    <div className="flex flex-col gap-4">
      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-[var(--bg-alt)] p-4">
          <div className="text-[0.68rem] text-[var(--sub)]">active sessions</div>
          <div className="text-xl text-[var(--main)] tabular-nums mt-1">{sessionsList.length}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4">
          <div className="text-[0.68rem] text-[var(--sub)]">signed-in users</div>
          <div className="text-xl text-[var(--text)] tabular-nums mt-1">{uniqueUserIds.size}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4">
          <div className="text-[0.68rem] text-[var(--sub)]">admin sessions</div>
          <div className="text-xl text-[var(--text)] tabular-nums mt-1">{adminSessionCount}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4">
          <div className="text-[0.68rem] text-[var(--sub)]">desktop / mobile</div>
          <div className="text-xl text-[var(--text)] tabular-nums mt-1">
            {desktopSessionCount} / {mobileSessionCount}
          </div>
        </div>
      </div>

      {/* Filter & action toolbar */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[180px]">
          <Search
            size={12}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
          />
          <input
            type="text"
            value={sessionSearch}
            onChange={(e) => onSessionSearchChange(e.target.value)}
            placeholder="search user, browser, os..."
            className="tc-input bg-[var(--bg)] text-xs py-1.5 pl-8 pr-3"
          />
        </div>

        <div className="flex items-center gap-1 bg-[var(--bg)] rounded-lg p-1">
          {(["all", "admin", "user"] as const).map((rf) => (
            <button
              key={rf}
              type="button"
              onClick={() => onSessionRoleFilterChange(rf)}
              className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                sessionRoleFilter === rf
                  ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {rf === "all" ? "all" : `${rf}s`}
            </button>
          ))}
        </div>

        <CustomSelect
          ariaLabel="Filter sessions by device"
          value={sessionDeviceFilter}
          onChange={(v) =>
            onSessionDeviceFilterChange(v as "all" | "desktop" | "mobile" | "tablet")
          }
          className="min-w-[130px]"
          buttonClassName="py-1.5 text-[0.72rem]"
          options={[
            { value: "all", label: "device: all" },
            { value: "desktop", label: "desktop" },
            { value: "mobile", label: "mobile" },
            { value: "tablet", label: "tablet" },
          ]}
        />

        <div className="flex items-center gap-1 bg-[var(--bg)] rounded-lg p-1">
          {(
            [
              { id: "grouped", label: "by user" },
              { id: "timeline", label: "timeline" },
            ] as const
          ).map((vm) => (
            <button
              key={vm.id}
              type="button"
              onClick={() => onSessionViewModeChange(vm.id)}
              className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                sessionViewMode === vm.id
                  ? "bg-[var(--sub-alt)] text-[var(--text)] font-medium"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {vm.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
        >
          <RefreshCw size={12} className={sessionsLoading ? "animate-spin" : ""} />
          <span>refresh</span>
        </button>

        <button
          type="button"
          onClick={() =>
            askConfirm({
              title: "revoke all non-admin sessions?",
              description: "Every signed-in non-admin user will be logged out immediately.",
              confirmLabel: "revoke all",
              danger: true,
              onConfirm: onRevokeNonAdminSessions,
            })
          }
          className="px-2.5 py-1.5 rounded-lg bg-[var(--error)]/15 text-[var(--error)] text-[0.7rem] cursor-pointer hover:opacity-85"
        >
          revoke non-admin
        </button>
      </div>

      {/* Empty / loading state */}
      {filteredSessions.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-alt)] py-12 text-center text-xs text-[var(--sub)]">
          {sessionsLoading
            ? "loading sessions..."
            : sessionsList.length === 0
            ? "no active sessions."
            : "no sessions match these filters."}
        </div>
      ) : sessionViewMode === "grouped" ? (
        <div className="flex flex-col gap-3">
          {userGroups.map((group) => {
            const isOpen = !collapsedSessionUsers[group.userId];
            const handle = group.githubHandle.replace(/^@/, "").trim();
            const avatarSrc =
              group.avatarUrl ||
              (handle ? `https://github.com/${encodeURIComponent(handle)}.png?size=48` : "");
            const isCreator = isCreatorUsername(group.username);
            const hasOtherSessions = group.hasCurrent && group.sessions.length > 1;
            const showRevokeAll = !group.hasCurrent || hasOtherSessions;

            return (
              <div key={group.userId} className="rounded-xl bg-[var(--bg-alt)] overflow-hidden">
                <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleCollapseUser(group.userId, isOpen)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer text-left flex-1"
                  >
                    <ChevronDown
                      size={14}
                      className={`text-[var(--sub)] shrink-0 transition-transform duration-150 ${
                        isOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                    <span className="w-7 h-7 rounded-full bg-[var(--bg)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)] ring-1 ring-[var(--sub-alt)]/60">
                      {avatarSrc ? (
                        <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User size={13} />
                      )}
                    </span>
                    <span className="text-sm text-[var(--text)] font-medium truncate">
                      {group.username}
                    </span>
                    {isCreator ? (
                      <UserTag icon="crown" label="Creator" size="sm" />
                    ) : group.role === "admin" ? (
                      <UserTag icon="shield" label="Admin" size="sm" />
                    ) : null}
                    {group.hasCurrent && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.62rem] shrink-0">
                        this device
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <span className="text-[var(--sub)] tabular-nums">
                      {group.sessions.length} session{group.sessions.length === 1 ? "" : "s"} last{" "}
                      {formatRelPast(group.latestAt)}
                    </span>
                    {showRevokeAll && (
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: group.hasCurrent
                              ? `revoke other devices for ${group.username}?`
                              : `revoke all sessions for ${group.username}?`,
                            description: group.hasCurrent
                              ? "All other active sessions on this account will be signed out."
                              : "This user will be signed out on every device immediately.",
                            confirmLabel: group.hasCurrent ? "revoke others" : "revoke all",
                            danger: true,
                            onConfirm: () =>
                              onRevokeUserSessions(group.userId, group.username, group.hasCurrent),
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[var(--error)]/12 text-[var(--error)] text-[0.68rem] cursor-pointer hover:bg-[var(--error)]/20 transition-colors"
                      >
                        {group.hasCurrent ? "revoke other devices" : "revoke all"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="tc-accordion-content" data-open={isOpen ? "true" : "false"}>
                  <div className="tc-accordion-inner">
                    <div className="border-t border-[var(--bg)] divide-y divide-[var(--bg)]/60">
                      {group.sessions.map((s) => (
                        <div
                          key={s.id}
                          className={`px-4 pl-11 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                            s.isCurrent ? "bg-[var(--main)]/[0.04]" : ""
                          }`}
                        >
                          <div
                            className="flex items-center gap-2.5 min-w-0 flex-1"
                            title={s.userAgent}
                          >
                            <SessionDeviceIcon type={s.deviceType} />
                            <span className="text-[var(--text)] truncate">
                              {s.browser || "Other"} / {s.os || "Other"}
                            </span>
                            <span className="text-[0.64rem] text-[var(--sub)] hidden sm:inline">
                              {s.deviceType || "desktop"}
                            </span>
                            {s.isCurrent && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.6rem] shrink-0">
                                current
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-4 text-[0.7rem] text-[var(--sub)] tabular-nums shrink-0">
                            <span title={new Date(s.createdAt).toLocaleString()}>
                              started {formatRelPast(s.createdAt)}
                            </span>
                            <span
                              className="hidden sm:inline"
                              title={new Date(s.expiresAt).toLocaleString()}
                            >
                              exp {formatRelFuture(s.expiresAt)}
                            </span>
                            {s.isCurrent ? (
                              <span className="text-[var(--main)] w-12 text-right">active</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void onRevokeSession(s.id)}
                                className="text-[var(--error)] hover:underline cursor-pointer w-12 text-right"
                              >
                                revoke
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--bg-alt)] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                <th className="py-2.5 px-4 font-normal">user</th>
                <th className="py-2.5 px-3 font-normal">device</th>
                <th className="hidden sm:table-cell py-2.5 px-3 font-normal text-right">started</th>
                <th className="py-2.5 px-3 font-normal text-right">expires</th>
                <th className="py-2.5 px-4 font-normal text-right">action</th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.map((s) => {
                const handle = (s.githubHandle || "").replace(/^@/, "").trim();
                const avatarSrc =
                  s.avatarUrl ||
                  (handle ? `https://github.com/${encodeURIComponent(handle)}.png?size=48` : "");
                return (
                  <tr
                    key={s.id}
                    className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35"
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--bg)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)]">
                          {avatarSrc ? (
                            <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <User size={11} />
                          )}
                        </span>
                        <span className="text-[var(--text)]">{s.username}</span>
                        {s.role === "admin" && (
                          <UserTag
                            icon={isCreatorUsername(s.username) ? "crown" : "shield"}
                            label={isCreatorUsername(s.username) ? "Creator" : "Admin"}
                            size="sm"
                          />
                        )}
                        {s.isCurrent && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] text-[0.6rem]">
                            current
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3" title={s.userAgent}>
                      <div className="flex items-center gap-2 text-[var(--text)]">
                        <SessionDeviceIcon type={s.deviceType} />
                        <span>
                          {s.browser || "Other"} / {s.os || "Other"}
                        </span>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] tabular-nums whitespace-nowrap">
                      {formatRelPast(s.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] tabular-nums whitespace-nowrap">
                      {formatRelFuture(s.expiresAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {s.isCurrent ? (
                        <span className="text-[var(--main)] text-[0.7rem]">active</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onRevokeSession(s.id)}
                          className="text-[var(--error)] hover:underline cursor-pointer"
                        >
                          revoke
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
