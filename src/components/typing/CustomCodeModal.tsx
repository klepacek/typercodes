"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";

interface CustomCodeModalProps {
  open: boolean;
  onClose: () => void;
  urlDraft: string;
  onUrlDraftChange: (value: string) => void;
  codeDraft: string;
  onCodeDraftChange: (value: string) => void;
  error: string | null;
  busy?: boolean;
  onSubmit: () => void;
  focusTarget?: "github" | "code";
}

export function CustomCodeModal({
  open,
  onClose,
  urlDraft,
  onUrlDraftChange,
  codeDraft,
  onCodeDraftChange,
  error,
  busy = false,
  onSubmit,
  focusTarget = "code",
}: CustomCodeModalProps) {
  const { mounted, closing } = useAnimatedPresence(open, 150);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const codeAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      if (focusTarget === "github") {
        urlInputRef.current?.focus();
      } else {
        codeAreaRef.current?.focus();
      }
    }, 20);
    return () => window.clearTimeout(t);
  }, [open, focusTarget]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      data-state={closing ? "closed" : "open"}
      className="tc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Custom code snippet"
        data-state={closing ? "closed" : "open"}
        className="tc-modal-panel w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-4 sm:p-6 flex flex-col gap-4"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium text-[var(--text)]">
            {focusTarget === "github" ? "import from github" : "custom code"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
          >
            close
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-[var(--sub)]">
            import from a GitHub repo (`owner/repo`) or file URL (optional)
          </label>
          <input
            ref={urlInputRef}
            type="text"
            value={urlDraft}
            onChange={(e) => onUrlDraftChange(e.target.value)}
            placeholder="encode/httpx  or  https://github.com/owner/repo/blob/main/src/index.ts"
            className="tc-input text-xs"
          />
          {error && urlDraft.trim() && (
            <div className="text-xs text-[var(--error)] pt-0.5">{error}</div>
          )}
        </div>

        <div className="text-center text-[0.7rem] text-[var(--sub)]">or paste code directly</div>

        <textarea
          ref={codeAreaRef}
          value={codeDraft}
          onChange={(e) => onCodeDraftChange(e.target.value)}
          rows={8}
          placeholder="Paste any code snippet you want to practice..."
          className="tc-input text-xs font-mono-code resize-y"
        />

        {error && !urlDraft.trim() && <div className="text-xs text-[var(--error)]">{error}</div>}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="tc-btn-subtle text-xs">
            cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onSubmit}
            className="tc-btn-primary text-xs"
          >
            {busy ? "importing..." : "use snippet"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
