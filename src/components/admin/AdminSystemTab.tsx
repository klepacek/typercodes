"use client";

import { RefreshCw } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";

export type SystemActionType =
  | "purge_expired_sessions"
  | "clear_rate_limits"
  | "purge_reset_tokens"
  | "purge_verification_codes"
  | "prune_analytics"
  | "prune_guest_runs"
  | "purge_read_notifications"
  | "purge_orphan_replays"
  | "flush_caches";

export interface SystemInfoData {
  version: string;
  driver: "d1" | "sqlite";
  dbPingMs: number;
  caches: {
    settingsCached: boolean;
    announcementsCached: boolean;
    ttlSec: number;
  };
  counts: {
    users: number;
    bannedUsers: number;
    sessions: number;
    activeSessions: number;
    expiredSessions: number;
    testResults: number;
    guestResults: number;
    flaggedResults: number;
    emailVerificationCodes: number;
    analyticsEvents: number;
    announcements: number;
    activeAnnouncements: number;
    githubSources: number;
    snippetCache: number;
    rateLimits: number;
    expiredRateLimits: number;
    passwordResetTokens: number;
    expiredResetTokens: number;
    auditLogs: number;
    oauthAccounts: number;
    userNotifications?: number;
    resultReplays?: number;
  };
}

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminSystemTabProps {
  systemInfo: SystemInfoData | null;
  systemLoading: boolean;
  appVersion: string;
  pruneDays: number;
  onPruneDaysChange: (days: number) => void;
  onRefresh: () => void;
  onRunAction: (action: SystemActionType) => Promise<void> | void;
  onSendStreakReminders: () => Promise<void> | void;
  onSendTestStreakEmail: () => Promise<void> | void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

export function AdminSystemTab({
  systemInfo,
  systemLoading,
  appVersion,
  pruneDays,
  onPruneDaysChange,
  onRefresh,
  onRunAction,
  onSendStreakReminders,
  onSendTestStreakEmail,
  askConfirm,
}: AdminSystemTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
          <div className="text-[0.68rem] text-[var(--sub)]">version</div>
          <div className="text-2xl font-medium text-[var(--main)] tabular-nums">
            {systemInfo?.version || appVersion}
          </div>
          <div className="text-[0.64rem] text-[var(--sub)]">
            {systemInfo?.driver === "d1" ? "Cloudflare D1" : systemInfo?.driver || "checking..."}
          </div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
          <div className="text-[0.68rem] text-[var(--sub)]">db latency</div>
          <div className="text-2xl font-medium text-[var(--main)] tabular-nums">
            {systemInfo ? `${systemInfo.dbPingMs}ms` : "—"}
          </div>
          <div className="text-[0.64rem] text-[var(--sub)]">SELECT 1 ping</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
          <div className="text-[0.68rem] text-[var(--sub)]">active sessions</div>
          <div className="text-2xl font-medium text-[var(--text)] tabular-nums">
            {systemInfo?.counts.activeSessions ?? "—"}
          </div>
          <div className="text-[0.64rem] text-[var(--sub)]">
            {systemInfo?.counts.expiredSessions ?? 0} expired
          </div>
        </div>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-0.5">
          <div className="text-[0.68rem] text-[var(--sub)]">verify codes</div>
          <div className="text-2xl font-medium text-[var(--text)] tabular-nums">
            {systemInfo?.counts.emailVerificationCodes ?? "—"}
          </div>
          <div className="text-[0.64rem] text-[var(--sub)]">pending signups</div>
        </div>
      </div>

      {/* Table row counts */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--sub)]">database table counts</span>
          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
          >
            <RefreshCw size={12} className={systemLoading ? "animate-spin" : ""} />
            <span>refresh</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            { k: "users", v: systemInfo?.counts.users ?? 0, sub: `${systemInfo?.counts.bannedUsers ?? 0} banned` },
            { k: "sessions", v: systemInfo?.counts.sessions ?? 0, sub: `${systemInfo?.counts.expiredSessions ?? 0} expired` },
            { k: "test_results", v: systemInfo?.counts.testResults ?? 0, sub: `${systemInfo?.counts.guestResults ?? 0} guest` },
            { k: "email_verify", v: systemInfo?.counts.emailVerificationCodes ?? 0 },
            { k: "analytics_events", v: systemInfo?.counts.analyticsEvents ?? 0 },
            { k: "announcements", v: systemInfo?.counts.announcements ?? 0, sub: `${systemInfo?.counts.activeAnnouncements ?? 0} active` },
            { k: "github_sources", v: systemInfo?.counts.githubSources ?? 0 },
            { k: "snippet_cache", v: systemInfo?.counts.snippetCache ?? 0 },
            { k: "rate_limits", v: systemInfo?.counts.rateLimits ?? 0, sub: `${systemInfo?.counts.expiredRateLimits ?? 0} expired` },
            { k: "reset_tokens", v: systemInfo?.counts.passwordResetTokens ?? 0, sub: `${systemInfo?.counts.expiredResetTokens ?? 0} expired` },
            { k: "audit_logs", v: systemInfo?.counts.auditLogs ?? 0 },
            { k: "oauth_accounts", v: systemInfo?.counts.oauthAccounts ?? 0 },
            { k: "user_notifications", v: systemInfo?.counts.userNotifications ?? 0 },
            { k: "result_replays", v: systemInfo?.counts.resultReplays ?? 0 },
          ].map((row) => (
            <div key={row.k} className="rounded-lg bg-[var(--bg)] px-3 py-2.5 flex flex-col gap-0.5">
              <span className="text-[0.66rem] text-[var(--sub)] font-mono-code">{row.k}</span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-[var(--text)] tabular-nums">{row.v}</span>
                {row.sub && <span className="text-[0.62rem] text-[var(--sub)] tabular-nums">{row.sub}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cleanup & Cache Actions */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-xs text-[var(--sub)]">maintenance &amp; cleanup</h2>
            <p className="text-[0.7rem] text-[var(--sub)]">
              isolate cache ttl: {systemInfo?.caches.ttlSec ?? 60}s | settings:{" "}
              {systemInfo?.caches.settingsCached ? "warm" : "cold"} | announcements:{" "}
              {systemInfo?.caches.announcementsCached ? "warm" : "cold"}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--sub)]">prune window:</span>
            <CustomSelect
              ariaLabel="Prune age in days"
              value={String(pruneDays)}
              onChange={(v) => onPruneDaysChange(Number(v))}
              className="min-w-[115px]"
              buttonClassName="py-1 text-[0.72rem]"
              options={[
                { value: "30", label: "30 days" },
                { value: "60", label: "60 days" },
                { value: "90", label: "90 days" },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => void onRunAction("purge_expired_sessions")}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>purge expired sessions</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.expiredSessions ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onRunAction("clear_rate_limits")}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>clear rate limits</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.rateLimits ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onRunAction("purge_reset_tokens")}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>purge reset tokens</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.expiredResetTokens ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onRunAction("purge_verification_codes")}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>purge expired verify codes</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.emailVerificationCodes ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onRunAction("flush_caches")}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>flush isolate caches</span>
            <span className="text-[var(--sub)]">now</span>
          </button>
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: `prune analytics older than ${pruneDays} days?`,
                description:
                  "This permanently deletes older analytics event rows from D1.",
                confirmLabel: "prune analytics",
                danger: true,
                onConfirm: () => onRunAction("prune_analytics"),
              })
            }
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>prune analytics (&gt;{pruneDays}d)</span>
            <span className="text-[var(--sub)]">run</span>
          </button>
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: `prune guest runs older than ${pruneDays} days?`,
                description:
                  "This permanently deletes anonymous guest test results older than the selected window.",
                confirmLabel: "prune guest runs",
                danger: true,
                onConfirm: () => onRunAction("prune_guest_runs"),
              })
            }
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>prune guest runs (&gt;{pruneDays}d)</span>
            <span className="text-[var(--sub)]">run</span>
          </button>
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: `purge read notifications older than ${pruneDays} days?`,
                description:
                  "Deletes already-read user notifications older than the selected window.",
                confirmLabel: "purge read",
                danger: true,
                onConfirm: () => onRunAction("purge_read_notifications"),
              })
            }
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>purge read notifications (&gt;{pruneDays}d)</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.userNotifications ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: "purge orphan replay blobs?",
                description:
                  "Deletes stored keystroke replays whose parent test_result no longer exists.",
                confirmLabel: "purge orphans",
                danger: true,
                onConfirm: () => onRunAction("purge_orphan_replays"),
              })
            }
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>purge orphan replays</span>
            <span className="text-[var(--main)] tabular-nums">
              {systemInfo?.counts.resultReplays ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onSendStreakReminders()}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>send streak reminders</span>
            <span className="text-[var(--main)]">email</span>
          </button>
          <button
            type="button"
            onClick={() => void onSendTestStreakEmail()}
            className="tc-btn-subtle bg-[var(--bg)] justify-between py-2.5 px-3.5"
          >
            <span>send test streak email</span>
            <span className="text-[var(--main)]">preview</span>
          </button>
        </div>
      </div>
    </div>
  );
}
