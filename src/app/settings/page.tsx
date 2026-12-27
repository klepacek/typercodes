"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlignLeft,
  ChevronDown,
  Code2,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FastForward,
  Flame,
  Gamepad2,
  Gauge,
  Hash,
  Indent,
  Keyboard,
  List,
  MousePointer2,
  Palette,
  RotateCcw,
  RotateCw,
  Search,
  Shield,
  Square,
  Star,
  Trash2,
  Type,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { THEMES, applyThemeToDom } from "@/lib/themes";
import { LANGUAGES } from "@/lib/languages";
import { previewKeySound } from "@/lib/sound";
import { ScrollToTop } from "@/components/ScrollToTop";
import type {
  CaretStyle,
  ConfidenceMode,
  DifficultyMode,
  FunboxMode,
  HighlightMode,
  IndicateTyposMode,
  LiveMetricStyle,
  LiveProgressColor,
  LiveProgressStyle,
  PublicUser,
  QuickRestartMode,
  SmoothCaretSpeed,
  SoundOnErrorMode,
  SoundPack,
  StopOnErrorMode,
} from "@/lib/types";

type GroupId =
  | "behavior"
  | "input"
  | "sound"
  | "caret"
  | "appearance"
  | "theme"
  | "account"
  | "danger";

const GROUPS: Array<{ id: GroupId; label: string }> = [
  { id: "behavior", label: "behavior" },
  { id: "input", label: "input" },
  { id: "sound", label: "sound" },
  { id: "caret", label: "caret" },
  { id: "appearance", label: "appearance" },
  { id: "theme", label: "theme" },
  { id: "account", label: "account" },
  { id: "danger", label: "danger zone" },
];

const SOUND_PACKS: Array<{ id: SoundPack; label: string }> = [
  { id: "off", label: "off" },
  { id: "click", label: "click" },
  { id: "beep", label: "beep" },
  { id: "pop", label: "pop" },
  { id: "nk_creams", label: "nk creams" },
  { id: "typewriter", label: "typewriter" },
  { id: "osu", label: "osu" },
  { id: "hitmarker", label: "hitmarker" },
  { id: "sine", label: "sine" },
  { id: "sawtooth", label: "sawtooth" },
  { id: "square", label: "square" },
  { id: "triangle", label: "triangle" },
  { id: "mechanical", label: "mechanical" },
  { id: "soft", label: "soft" },
  { id: "cherry_brown", label: "cherry brown" },
  { id: "cherry_blue", label: "cherry blue" },
];

const FUNBOX_MODES: Array<{ id: FunboxMode; label: string; style?: React.CSSProperties }> = [
  { id: "none", label: "none" },
  { id: "all_caps", label: "ALL CAPS" },
  { id: "nospace", label: "nospace" },
  { id: "weakspot", label: "weakspot" },
  { id: "crt", label: "crt" },
  { id: "earthquake", label: "earthquake" },
  { id: "nausea", label: "nausea" },
  { id: "mirror", label: "mirror", style: { transform: "scaleX(-1)", display: "inline-block" } },
];

function SettingRow({
  icon,
  title,
  description,
  children,
  stack = false,
  visible = true,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  stack?: boolean;
  visible?: boolean;
}) {
  if (!visible) return null;
  if (stack) {
    return (
      <div className="flex flex-col gap-3 py-2">
        <div>
          <div className="flex items-center gap-2 text-[0.82rem] text-[var(--sub)]">
            <span className="shrink-0">{icon}</span>
            <span>{title}</span>
          </div>
          <p className="text-[0.82rem] text-[var(--text)]/90 mt-1 leading-snug">{description}</p>
        </div>
        <div>{children}</div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-4 md:gap-8 items-center py-2">
      <div>
        <div className="flex items-center gap-2 text-[0.82rem] text-[var(--sub)]">
          <span className="shrink-0">{icon}</span>
          <span>{title}</span>
        </div>
        <p className="text-[0.82rem] text-[var(--text)]/90 mt-1 leading-snug">{description}</p>
      </div>
      <div className="w-full">{children}</div>
    </div>
  );
}

function SegmentedButtons<T extends string | number>({
  options,
  value,
  onChange,
  columns,
}: {
  options: Array<{ id: T; label: string; style?: React.CSSProperties }>;
  value: T;
  onChange: (next: T) => void;
  columns?: number;
}) {
  const responsiveColClass =
    columns === 2
      ? "grid grid-cols-2 gap-2"
      : columns === 3
      ? "grid grid-cols-2 sm:grid-cols-3 gap-2"
      : columns === 4
      ? "grid grid-cols-2 sm:grid-cols-4 gap-2"
      : columns === 5
      ? "grid grid-cols-2 sm:grid-cols-5 gap-2"
      : columns && columns >= 6
      ? "grid grid-cols-2 sm:grid-cols-6 gap-2"
      : "flex flex-wrap sm:flex-nowrap gap-2";

  return (
    <div className={responsiveColClass}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={String(opt.id)}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`${active ? "tc-mt-btn-active" : "tc-mt-btn"} ${
              columns ? "w-full" : "flex-1"
            } text-[0.78rem] py-2 px-3 whitespace-nowrap`}
          >
            <span style={opt.style}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ToggleButtons({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <SegmentedButtons
      value={value ? "on" : "off"}
      onChange={(next) => onChange(next === "on")}
      options={[
        { id: "off", label: "off" },
        { id: "on", label: "on" },
      ]}
    />
  );
}

function AccordionGroup({
  id,
  label,
  open,
  onToggle,
  children,
}: {
  id: GroupId;
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section id={`group-${id}`} className="scroll-mt-8 flex flex-col gap-3">
      <button
        type="button"
        onClick={onToggle}
        className="w-fit flex items-center gap-2.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer no-focus-ring"
      >
        <ChevronDown
          size={22}
          strokeWidth={2.5}
          className={`transition-transform duration-200 ${open ? "rotate-0" : "-rotate-90"}`}
        />
        <h2 className="text-[1.5rem] font-normal tracking-tight">{label}</h2>
      </button>

      <div className="tc-accordion-content" data-open={open ? "true" : "false"}>
        <div className="tc-accordion-inner">
          <div className="flex flex-col gap-5 pt-1 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

function SettingsContent() {
  const { prefs, updatePrefs, resetPrefs, user, setUser } = useApp();

  const [search, setSearch] = useState("");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({
    behavior: true,
    input: true,
    sound: true,
    caret: true,
    appearance: true,
    theme: true,
    account: true,
    danger: true,
  });

  // Profile state
  const [bio, setBio] = useState(user?.bio ?? "");
  const [githubHandle, setGithubHandle] = useState(user?.githubHandle ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [activeSessions, setActiveSessions] = useState<number | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);

  // Data state
  const [confirmClearStep, setConfirmClearStep] = useState(false);
  const [dataStatus, setDataStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [configStatus, setConfigStatus] = useState<string | null>(null);

  useEffect(() => {
    setBio(user?.bio ?? "");
    setGithubHandle(user?.githubHandle ?? "");
  }, [user?.bio, user?.githubHandle]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/account?info=sessions", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ activeSessions?: number }>) : null))
      .then((d) => {
        if (d?.activeSessions !== undefined) setActiveSessions(d.activeSessions);
      })
      .catch(() => undefined);
  }, [user]);

  const toggleGroup = (id: GroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpToGroup = (id: GroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      document.getElementById(`group-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 20);
  };

  const q = search.trim().toLowerCase();
  const match = (...terms: string[]) => !q || terms.some((t) => t.toLowerCase().includes(q));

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

  const handleExportConfig = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(prefs, null, 2));
      setConfigStatus("Copied config JSON to clipboard.");
      window.setTimeout(() => setConfigStatus(null), 2000);
    } catch {
      setConfigStatus("Could not copy config JSON.");
    }
  };

  const handleImportConfig = () => {
    setImportDraft("");
    setImportModalOpen(true);
  };

  const handleConfirmImport = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = importDraft.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        updatePrefs(parsed as Partial<typeof prefs>);
        setConfigStatus("Imported settings successfully.");
        setImportModalOpen(false);
        window.setTimeout(() => setConfigStatus(null), 2000);
      }
    } catch {
      setConfigStatus("Invalid JSON format.");
      window.setTimeout(() => setConfigStatus(null), 2500);
    }
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto py-8 pb-20 flex flex-col gap-10">
      {/* Quick-jump navigation bar + search */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[0.78rem] text-[var(--sub)]">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => jumpToGroup(g.id)}
              className="hover:text-[var(--text)] transition-colors duration-125 cursor-pointer"
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="relative max-w-md w-full mx-auto">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settings..."
            className="tc-input pl-10 py-2.5 text-xs rounded-xl"
          />
        </div>
      </div>

      {/* 1. BEHAVIOR */}
      <AccordionGroup
        id="behavior"
        label="behavior"
        open={Boolean(q) || openGroups.behavior}
        onToggle={() => toggleGroup("behavior")}
      >
        <SettingRow
          icon={<Star size={13} />}
          title="difficulty"
          description="Normal is the classic typing test experience. Expert fails the test if you submit a space or newline with an incorrect word. Master fails on any single incorrect key."
          visible={match("difficulty", "normal", "expert", "master", "behavior")}
        >
          <SegmentedButtons<DifficultyMode>
            value={prefs.difficulty}
            onChange={(difficulty) => updatePrefs({ difficulty })}
            options={[
              { id: "normal", label: "normal" },
              { id: "expert", label: "expert" },
              { id: "master", label: "master" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<RotateCw size={13} />}
          title="quick restart"
          description='Press tab or esc to quickly restart the test. Selecting "esc" moves opening the command line search to the tab key.'
          visible={match("quick restart", "tab", "esc", "behavior")}
        >
          <SegmentedButtons<QuickRestartMode>
            value={prefs.quickRestart}
            onChange={(quickRestart) => updatePrefs({ quickRestart })}
            options={[
              { id: "off", label: "off" },
              { id: "esc", label: "esc" },
              { id: "tab", label: "tab" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<EyeOff size={13} />}
          title="blind mode"
          description="No errors or incorrect characters are highlighted while typing. Helps you focus on raw speed."
          visible={match("blind mode", "errors", "behavior")}
        >
          <ToggleButtons value={prefs.blindMode} onChange={(blindMode) => updatePrefs({ blindMode })} />
        </SettingRow>

        <SettingRow
          icon={<List size={13} />}
          title="single list command line"
          description='When enabled, pressing escape shows all commands immediately. Selecting "manual" keeps the clean Search... bar until you type.'
          visible={match("single list command line", "search", "escape", "behavior")}
        >
          <SegmentedButtons<"manual" | "on">
            value={prefs.singleListCommandLine}
            onChange={(singleListCommandLine) => updatePrefs({ singleListCommandLine })}
            options={[
              { id: "manual", label: "manual" },
              { id: "on", label: "on" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="min speed"
          description="Automatically fails and restarts a test if your speed drops below a threshold."
          visible={match("min speed", "wpm", "threshold", "behavior")}
        >
          <div className="flex flex-col gap-2">
            <input
              type="number"
              min={10}
              max={250}
              value={prefs.minSpeedWpm}
              onChange={(e) => updatePrefs({ minSpeedWpm: Math.max(10, Math.min(250, Number(e.target.value) || 60)) })}
              className="tc-input py-1.5 px-3 text-xs tabular-nums"
            />
            <SegmentedButtons<"off" | "custom">
              value={prefs.minSpeedMode}
              onChange={(minSpeedMode) => updatePrefs({ minSpeedMode })}
              options={[
                { id: "off", label: "off" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Flame size={13} />}
          title="min accuracy"
          description="Automatically fails and restarts a test if your accuracy falls below a threshold."
          visible={match("min accuracy", "acc", "threshold", "behavior")}
        >
          <div className="flex flex-col gap-2">
            <input
              type="number"
              min={50}
              max={100}
              value={prefs.minAccPercent}
              onChange={(e) => updatePrefs({ minAccPercent: Math.max(50, Math.min(100, Number(e.target.value) || 90)) })}
              className="tc-input py-1.5 px-3 text-xs tabular-nums"
            />
            <SegmentedButtons<"off" | "custom">
              value={prefs.minAccMode}
              onChange={(minAccMode) => updatePrefs({ minAccMode })}
              options={[
                { id: "off", label: "off" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="language"
          description="Change which programming language you want to type."
          visible={match("language", "programming", "default", "behavior")}
        >
          <CustomSelect
            ariaLabel="Default programming language"
            value={prefs.language}
            searchable
            searchPlaceholder="search language..."
            onChange={(val) => updatePrefs({ language: val as typeof prefs.language })}
            options={LANGUAGES.map((l) => ({
              value: l.id,
              label: l.name,
              hint: `.${l.short}`,
            }))}
            buttonClassName="bg-[var(--bg-alt)] py-2.5"
          />
        </SettingRow>

        <SettingRow
          icon={<Gamepad2 size={13} />}
          title="funbox"
          description="Special modes that alter code generation, visuals, or the behavior of the test."
          stack
          visible={match("funbox", "caps", "crt", "earthquake", "nausea", "mirror", "weakspot", "nospace", "behavior")}
        >
          <SegmentedButtons<FunboxMode>
            value={prefs.funbox}
            onChange={(funbox) => updatePrefs({ funbox })}
            columns={4}
            options={FUNBOX_MODES}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 2. INPUT */}
      <AccordionGroup
        id="input"
        label="input"
        open={Boolean(q) || openGroups.input}
        onToggle={() => toggleGroup("input")}
      >
        <SettingRow
          icon={<Square size={12} />}
          title="stop on error"
          description="Letter mode stops input when pressing any incorrect character. Word mode blocks advancing to the next token until mistakes are corrected."
          visible={match("stop on error", "word", "letter", "input")}
        >
          <SegmentedButtons<StopOnErrorMode>
            value={prefs.stopOnErrorMode}
            onChange={(stopOnErrorMode) =>
              updatePrefs({ stopOnErrorMode, stopOnError: stopOnErrorMode === "letter" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "word", label: "word" },
              { id: "letter", label: "letter" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Shield size={13} />}
          title="confidence mode"
          description="When enabled, you cannot backspace back into previous words or lines. Max disables backspace completely."
          visible={match("confidence mode", "backspace", "max", "input")}
        >
          <SegmentedButtons<ConfidenceMode>
            value={prefs.confidenceMode}
            onChange={(confidenceMode) => updatePrefs({ confidenceMode })}
            options={[
              { id: "off", label: "off" },
              { id: "on", label: "on" },
              { id: "max", label: "max" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="indicate typos"
          description='Shows typos you made. "replace" displays the wrong key you typed instead of the expected character.'
          visible={match("indicate typos", "replace", "input")}
        >
          <SegmentedButtons<IndicateTyposMode>
            value={prefs.indicateTypos}
            onChange={(indicateTypos) => updatePrefs({ indicateTypos })}
            options={[
              { id: "off", label: "off" },
              { id: "replace", label: "replace" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Indent size={13} />}
          title="auto indent on enter"
          description="Automatically skip leading indentation spaces after pressing enter."
          visible={match("auto indent", "enter", "input")}
        >
          <ToggleButtons value={prefs.autoIndent} onChange={(autoIndent) => updatePrefs({ autoIndent })} />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="ide auto-close pairs"
          description="Auto-complete matching (), {}, [], and quotes, and let you type past editor-closed delimiters without error or hesitation penalty."
          visible={match("auto-close", "pairs", "brackets", "input")}
        >
          <ToggleButtons
            value={prefs.autoClosePairs}
            onChange={(autoClosePairs) => updatePrefs({ autoClosePairs })}
          />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="syntax highlighting"
          description="Choose whether syntax colors appear as you type, upfront, or pure monochrome."
          visible={match("syntax highlighting", "typed", "full", "mono", "input")}
        >
          <SegmentedButtons<HighlightMode>
            value={prefs.highlightMode}
            onChange={(highlightMode) => updatePrefs({ highlightMode })}
            options={[
              { id: "typed", label: "typed" },
              { id: "full", label: "full" },
              { id: "mono", label: "mono" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<AlignLeft size={13} />}
          title="comments in generated code"
          description="Include realistic inline comments when synthesizing procedural snippets."
          visible={match("comments", "generated", "input")}
        >
          <ToggleButtons
            value={prefs.includeComments}
            onChange={(includeComments) => updatePrefs({ includeComments })}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="type annotations"
          description="Include structs, interfaces, records, and parameter types where supported."
          visible={match("type annotations", "types", "input")}
        >
          <ToggleButtons
            value={prefs.includeTypes}
            onChange={(includeTypes) => updatePrefs({ includeTypes })}
          />
        </SettingRow>

        <SettingRow
          icon={<Hash size={13} />}
          title="symbol density boost"
          description="Favor operators, brackets, ternaries, and bitwise syntax for harder drills."
          visible={match("symbol density", "symbols", "operators", "input")}
        >
          <ToggleButtons
            value={prefs.symbolBoost}
            onChange={(symbolBoost) => updatePrefs({ symbolBoost })}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 3. SOUND */}
      <AccordionGroup
        id="sound"
        label="sound"
        open={Boolean(q) || openGroups.sound}
        onToggle={() => toggleGroup("sound")}
      >
        <SettingRow
          icon={<Volume2 size={13} />}
          title="sound volume"
          description="Change the volume of the synthesized Web Audio keystroke effects."
          visible={match("sound volume", "volume", "sound")}
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-8">
              {prefs.soundVolume.toFixed(1)}
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.1}
              value={prefs.soundVolume}
              onChange={(e) => updatePrefs({ soundVolume: Number(e.target.value) })}
              className="flex-1 accent-[var(--main)] cursor-pointer"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Volume2 size={13} />}
          title="play sound on click"
          description="Plays a short synthesized mechanical or synth sound when you press a key. Click any option to preview."
          stack
          visible={match("play sound on click", "click", "sound", "mechanical", "typewriter", "cherry", "osu")}
        >
          <SegmentedButtons<SoundPack>
            value={prefs.soundPack}
            onChange={(soundPack) => {
              updatePrefs({ soundPack });
              previewKeySound(soundPack, prefs.soundVolume);
            }}
            columns={4}
            options={SOUND_PACKS}
          />
        </SettingRow>

        <SettingRow
          icon={<VolumeX size={13} />}
          title="play sound on error"
          description="Plays a short audio cue when you press an incorrect key."
          visible={match("play sound on error", "damage", "beep", "square", "sound")}
        >
          <SegmentedButtons<SoundOnErrorMode>
            value={prefs.soundOnError}
            onChange={(soundOnError) => {
              updatePrefs({ soundOnError });
              if (soundOnError !== "off") {
                void import("@/lib/sound").then((m) =>
                  m.playKeySound(prefs.soundPack, "err", prefs.soundVolume, soundOnError)
                );
              }
            }}
            options={[
              { id: "off", label: "off" },
              { id: "damage", label: "damage" },
              { id: "beep", label: "beep" },
              { id: "square", label: "square" },
            ]}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 4. CARET */}
      <AccordionGroup
        id="caret"
        label="caret"
        open={Boolean(q) || openGroups.caret}
        onToggle={() => toggleGroup("caret")}
      >
        <SettingRow
          icon={<MousePointer2 size={13} />}
          title="smooth caret"
          description="The caret will glide smoothly between characters and lines."
          visible={match("smooth caret", "slow", "medium", "fast", "caret")}
        >
          <SegmentedButtons<SmoothCaretSpeed>
            value={prefs.smoothCaretSpeed}
            onChange={(smoothCaretSpeed) =>
              updatePrefs({ smoothCaretSpeed, smoothCaret: smoothCaretSpeed !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "slow", label: "slow" },
              { id: "medium", label: "medium" },
              { id: "fast", label: "fast" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="caret style"
          description="Change the style of the caret during the test."
          stack
          visible={match("caret style", "line", "block", "outline", "underline", "caret")}
        >
          <SegmentedButtons<CaretStyle>
            value={prefs.caretStyle}
            onChange={(caretStyle) => updatePrefs({ caretStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "line", label: "default" },
              { id: "block", label: "block" },
              { id: "outline", label: "outline" },
              { id: "underline", label: "underline" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="pace caret"
          description='Displays a second ghost caret moving at a constant speed. "pb" uses your personal best for the current language.'
          visible={match("pace caret", "ghost", "pb", "custom", "caret")}
        >
          <div className="flex flex-col gap-2">
            {prefs.paceCaret === "custom" && (
              <input
                type="number"
                min={20}
                max={220}
                value={prefs.paceCaretWpm}
                onChange={(e) =>
                  updatePrefs({ paceCaretWpm: Math.max(20, Math.min(220, Number(e.target.value) || 80)) })
                }
                className="tc-input py-1.5 px-3 text-xs tabular-nums"
              />
            )}
            <SegmentedButtons<"off" | "pb" | "custom">
              value={prefs.paceCaret}
              onChange={(paceCaret) => updatePrefs({ paceCaret })}
              options={[
                { id: "off", label: "off" },
                { id: "pb", label: "pb" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="pace caret style"
          description="Change the shape of the ghost pace caret during the test."
          stack
          visible={match("pace caret style", "caret")}
        >
          <SegmentedButtons<CaretStyle>
            value={prefs.paceCaretStyle}
            onChange={(paceCaretStyle) => updatePrefs({ paceCaretStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "line", label: "default" },
              { id: "block", label: "block" },
              { id: "outline", label: "outline" },
              { id: "underline", label: "underline" },
            ]}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 5. APPEARANCE */}
      <AccordionGroup
        id="appearance"
        label="appearance"
        open={Boolean(q) || openGroups.appearance}
        onToggle={() => toggleGroup("appearance")}
      >
        <SettingRow
          icon={<AlignLeft size={13} />}
          title="smooth line scroll"
          description="When enabled, lines will scroll smoothly upward as you progress."
          visible={match("smooth line scroll", "scroll", "appearance")}
        >
          <ToggleButtons
            value={prefs.smoothLineScroll}
            onChange={(smoothLineScroll) => updatePrefs({ smoothLineScroll })}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="live progress style"
          description="Change the style of the timer/line counter during a test."
          stack
          visible={match("live progress style", "timer", "bar", "mini", "appearance")}
        >
          <SegmentedButtons<LiveProgressStyle>
            value={prefs.liveProgressStyle}
            onChange={(liveProgressStyle) => updatePrefs({ liveProgressStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "bar", label: "bar" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="live speed style"
          description="Change the style of the live WPM displayed during the test."
          visible={match("live speed style", "wpm", "appearance")}
        >
          <SegmentedButtons<LiveMetricStyle>
            value={prefs.liveSpeedStyle}
            onChange={(liveSpeedStyle) =>
              updatePrefs({ liveSpeedStyle, showLiveWpm: liveSpeedStyle !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="live accuracy style"
          description="Change the style of the live accuracy displayed during the test."
          visible={match("live accuracy style", "acc", "appearance")}
        >
          <SegmentedButtons<LiveMetricStyle>
            value={prefs.liveAccStyle}
            onChange={(liveAccStyle) =>
              updatePrefs({ liveAccStyle, showLiveAcc: liveAccStyle !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="live progress color"
          description="Change the color of the timer, progress bar, live speed, and accuracy text."
          visible={match("live progress color", "color", "appearance")}
        >
          <SegmentedButtons<LiveProgressColor>
            value={prefs.liveProgressColor}
            onChange={(liveProgressColor) => updatePrefs({ liveProgressColor })}
            options={[
              { id: "black", label: "black" },
              { id: "sub", label: "sub" },
              { id: "text", label: "text" },
              { id: "main", label: "main" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="live progress opacity"
          description="Change the opacity of the live timer, speed, and accuracy text."
          visible={match("live progress opacity", "opacity", "appearance")}
        >
          <SegmentedButtons<0.25 | 0.5 | 0.75 | 1>
            value={prefs.liveProgressOpacity}
            onChange={(liveProgressOpacity) => updatePrefs({ liveProgressOpacity })}
            options={[
              { id: 0.25, label: "0.25" },
              { id: 0.5, label: "0.5" },
              { id: 0.75, label: "0.75" },
              { id: 1, label: "1" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="font size"
          description={`Adjust the code canvas font size (${prefs.fontSize}px).`}
          visible={match("font size", "text", "appearance")}
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-10">
              {prefs.fontSize}px
            </span>
            <input
              type="range"
              min={16}
              max={38}
              value={prefs.fontSize}
              onChange={(e) => updatePrefs({ fontSize: Number(e.target.value) })}
              className="flex-1 accent-[var(--main)] cursor-pointer"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Hash size={13} />}
          title="line numbers"
          description="Show muted line numbers along the left gutter of the code canvas."
          visible={match("line numbers", "gutter", "appearance")}
        >
          <ToggleButtons
            value={prefs.lineNumbers}
            onChange={(lineNumbers) => updatePrefs({ lineNumbers })}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="whitespace indicators"
          description="Render subtle dots for spaces and newline glyphs."
          visible={match("whitespace", "dots", "appearance")}
        >
          <ToggleButtons
            value={prefs.showWhitespaces}
            onChange={(showWhitespaces) => updatePrefs({ showWhitespaces })}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="high contrast"
          description="Brightens untyped code against the background for easier reading on any theme."
          visible={match("high contrast", "readability", "bright", "untyped", "appearance")}
        >
          <ToggleButtons
            value={prefs.highContrast}
            onChange={(highContrast) => updatePrefs({ highContrast })}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="flip test colors"
          description="By default typed text is brighter than untyped text. Enable to flip the contrast."
          visible={match("flip test colors", "contrast", "appearance")}
        >
          <ToggleButtons
            value={prefs.flipTestColors}
            onChange={(flipTestColors) => updatePrefs({ flipTestColors })}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="colorful mode"
          description="Boost vivid syntax coloring across the entire typing canvas."
          visible={match("colorful mode", "syntax", "appearance")}
        >
          <ToggleButtons
            value={prefs.colorfulMode}
            onChange={(colorfulMode) => updatePrefs({ colorfulMode })}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 6. THEME */}
      <AccordionGroup
        id="theme"
        label="theme"
        open={Boolean(q) || openGroups.theme}
        onToggle={() => toggleGroup("theme")}
      >
        <p className="text-[0.8rem] text-[var(--sub)]">
          Hover any theme to preview it live. Click to save.
        </p>
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
          onMouseLeave={() => applyThemeToDom(prefs.theme)}
        >
          {THEMES.filter((t) => !q || t.name.toLowerCase().includes(q) || "theme".includes(q)).map(
            (theme) => {
              const active = prefs.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onMouseEnter={() => applyThemeToDom(theme.id)}
                  onClick={() => updatePrefs({ theme: theme.id })}
                  className={`flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg text-xs cursor-pointer transition-colors duration-125 ${
                    active ? "ring-2 ring-[var(--main)]" : "hover:ring-1 hover:ring-[var(--sub)]"
                  }`}
                  style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                >
                  <span className="truncate">{theme.name}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span
                      style={{ backgroundColor: theme.main }}
                      className="w-2.5 h-2.5 rounded-full"
                    />
                    <span
                      style={{ backgroundColor: theme.sub }}
                      className="w-2.5 h-2.5 rounded-full"
                    />
                    <span
                      style={{ backgroundColor: theme.text }}
                      className="w-2.5 h-2.5 rounded-full"
                    />
                  </span>
                </button>
              );
            }
          )}
        </div>
      </AccordionGroup>

      {/* 7. ACCOUNT & DATA */}
      <AccordionGroup
        id="account"
        label="account"
        open={Boolean(q) || openGroups.account}
        onToggle={() => toggleGroup("account")}
      >
        <SettingRow
          icon={<Database size={13} />}
          title="export / import config"
          description="Copy your typer.codes settings as JSON or paste a saved configuration."
          visible={match("export", "import", "config", "json", "account")}
        >
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportConfig}
                className="tc-mt-btn flex-1 py-2 text-xs"
              >
                export
              </button>
              <button
                type="button"
                onClick={handleImportConfig}
                className="tc-mt-btn flex-1 py-2 text-xs"
              >
                import
              </button>
            </div>
            {configStatus && <span className="text-xs text-[var(--main)]">{configStatus}</span>}
          </div>
        </SettingRow>

        {!user ? (
          <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm text-[var(--text)]">sign in to sync settings &amp; manage account</div>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                All typing settings above are saved automatically in this browser.
              </p>
            </div>
            <Link href="/login?next=/settings" className="tc-btn-primary text-xs py-2 shrink-0">
              sign in
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Public Profile */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-[var(--text)]">
                  <User size={14} className="text-[var(--main)]" />
                  <span>public profile</span>
                </div>
                <Link
                  href={`/u/${encodeURIComponent(user.username)}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--main)] hover:underline"
                >
                  view profile
                  <ExternalLink size={12} />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={user.username}
                  disabled
                  className="tc-input bg-[var(--bg)] opacity-60 cursor-not-allowed text-xs"
                />
                <input
                  type="text"
                  value={githubHandle}
                  onChange={(e) => setGithubHandle(e.target.value.replace(/^@/, ""))}
                  placeholder="github handle (without @)"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 220))}
                rows={2}
                placeholder="Short bio..."
                className="tc-input bg-[var(--bg)] text-xs resize-y"
              />
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`text-xs ${
                    profileStatus?.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {profileStatus?.text ?? ""}
                </span>
                <button type="submit" disabled={profileSaving} className="tc-btn-primary text-xs py-2">
                  {profileSaving ? "saving..." : "save profile"}
                </button>
              </div>
            </form>

            {/* Password */}
            <form
              onSubmit={handleUpdatePassword}
              className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3.5"
            >
              <div className="flex items-center gap-2 text-sm text-[var(--text)]">
                <Shield size={14} className="text-[var(--main)]" />
                <span>security</span>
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
                <button type="submit" disabled={passwordSaving} className="tc-btn-primary text-xs py-2">
                  {passwordSaving ? "updating..." : "update password"}
                </button>
              </div>
            </form>

            {/* Sessions & History Export */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm text-[var(--text)]">active sessions</div>
                  <p className="text-xs text-[var(--sub)] mt-0.5">
                    {activeSessions === null
                      ? "checking..."
                      : `${activeSessions} active session${activeSessions === 1 ? "" : "s"}`}
                  </p>
                  {sessionStatus && <p className="text-xs text-[var(--main)] mt-1">{sessionStatus}</p>}
                </div>
                <button
                  type="button"
                  onClick={handleRevokeOtherSessions}
                  className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2 w-fit"
                >
                  sign out other devices
                </button>
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm text-[var(--text)]">export history</div>
                  <p className="text-xs text-[var(--sub)] mt-0.5">
                    Download your test results and Syntax DNA data.
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href="/api/account?export=json" className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2">
                    <Download size={13} />
                    <span>json</span>
                  </a>
                  <a href="/api/account?export=csv" className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2">
                    <Download size={13} />
                    <span>csv</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </AccordionGroup>

      {/* 8. DANGER ZONE */}
      <AccordionGroup
        id="danger"
        label="danger zone"
        open={Boolean(q) || openGroups.danger}
        onToggle={() => toggleGroup("danger")}
      >
        <SettingRow
          icon={<RotateCcw size={13} />}
          title="reset settings"
          description="Restore all typing, caret, sound, and theme preferences to their defaults."
          visible={match("reset", "settings", "danger")}
        >
          <button type="button" onClick={resetPrefs} className="tc-mt-btn w-full py-2 text-xs">
            <RotateCcw size={13} />
            <span>reset settings</span>
          </button>
        </SettingRow>

        {user && (
          <SettingRow
            icon={<Trash2 size={13} />}
            title="clear test history"
            description="Permanently delete all saved typing results, streaks, and Syntax DNA history."
            visible={match("clear", "delete", "history", "danger")}
          >
            <div className="flex flex-col gap-2">
              {!confirmClearStep ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearStep(true);
                    setDataStatus(null);
                  }}
                  className="tc-mt-btn w-full py-2 text-xs text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
                >
                  <Trash2 size={13} />
                  <span>clear test history</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClearStep(false)}
                    className="tc-mt-btn flex-1 py-2 text-xs"
                  >
                    cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="flex-1 py-2 rounded-lg text-xs font-semibold bg-[var(--error)] text-white cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    confirm delete
                  </button>
                </div>
              )}
              {dataStatus && (
                <span
                  className={`text-xs ${
                    dataStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {dataStatus.text}
                </span>
              )}
            </div>
          </SettingRow>
        )}
      </AccordionGroup>

      <ScrollToTop />

      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 tc-modal-backdrop"
          onMouseDown={() => setImportModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmImport}
            role="dialog"
            aria-modal="true"
            aria-label="Import settings JSON"
            className="w-full max-w-md rounded-2xl bg-[var(--bg)] border border-[var(--sub-alt)] p-6 flex flex-col gap-4 shadow-2xl tc-modal-panel"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-medium text-[var(--text)]">import settings</h3>
            <p className="text-xs text-[var(--sub)]">
              Paste your exported typer.codes settings JSON below.
            </p>
            <textarea
              rows={6}
              value={importDraft}
              onChange={(e) => setImportDraft(e.target.value)}
              placeholder='{"theme": "serika-dark", ...}'
              className="tc-input bg-[var(--bg-alt)] text-xs font-mono-code resize-y"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="tc-btn-subtle text-xs py-2 px-4"
              >
                cancel
              </button>
              <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                import
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading settings...</div>}
    >
      <SettingsContent />
    </Suspense>
  );
}
