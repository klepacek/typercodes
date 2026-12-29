"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { LANGUAGES } from "@/lib/languages";
import { safeJson } from "@/lib/http";
import { CustomSelect } from "./CustomSelect";
import { CustomCheckbox } from "./CustomCheckbox";
import { PlayerPicker } from "./PlayerPicker";

export interface AdminScoreInitial {
  id?: string;
  userId?: string | null;
  username?: string;
  language: string;
  mode: string;
  subMode: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  isFlagged?: boolean;
  flagReason?: string | null;
}

export interface AdminScoreModalProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: AdminScoreInitial | null;
  lockedUser?: { id: string; username: string };
  users?: Array<{
    id: string;
    username: string;
    role: string;
    avatarUrl?: string;
    githubHandle?: string;
  }>;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}

const MODE_OPTIONS = [
  { value: "time", label: "time" },
  { value: "lines", label: "lines" },
  { value: "snippet", label: "snippet" },
  { value: "github", label: "github" },
  { value: "daily", label: "daily" },
  { value: "zen", label: "zen" },
  { value: "custom", label: "custom" },
];

export function AdminScoreModal({
  open,
  mode,
  initial,
  lockedUser,
  users = [],
  onClose,
  onSaved,
}: AdminScoreModalProps) {
  const [userId, setUserId] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [testMode, setTestMode] = useState("time");
  const [subMode, setSubMode] = useState("30");
  const [wpm, setWpm] = useState("85");
  const [rawWpm, setRawWpm] = useState("88");
  const [accuracy, setAccuracy] = useState("98.5");
  const [consistency, setConsistency] = useState("92");
  const [durationSec, setDurationSec] = useState("30");
  const [isFlagged, setIsFlagged] = useState(false);
  const [flagReason, setFlagReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setUserId(lockedUser?.id ?? initial?.userId ?? "");
    setLanguage(initial?.language || "typescript");
    setTestMode(initial?.mode || "time");
    setSubMode(initial?.subMode || "30");
    setWpm(initial ? String(Math.round(initial.wpm * 10) / 10) : "85");
    setRawWpm(initial ? String(Math.round(initial.rawWpm * 10) / 10) : "88");
    setAccuracy(initial ? String(Math.round(initial.accuracy * 10) / 10) : "98.5");
    setConsistency(initial ? String(Math.round(initial.consistency * 10) / 10) : "92");
    setDurationSec(initial ? String(Math.round(initial.durationSec)) : "30");
    setIsFlagged(Boolean(initial?.isFlagged));
    setFlagReason(initial?.flagReason ?? "");
  }, [open, initial, lockedUser?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (!saving) onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, saving, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const wpmNum = Number(wpm);
    const rawWpmNum = Number(rawWpm || wpm);
    const accNum = Number(accuracy);
    const consNum = Number(consistency);
    const durNum = Number(durationSec);

    if (!Number.isFinite(wpmNum) || wpmNum < (mode === "create" ? 1 : 0) || wpmNum > 500) {
      setError(`WPM must be between ${mode === "create" ? 1 : 0} and 500.`);
      return;
    }
    if (!Number.isFinite(rawWpmNum) || rawWpmNum < 0 || rawWpmNum > 500) {
      setError("Raw WPM must be between 0 and 500.");
      return;
    }
    if (!Number.isFinite(accNum) || accNum < 0 || accNum > 100) {
      setError("Accuracy must be between 0 and 100.");
      return;
    }
    if (!Number.isFinite(consNum) || consNum < 0 || consNum > 100) {
      setError("Consistency must be between 0 and 100.");
      return;
    }
    if (!Number.isFinite(durNum) || durNum < 1 || durNum > 3600) {
      setError("Duration must be between 1 and 3600 seconds.");
      return;
    }

    setSaving(true);
    try {
      const targetUrl =
        mode === "edit" && initial?.id
          ? `/api/admin/results/${encodeURIComponent(initial.id)}`
          : "/api/admin/results";
      const method = mode === "edit" ? "PATCH" : "POST";

      const payload =
        mode === "edit"
          ? {
              language,
              mode: testMode,
              subMode: subMode.trim() || testMode,
              wpm: wpmNum,
              rawWpm: rawWpmNum,
              accuracy: accNum,
              consistency: consNum,
              durationSec: durNum,
              isFlagged,
              flagReason: isFlagged ? flagReason.trim() || "flagged by admin" : null,
              ...(!lockedUser && users.length > 0 ? { reassignUserId: userId || null } : {}),
            }
          : {
              userId: lockedUser ? lockedUser.id : userId || null,
              language,
              mode: testMode,
              subMode: subMode.trim() || testMode,
              wpm: wpmNum,
              rawWpm: rawWpmNum,
              accuracy: accNum,
              consistency: consNum,
              durationSec: durNum,
              isFlagged,
              flagReason: isFlagged ? flagReason.trim() || "flagged by admin" : null,
            };

      const res = await fetch(targetUrl, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await safeJson<{ error?: string }>(res, {});
      if (!res.ok) {
        setError(json.error || `Could not ${mode === "edit" ? "update" : "create"} score.`);
        return;
      }

      await onSaved(
        mode === "edit"
          ? `Score updated (${Math.round(wpmNum)} wpm).`
          : `Score added (${Math.round(wpmNum)} wpm).`
      );
      onClose();
    } catch {
      setError("Network error saving score.");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center px-4 py-6 bg-black/70 tc-modal-backdrop"
      onMouseDown={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "edit" ? "Edit score" : "Add score"}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-4 sm:p-6 flex flex-col gap-4 tc-modal-panel"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-[var(--text)]">
            {mode === "edit" ? "edit test score" : "add test score"}
            {lockedUser ? (
              <span className="ml-2 text-xs font-normal text-[var(--sub)]">
                for {lockedUser.username}
              </span>
            ) : mode === "edit" && initial?.username ? (
              <span className="ml-2 text-xs font-normal text-[var(--sub)]">
                by {initial.username}
              </span>
            ) : null}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close score dialog"
            className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {!lockedUser && users.length > 0 && (
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">
              {mode === "edit" ? "owner (leave blank for guest)" : "player (leave blank for guest)"}
            </label>
            <PlayerPicker
              value={userId}
              onChange={setUserId}
              users={users}
              allowGlobal
              placeholder="guest / unassigned"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">language</label>
            <CustomSelect
              ariaLabel="Score language"
              value={language}
              searchable
              searchPlaceholder="language..."
              onChange={setLanguage}
              surface="alt"
              buttonClassName="py-2 text-xs"
              options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">mode</label>
            <CustomSelect
              ariaLabel="Score mode"
              value={testMode}
              onChange={setTestMode}
              surface="alt"
              buttonClassName="py-2 text-xs"
              options={MODE_OPTIONS}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">sub-mode</label>
            <input
              type="text"
              maxLength={24}
              value={subMode}
              onChange={(e) => setSubMode(e.target.value)}
              placeholder="30"
              className="tc-input bg-[var(--bg-alt)] text-xs py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">wpm</label>
            <input
              type="number"
              step="0.1"
              min={mode === "create" ? 1 : 0}
              max={500}
              required
              value={wpm}
              onChange={(e) => setWpm(e.target.value)}
              className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">raw wpm</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={500}
              value={rawWpm}
              onChange={(e) => setRawWpm(e.target.value)}
              className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">accuracy %</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={100}
              required
              value={accuracy}
              onChange={(e) => setAccuracy(e.target.value)}
              className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[0.68rem] text-[var(--sub)]">consistency %</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={consistency}
              onChange={(e) => setConsistency(e.target.value)}
              className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1 col-span-2 sm:col-span-1">
            <label className="text-[0.68rem] text-[var(--sub)]">duration (s)</label>
            <input
              type="number"
              step="1"
              min={1}
              max={3600}
              value={durationSec}
              onChange={(e) => setDurationSec(e.target.value)}
              className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
            />
          </div>
        </div>

        <div className="rounded-lg bg-[var(--bg-alt)] p-3 flex flex-col gap-2.5">
          <CustomCheckbox
            checked={isFlagged}
            onChange={setIsFlagged}
            label="mark as flagged"
          />
          {isFlagged && (
            <input
              type="text"
              maxLength={180}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="flag reason"
              className="tc-input bg-[var(--bg)] text-xs py-1.5"
            />
          )}
        </div>

        {error && <div className="text-xs text-[var(--error)]">{error}</div>}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="tc-btn-subtle text-xs py-2 px-3"
          >
            cancel
          </button>
          <button type="submit" disabled={saving} className="tc-btn-primary text-xs py-2 px-4">
            {saving ? "saving..." : mode === "edit" ? "save score" : "add score"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
