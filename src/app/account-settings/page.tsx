"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Crown,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { DiscordIcon } from "@/components/SocialIcons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { safeJson } from "@/lib/http";
import type { PublicUser } from "@/lib/types";

type AccountTab = "account" | "authentication" | "danger";

export default function AccountSettingsPage() {
  const { user, setUser, clientHydrated, refreshAuth } = useApp();
  const [activeTab, setActiveTab] = useState<AccountTab>("account");

  // Profile fields
  const [githubHandle, setGithubHandle] = useState("");
  const [bio, setBio] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Privacy / leaderboard opt-out
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [lbSaving, setLbSaving] = useState(false);
  const [lbStatus, setLbStatus] = useState<string | null>(null);

  // Discord integration
  const [discordBusy, setDiscordBusy] = useState(false);
  const [discordStatus, setDiscordStatus] = useState<string | null>(null);

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Sessions
  const [activeSessions, setActiveSessions] = useState<number | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);

  // Danger zone
  const [dataStatus, setDataStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setGithubHandle(user.githubHandle || "");
    setBio(user.bio || "");
    fetch("/api/account?info=sessions", { cache: "no-store" })
      .then((r) => (r.ok ? safeJson<{ activeSessions?: number }>(r, {}) : null))
      .then((d) => {
        if (d && typeof d.activeSessions === "number") setActiveSessions(d.activeSessions);
      })
      .catch(() => undefined);

    fetch(`/api/profile/${encodeURIComponent(user.username)}`, { cache: "no-store" })
      .then((r) => (r.ok ? safeJson<{ privacy?: { showOnLeaderboard?: boolean } }>(r, {}) : null))
      .then((d) => {
        if (d?.privacy && typeof d.privacy.showOnLeaderboard === "boolean") {
          setShowOnLeaderboard(d.privacy.showOnLeaderboard);
        }
      })
      .catch(() => undefined);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileStatus(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ githubHandle, bio }),
      });
      const data = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !data.user) {
        setProfileStatus({ kind: "err", text: data.error || "Could not update profile." });
        return;
      }
      setUser(data.user);
      setProfileStatus({ kind: "ok", text: "Profile updated." });
    } catch {
      setProfileStatus({ kind: "err", text: "Network error." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleToggleLeaderboard = async () => {
    if (lbSaving) return;
    const next = !showOnLeaderboard;
    setLbSaving(true);
    setLbStatus(null);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privacy: { showOnLeaderboard: next } }),
      });
      if (!res.ok) {
        setLbStatus("Could not update leaderboard preference.");
        return;
      }
      setShowOnLeaderboard(next);
      setLbStatus(next ? "Account is visible on leaderboards." : "Opted out of public leaderboards.");
    } catch {
      setLbStatus("Network error.");
    } finally {
      setLbSaving(false);
    }
  };

  const handleSyncDiscord = async () => {
    setDiscordBusy(true);
    setDiscordStatus(null);
    try {
      const res = await fetch("/api/auth/discord/sync", { method: "POST" });
      const data = await safeJson<{ ok?: boolean; error?: string }>(res, {});
      if (!res.ok) {
        setDiscordStatus(data.error || "Could not sync Discord roles.");
        return;
      }
      setDiscordStatus("Discord roles synced.");
    } finally {
      setDiscordBusy(false);
    }
  };

  const handleDisconnectDiscord = async () => {
    setDiscordBusy(true);
    setDiscordStatus(null);
    try {
      const res = await fetch("/api/auth/discord/disconnect", { method: "POST" });
      if (res.ok) {
        await refreshAuth();
        setDiscordStatus("Discord disconnected.");
      }
    } finally {
      setDiscordBusy(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ kind: "err", text: "New passwords do not match." });
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok) {
        setPasswordStatus({ kind: "err", text: data.error || "Could not change password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setActiveSessions(1);
      setPasswordStatus({ kind: "ok", text: "Password updated. Other sessions signed out." });
    } catch {
      setPasswordStatus({ kind: "err", text: "Network error." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionStatus(null);
    const res = await fetch("/api/account?scope=other-sessions", { method: "DELETE" });
    const data = await safeJson<{ ok?: boolean; revoked?: number }>(res, {});
    if (res.ok && data.ok) {
      setActiveSessions(1);
      setSessionStatus(
        data.revoked ? `Signed out ${data.revoked} other device(s).` : "No other active sessions."
      );
    }
  };

  const handleClearHistory = async () => {
    setDataStatus(null);
    const res = await fetch("/api/account?scope=history", { method: "DELETE" });
    const data = await safeJson<{ ok?: boolean; deleted?: number; error?: string }>(res, {});
    if (res.ok && data.ok) {
      setDataStatus({ kind: "ok", text: `Cleared ${data.deleted ?? 0} saved result(s).` });
      await refreshAuth();
    } else {
      setDataStatus({ kind: "err", text: data.error || "Could not clear history." });
    }
  };

  if (clientHydrated && !user) {
    return (
      <div className="w-full max-w-[640px] mx-auto py-16">
        <div className="rounded-xl bg-[var(--bg-alt)] p-8 flex flex-col items-center text-center gap-4">
          <User size={28} strokeWidth={1.85} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">account settings</h1>
          <p className="text-sm text-[var(--sub)]">
            Sign in to manage your account, connected services, and security.
          </p>
          <Link href="/login?next=/account-settings" className="tc-btn-primary text-xs py-2.5 px-5">
            sign in
          </Link>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AccountTab; label: string; icon: React.ReactNode }> = [
    { id: "account", label: "account", icon: <User size={15} strokeWidth={1.85} /> },
    { id: "authentication", label: "authentication", icon: <KeyRound size={15} strokeWidth={1.85} /> },
    { id: "danger", label: "danger zone", icon: <AlertTriangle size={15} strokeWidth={1.85} /> },
  ];

  return (
    <div className="w-full max-w-[1180px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-normal text-[var(--text)] tracking-tight">account settings</h1>
          <p className="text-xs text-[var(--sub)] mt-0.5">
            manage your profile identity, integrations, security, and saved data
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/profile" className="tc-mt-btn text-xs py-2 px-3.5">
            <User size={13} />
            <span>profile</span>
          </Link>
          <Link href="/settings" className="tc-mt-btn text-xs py-2 px-3.5">
            <span>typing settings</span>
            <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-6 lg:gap-8 items-start">
        {/* Left sidebar matching Monkeytype layout */}
        <aside className="rounded-xl bg-[var(--bg-alt)] p-2 flex flex-row lg:flex-col gap-1 lg:sticky lg:top-8">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-[0.84rem] cursor-pointer transition-colors ${
                activeTab === item.id
                  ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                  : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg)]/45"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </aside>

        {/* Right content */}
        <div className="flex flex-col gap-5 min-w-0">
          {activeTab === "account" && (
            <>
              {/* Discord Integration */}
              <section className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                    <DiscordIcon size={15} />
                    <span>discord integration</span>
                  </div>
                  <p className="text-xs text-[var(--sub)] leading-relaxed max-w-xl">
                    {user?.discordId || user?.discordLinkedAt
                      ? `Connected as @${user.discordUsername || "discord"}. Your rank and OG/Partner roles sync automatically with the server.`
                      : "Connect your Discord account to automatically receive WPM rank roles, OG badges, and challenge notifications."}
                  </p>
                  {discordStatus && (
                    <span className="text-xs text-[var(--main)] mt-0.5">{discordStatus}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {user?.discordId || user?.discordLinkedAt ? (
                    <>
                      <button
                        type="button"
                        disabled={discordBusy}
                        onClick={() => void handleSyncDiscord()}
                        className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-4"
                      >
                        <RefreshCw size={13} className={discordBusy ? "animate-spin" : ""} />
                        <span>sync roles</span>
                      </button>
                      <button
                        type="button"
                        disabled={discordBusy}
                        onClick={() => void handleDisconnectDiscord()}
                        className="tc-mt-btn bg-[var(--bg)] text-[var(--error)] text-xs py-2 px-4"
                      >
                        unlink
                      </button>
                    </>
                  ) : (
                    <a
                      href="/api/auth/discord/connect"
                      className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-5"
                    >
                      link
                    </a>
                  )}
                </div>
              </section>

              {/* Profile details */}
              <form
                onSubmit={handleSaveProfile}
                className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                    <User size={15} className="text-[var(--main)]" />
                    <span>profile identity</span>
                  </div>
                  <span className="text-xs text-[var(--sub)]">{user?.email}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-[0.72rem] text-[var(--sub)]">username</span>
                    <input
                      type="text"
                      value={user?.username ?? ""}
                      disabled
                      className="tc-input bg-[var(--bg)] opacity-60 cursor-not-allowed text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[0.72rem] text-[var(--sub)]">github handle</span>
                    <input
                      type="text"
                      value={githubHandle}
                      onChange={(e) => setGithubHandle(e.target.value.replace(/^@/, ""))}
                      placeholder="username (without @)"
                      className="tc-input bg-[var(--bg)] text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[0.72rem] text-[var(--sub)]">bio</span>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 220))}
                    rows={2}
                    placeholder="Short bio..."
                    className="tc-input bg-[var(--bg)] text-xs resize-y"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-xs ${
                      profileStatus?.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {profileStatus?.text ?? ""}
                  </span>
                  <button type="submit" disabled={profileSaving} className="tc-btn-primary text-xs py-2 px-4">
                    {profileSaving ? "saving..." : "save profile"}
                  </button>
                </div>
              </form>

              {/* Leaderboard opt-out */}
              <section className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                    <Crown size={15} className="text-[var(--main)]" />
                    <span>{showOnLeaderboard ? "visible on leaderboards" : "opted out of leaderboards"}</span>
                  </div>
                  <p className="text-xs text-[var(--sub)] leading-relaxed max-w-xl">
                    Toggle whether your scores appear on public all time, daily, and weekly leaderboards.
                  </p>
                  {lbStatus && <span className="text-xs text-[var(--main)] mt-0.5">{lbStatus}</span>}
                </div>
                <button
                  type="button"
                  disabled={lbSaving}
                  onClick={() => void handleToggleLeaderboard()}
                  className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-5 shrink-0"
                >
                  {showOnLeaderboard ? "opt out" : "opt back in"}
                </button>
              </section>

              {/* Export history */}
              <section className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                    <Download size={15} className="text-[var(--main)]" />
                    <span>export history</span>
                  </div>
                  <p className="text-xs text-[var(--sub)]">
                    Download your full test history and Syntax DNA metrics.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href="/api/account?export=json" className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-4">
                    <Download size={13} />
                    <span>json</span>
                  </a>
                  <a href="/api/account?export=csv" className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-4">
                    <Download size={13} />
                    <span>csv</span>
                  </a>
                </div>
              </section>
            </>
          )}

          {activeTab === "authentication" && (
            <>
              <form
                onSubmit={handleUpdatePassword}
                className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4"
              >
                <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                  <Shield size={15} className="text-[var(--main)]" />
                  <span>change password</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="current password"
                    required
                    autoComplete="current-password"
                    className="tc-input bg-[var(--bg)] text-xs"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="new password (min 8)"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="tc-input bg-[var(--bg)] text-xs"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="confirm new password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="tc-input bg-[var(--bg)] text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`text-xs ${
                      passwordStatus?.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {passwordStatus?.text ?? ""}
                  </span>
                  <button type="submit" disabled={passwordSaving} className="tc-btn-primary text-xs py-2 px-4">
                    {passwordSaving ? "updating..." : "update password"}
                  </button>
                </div>
              </form>

              <section className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                    <LogOut size={15} className="text-[var(--main)]" />
                    <span>active sessions</span>
                  </div>
                  <p className="text-xs text-[var(--sub)]">
                    {activeSessions === null
                      ? "checking active sessions..."
                      : `${activeSessions} active session${activeSessions === 1 ? "" : "s"}`}
                  </p>
                  {sessionStatus && <span className="text-xs text-[var(--main)]">{sessionStatus}</span>}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "sign out other devices?",
                      description:
                        "Every other active session on your account will be revoked immediately. This device stays signed in.",
                      confirmLabel: "sign out others",
                      danger: true,
                      onConfirm: handleRevokeOtherSessions,
                    })
                  }
                  className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-4 shrink-0"
                >
                  sign out other devices
                </button>
              </section>
            </>
          )}

          {activeTab === "danger" && (
            <section className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2 text-sm text-[var(--text)] font-medium">
                  <Trash2 size={15} className="text-[var(--error)]" />
                  <span>clear test history</span>
                </div>
                <p className="text-xs text-[var(--sub)] leading-relaxed max-w-xl">
                  Permanently delete all saved typing results, personal bests, streaks, and Syntax DNA history.{" "}
                  <span className="text-[var(--error)]">You cannot undo this.</span>
                </p>
                {dataStatus && (
                  <span
                    className={`text-xs mt-1 ${
                      dataStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {dataStatus.text}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDataStatus(null);
                  setConfirmState({
                    title: "clear test history?",
                    description:
                      "Permanently delete all saved typing results, personal bests, streaks, and Syntax DNA history for your account.",
                    confirmLabel: "clear history",
                    danger: true,
                    onConfirm: handleClearHistory,
                  });
                }}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-4 text-[var(--error)] hover:bg-[var(--error)] hover:text-white shrink-0"
              >
                <Trash2 size={13} />
                <span>clear history</span>
              </button>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onCancel={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
            setConfirmState(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
