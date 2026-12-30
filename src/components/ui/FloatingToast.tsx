"use client";

import { createPortal } from "react-dom";
import { AlertCircle, Check, X } from "lucide-react";

export interface FloatingToastData {
  kind: "ok" | "err";
  text: string;
}

export function FloatingToast({
  toast,
  onDismiss,
}: {
  toast: FloatingToastData | null;
  onDismiss?: () => void;
}) {
  if (!toast || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[70] pointer-events-auto"
    >
      <div
        className={`rounded-lg bg-[var(--bg-alt)] border px-3.5 py-2.5 text-xs flex items-center gap-2.5 max-w-[340px] tc-tooltip-in ${
          toast.kind === "ok"
            ? "border-[var(--main)]/40 text-[var(--text)]"
            : "border-[var(--error)]/45 text-[var(--error)]"
        }`}
      >
        {toast.kind === "ok" ? (
          <Check size={14} strokeWidth={2.2} className="text-[var(--main)] shrink-0" />
        ) : (
          <AlertCircle size={14} strokeWidth={2} className="shrink-0" />
        )}
        <span className="leading-snug">{toast.text}</span>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="ml-1 p-0.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
          >
            <X size={13} strokeWidth={2} />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
