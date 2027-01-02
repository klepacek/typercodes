"use client";

import { useEffect, useState } from "react";
import { Flag, Loader2, X } from "lucide-react";
import { safeJson } from "@/lib/http";

export type ReportTargetType = "user" | "result" | "snippet";

const REASON_OPTIONS: Record<ReportTargetType, string[]> = {
  user: [
    "suspected cheating or bot",
    "inappropriate username or bio",
    "harassment or spam",
    "other",
  ],
  result: [
    "suspected cheat or bot",
    "glitched or impossible score",
    "other",
  ],
  snippet: [
    "syntax error or invalid code",
    "broken formatting or unreadable indentation",
    "missing or misleading comment",
    "other",
  ],
};

export function ReportModal({
  open,
  targetType,
  targetId = "",
  targetUsername = "",
  title,
  metadata,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  targetType: ReportTargetType;
  targetId?: string;
  targetUsername?: string;
  title?: string;
  metadata?: Record<string, unknown>;
  onClose: () => void;
  onSubmitted?: () => void;
}) {
  const options = REASON_OPTIONS[targetType];
  const [reason, setReason] = useState<string>(options[0]!);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason(REASON_OPTIONS[targetType][0]!);
    setDetails("");
    setError(null);
    setDone(false);
  }, [open, targetType]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          targetUsername,
          reason,
          details,
          metadata,
        }),
      });
      const data = await safeJson<{ ok?: boolean; error?: string }>(res, {});
      if (!res.ok) {
        setError(data.error || "Could not submit report.");
        setBusy(false);
        return;
      }
      setDone(true);
      setBusy(false);
      onSubmitted?.();
      window.setTimeout(() => {
        onClose();
      }, 1100);
    } catch {
      setError("Network error while submitting report.");
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 tc-modal-backdrop"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || `Report ${targetType}`}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 p-5 flex flex-col gap-4 tc-modal-panel"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
            <Flag size={15} strokeWidth={1.85} className="text-[var(--error)]" />
            <span>{title || `Report ${targetType}`}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center text-sm text-[var(--main)]">
            Report submitted for admin review. Thanks for helping keep typer.codes clean.
          </div>
        ) : (
          <form onSubmit={submitReport} className="flex flex-col gap-3.5 text-xs">
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--sub)]">Reason</span>
              <div className="flex flex-col gap-1.5">
                {options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setReason(opt)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                      reason === opt
                        ? "bg-[var(--main)]/15 border-[var(--main)] text-[var(--text)] font-medium"
                        : "bg-[var(--bg)] border-[var(--sub-alt)]/55 text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--sub)]">Extra details (optional)</span>
              <textarea
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="What looked wrong or broken?"
                className="w-full rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/60 px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--sub)]/70 resize-none"
              />
            </div>

            {error && <p className="text-xs text-[var(--error)]">{error}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="tc-mt-btn text-xs py-2 px-3.5">
                cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="tc-btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5"
              >
                {busy && <Loader2 size={13} className="animate-spin" />}
                <span>submit report</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
