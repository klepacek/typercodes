"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Database,
  Download,
  ExternalLink,
  Keyboard,
  Palette,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { THEMES } from "@/lib/themes";
import { LANGUAGES } from "@/lib/languages";
import type { CaretStyle, HighlightMode, PublicUser, SoundPack } from "@/lib/types";

type SettingsTab = "typing" | "theme" | "profile" | "security" | "data";

const VALID_TABS = new Set<SettingsTab>(["typing", "theme", "profile", "security", "data"]);

function ToggleRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
      <div>
        <div className="text-sm text-[var(--text)]">{label}</div>
        <div className="text-xs text-[var(--sub)] mt-0.5">{description}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`px-3.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
            !value
              ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
              : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          off
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`px-3.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
            value
              ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
              : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          on
        </button>
      </div>
    </div>
  );
}

function SignInPrompt({ tab }: { tab: SettingsTab }) {
  return (
    <div className="rounded-xl bg-[var(--bg-alt)] p-8 text-center flex flex-col items-center gap-3">
      <div className="text-sm text-[var(--text)]">sign in to manage your {tab}</div>
      <p className="text-xs text-[var(--sub)] max-w-sm">
        Your typing and theme settings are saved automatically in this browser. Sign in to edit your profile, password, and sessions.
      </p>
      <Link href={`/login?next=${encodeURIComponent(`/settings?tab=${tab}`)}`} className="tc-btn-primary text-xs mt-1">
        sign in
      </Link>
    </div>
  );
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { prefs, updatePrefs, resetPrefs, user, setUser } = useApp();

  const rawTab = searchParams.get("tab") as SettingsTab | null;
  const activeTab: SettingsTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : "typing";

  const switchTab = (next: SettingsTab) => {
    router.replace(`/settings?tab=${next}`, { scroll: false });
  };

  // Profile form state (strictly separate from security)
  const [bio, setBio] = useState(user?.bio ?? "");
  const [githubHandle, setGithubHandle] = useState(user?.githubHandle ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Security form state (dedicated tab)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [activeSessions, setActiveSessions] = useState<number | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);

  // Data tab state (inline 2-step danger confirmation, zero browser confirm popups)
  const [confirmClearStep, setConfirmClearStep] = useState(false);
  const [dataStatus, setDataStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setBio(user?.bio ?? "");
    setGithubHandle(user?.githubHandle ?? "");
  }, [user?.bio, user?.githubHandle]);

  useEffect(() => {
    if (activeTab !== "security" || !user) return;
    fetch("/api/account?info=sessions", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ activeSessions?: number }>) : null))
      .then((d) => {
        if (d?.activeSessions !== undefined) setActiveSessions(d.activeSessions);
      })
      .catch(() => undefined);
  }, [activeTab, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    setProfileSaving(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, githubHandle }),
      });
      const j = (await res.json().catch(() => ({}))) as { user?: PublicUser; error?: string };
      if (!res.ok) {
        setProfileStatus({ kind: "err", text: j.error || "Could not save profile." });
        return;
      }
      if (j.user) setUser(j.user);
      setProfileStatus({ kind: "ok", text: "Profile saved." });
    } catch {
      setProfileStatus({ kind: "err", text: "Network error while saving profile." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    if (newPassword.length < 8) {
      setPasswordStatus({ kind: "err", text: "New password must be at least 8 characters." });
      return;
    }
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
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPasswordStatus({ kind: "err", text: j.error || "Could not update password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordStatus({ kind: "ok", text: "Password updated." });
    } catch {
      setPasswordStatus({ kind: "err", text: "Network error while updating password." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionStatus(null);
    const res = await fetch("/api/account?scope=other-sessions", { method: "DELETE" });
    const j = (await res.json().catch(() => ({}))) as { revoked?: number };
    if (res.ok) {
      const revoked = j.revoked ?? 0;
      setActiveSessions(1);
      setSessionStatus(
        revoked > 0
          ? `Signed out ${revoked} other device${revoked === 1 ? "" : "s"}.`
          : "No other active sessions found."
      );
    }
  };

  const handleClearHistory = async () => {
    setDataStatus(null);
    const res = await fetch("/api/account?scope=history", { method: "DELETE" });
    const j = (await res.json().catch(() => ({}))) as { deleted?: number };
    setConfirmClearStep(false);
    if (res.ok) {
      setDataStatus({
        kind: "ok",
        text: `Cleared ${j.deleted ?? 0} saved test result${j.deleted === 1 ? "" : "s"}.`,
      });
    } else {
      setDataStatus({ kind: "err", text: "Could not clear test history." });
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: "typing", label: "typing", icon: <Keyboard size={14} /> },
    { id: "theme", label: "theme", icon: <Palette size={14} /> },
    { id: "profile", label: "profile", icon: <User size={14} /> },
    { id: "security", label: "security", icon: <Shield size={14} /> },
    { id: "data", label: "data", icon: <Database size={14} /> },
  ];

  return (
    <div className="w-full max-w-[920px] mx-auto py-8 flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Settings size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">settings</h1>
        </div>
        <div className="text-xs text-[var(--sub)]">
          {user ? `signed in as ${user.username}` : "saved locally in this browser"}
        </div>
      </div>

      {/* Organized section tabs */}
      <nav
        aria-label="Settings sections"
        className="flex flex-wrap items-center gap-1.5 bg-[var(--bg-alt)] p-1.5 rounded-lg"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                active
                  ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                  : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB: TYPING */}
      {activeTab === "typing" && (
        <div className="flex flex-col gap-10">
          <section>
            <h2 className="text-sm text-[var(--main)] mb-2">code &amp; generator</h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">default language</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">
                  language loaded when opening a fresh session
                </div>
              </div>
              <select
                value={prefs.language}
                onChange={(e) => updatePrefs({ language: e.target.value as typeof prefs.language })}
                style={{ width: "auto" }}
                className="tc-input min-w-[160px] text-xs py-2 px-3"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">syntax highlighting</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">
                  choose whether syntax colors appear as you type, upfront, or monochrome
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(["typed", "full", "mono"] as HighlightMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updatePrefs({ highlightMode: m })}
                    className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                      prefs.highlightMode === m
                        ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                        : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="auto indent on enter"
              description="automatically skip leading indentation spaces after pressing enter"
              value={prefs.autoIndent}
              onChange={(autoIndent) => updatePrefs({ autoIndent })}
            />
            <ToggleRow
              label="line numbers"
              description="show muted line numbers along the left gutter of the code canvas"
              value={prefs.lineNumbers}
              onChange={(lineNumbers) => updatePrefs({ lineNumbers })}
            />
            <ToggleRow
              label="whitespace indicators"
              description="render subtle dots for spaces and brighter newline glyphs"
              value={prefs.showWhitespaces}
              onChange={(showWhitespaces) => updatePrefs({ showWhitespaces })}
            />
            <ToggleRow
              label="comments in generated code"
              description="include realistic inline comments when synthesizing procedural snippets"
              value={prefs.includeComments}
              onChange={(includeComments) => updatePrefs({ includeComments })}
            />
            <ToggleRow
              label="type annotations"
              description="include structs, interfaces, records, and parameter types where supported"
              value={prefs.includeTypes}
              onChange={(includeTypes) => updatePrefs({ includeTypes })}
            />
            <ToggleRow
              label="symbol density boost"
              description="favor operators, brackets, ternaries, and bitwise syntax for harder drills"
              value={prefs.symbolBoost}
              onChange={(symbolBoost) => updatePrefs({ symbolBoost })}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">font size</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">
                  code canvas text size ({prefs.fontSize}px)
                </div>
              </div>
              <input
                type="range"
                min={16}
                max={38}
                value={prefs.fontSize}
                onChange={(e) => updatePrefs({ fontSize: Number(e.target.value) })}
                className="w-44 accent-[var(--main)]"
              />
            </div>
          </section>

          <section>
            <h2 className="text-sm text-[var(--main)] mb-2">behavior &amp; caret</h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">caret style</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">visual cursor shape on the typing canvas</div>
              </div>
              <div className="flex items-center gap-2">
                {(["line", "block", "underline", "outline"] as CaretStyle[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => updatePrefs({ caretStyle: s })}
                    className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                      prefs.caretStyle === s
                        ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                        : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="smooth caret"
              description="glide the caret smoothly between characters"
              value={prefs.smoothCaret}
              onChange={(smoothCaret) => updatePrefs({ smoothCaret })}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">pace caret (ghost cursor)</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">
                  race a secondary muted caret at your personal best or a target WPM
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(["off", "pb", "custom"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updatePrefs({ paceCaret: mode })}
                    className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                      prefs.paceCaret === mode
                        ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                        : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {mode === "pb" ? "personal best" : mode}
                  </button>
                ))}
              </div>
            </div>

            {prefs.paceCaret === "custom" && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
                <div>
                  <div className="text-sm text-[var(--text)]">pace caret speed</div>
                  <div className="text-xs text-[var(--sub)] mt-0.5">{prefs.paceCaretWpm} wpm</div>
                </div>
                <input
                  type="range"
                  min={30}
                  max={180}
                  value={prefs.paceCaretWpm}
                  onChange={(e) => updatePrefs({ paceCaretWpm: Number(e.target.value) })}
                  className="w-44 accent-[var(--main)]"
                />
              </div>
            )}

            <ToggleRow
              label="ide auto-close pairs"
              description="automatically complete matching (), {}, [], and quotes while typing"
              value={prefs.autoClosePairs}
              onChange={(autoClosePairs) => updatePrefs({ autoClosePairs })}
            />
            <ToggleRow
              label="stop on error"
              description="block cursor advancement until the expected character is typed correctly"
              value={prefs.stopOnError}
              onChange={(stopOnError) => updatePrefs({ stopOnError })}
            />
            <ToggleRow
              label="strict restart mode"
              description="instantly restart the run on any mistake for perfection drills"
              value={prefs.strictMode}
              onChange={(strictMode) => updatePrefs({ strictMode })}
            />
          </section>

          <section>
            <h2 className="text-sm text-[var(--main)] mb-2">sound</h2>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
              <div>
                <div className="text-sm text-[var(--text)]">keystroke audio</div>
                <div className="text-xs text-[var(--sub)] mt-0.5">
                  synthesized Web Audio clicks — zero audio file latency
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(["off", "mechanical", "soft", "typewriter"] as SoundPack[]).map((pack) => (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => updatePrefs({ soundPack: pack })}
                    className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                      prefs.soundPack === pack
                        ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                        : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {pack}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB: THEME */}
      {activeTab === "theme" && (
        <section className="flex flex-col gap-4">
          <p className="text-xs text-[var(--sub)]">
            Pick a color palette for the typing canvas, charts, and exported PNG result cards.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {THEMES.map((theme) => {
              const active = prefs.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => updatePrefs({ theme: theme.id })}
                  className={`flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg text-xs cursor-pointer transition-all ${
                    active ? "ring-2 ring-[var(--main)]" : "hover:opacity-90"
                  }`}
                  style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                >
                  <span className="truncate">{theme.name}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span style={{ backgroundColor: theme.main }} className="w-2.5 h-2.5 rounded-full" />
                    <span style={{ backgroundColor: theme.sub }} className="w-2.5 h-2.5 rounded-full" />
                    <span style={{ backgroundColor: theme.text }} className="w-2.5 h-2.5 rounded-full" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: PROFILE (Strictly public profile details) */}
      {activeTab === "profile" &&
        (!user ? (
          <SignInPrompt tab="profile" />
        ) : (
          <form onSubmit={handleSaveProfile} className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">public profile</h2>
                <p className="text-xs text-[var(--sub)] mt-0.5">
                  Shown on your developer stats page and leaderboards.
                </p>
              </div>
              <Link
                href={`/u/${encodeURIComponent(user.username)}`}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--main)] hover:underline"
              >
                view public profile
                <ExternalLink size={12} />
              </Link>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">username</label>
              <input
                type="text"
                value={user.username}
                disabled
                className="tc-input bg-[var(--bg)] opacity-60 cursor-not-allowed text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--sub)]">
                <label>bio</label>
                <span>{bio.length} / 220</span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 220))}
                rows={3}
                placeholder="What stack do you build with?"
                className="tc-input bg-[var(--bg)] text-xs resize-y"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">github handle</label>
              <div className="flex items-center rounded-lg bg-[var(--bg)] border border-transparent focus-within:border-[var(--main)] transition-colors">
                <span className="pl-3.5 pr-1 text-xs text-[var(--sub)] select-none">@</span>
                <input
                  type="text"
                  value={githubHandle}
                  onChange={(e) => setGithubHandle(e.target.value.replace(/^@/, ""))}
                  placeholder="username"
                  className="w-full bg-transparent py-2.5 pr-3.5 text-xs text-[var(--text)] placeholder:text-[var(--sub)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs">
                {profileStatus && (
                  <span className={profileStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"}>
                    {profileStatus.text}
                  </span>
                )}
              </div>
              <button type="submit" disabled={profileSaving} className="tc-btn-primary text-xs py-2">
                {profileSaving ? "saving..." : "save profile"}
              </button>
            </div>
          </form>
        ))}

      {/* TAB: SECURITY (Dedicated password & sessions workspace) */}
      {activeTab === "security" &&
        (!user ? (
          <SignInPrompt tab="security" />
        ) : (
          <div className="flex flex-col gap-6">
            <form onSubmit={handleUpdatePassword} className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">change password</h2>
                <p className="text-xs text-[var(--sub)] mt-0.5">
                  Use at least 8 characters.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[var(--sub)]">current password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--sub)]">new password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="tc-input bg-[var(--bg)] text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--sub)]">confirm new password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="tc-input bg-[var(--bg)] text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs">
                  {passwordStatus && (
                    <span className={passwordStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"}>
                      {passwordStatus.text}
                    </span>
                  )}
                </div>
                <button type="submit" disabled={passwordSaving} className="tc-btn-primary text-xs py-2">
                  {passwordSaving ? "updating..." : "update password"}
                </button>
              </div>
            </form>

            <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">active sessions</h2>
                <p className="text-xs text-[var(--sub)] mt-0.5">
                  {activeSessions === null
                    ? "checking active sessions..."
                    : `${activeSessions} active session${activeSessions === 1 ? "" : "s"} on this account`}
                </p>
                {sessionStatus && (
                  <p className="text-xs text-[var(--main)] mt-1.5">{sessionStatus}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleRevokeOtherSessions}
                className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 shrink-0"
              >
                sign out other devices
              </button>
            </div>
          </div>
        ))}

      {/* TAB: DATA (Exports, reset preferences, danger zone) */}
      {activeTab === "data" && (
        <div className="flex flex-col gap-6">
          {user && (
            <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4">
              <div>
                <h2 className="text-sm font-medium text-[var(--text)]">export history</h2>
                <p className="text-xs text-[var(--sub)] mt-0.5">
                  Download your complete typing test history and Syntax DNA data anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a href="/api/account?export=json" className="tc-btn-subtle bg-[var(--bg)] text-xs py-2">
                  <Download size={14} />
                  download json
                </a>
                <a href="/api/account?export=csv" className="tc-btn-subtle bg-[var(--bg)] text-xs py-2">
                  <Download size={14} />
                  download csv
                </a>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-[var(--text)]">reset typing preferences</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                Restore default theme, font size, caret style, and generator options.
              </p>
            </div>
            <button type="button" onClick={resetPrefs} className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 shrink-0">
              <RotateCcw size={14} />
              reset preferences
            </button>
          </div>

          {user && (
            <div className="rounded-xl bg-[var(--error-extra)]/25 border border-[var(--error)]/35 p-6 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-medium text-[var(--error)]">danger zone</h2>
                  <p className="text-xs text-[var(--sub)] mt-0.5">
                    Permanently delete all saved test results, streaks, and Syntax DNA history.
                  </p>
                </div>
                {!confirmClearStep ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearStep(true);
                      setDataStatus(null);
                    }}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 text-[var(--error)] hover:bg-[var(--error)]/15 shrink-0"
                  >
                    <Trash2 size={14} />
                    clear test history
                  </button>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmClearStep(false)}
                      className="tc-btn-subtle bg-[var(--bg)] text-xs py-2"
                    >
                      cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--error)] text-white cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      confirm delete
                    </button>
                  </div>
                )}
              </div>
              {dataStatus && (
                <p className={`text-xs ${dataStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"}`}>
                  {dataStatus.text}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
