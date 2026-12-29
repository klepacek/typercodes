"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "confirm",
  cancelLabel = "cancel",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [domReady, setDomReady] = useState(false);
  const { mounted, closing } = useAnimatedPresence(open, 130);
  const lastContentRef = useRef({
    title,
    description,
    confirmLabel,
    cancelLabel,
    danger,
  });

  if (open) {
    lastContentRef.current = { title, description, confirmLabel, cancelLabel, danger };
  }
  const view = open
    ? { title, description, confirmLabel, cancelLabel, danger }
    : lastContentRef.current;

  useEffect(() => {
    setDomReady(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!loading) onCancel();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [loading, onCancel, open]);

  if (!domReady || !mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center px-4 py-6 bg-black/65 ${
        closing ? "tc-modal-backdrop-out pointer-events-none" : "tc-modal-backdrop"
      }`}
      onMouseDown={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={view.title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full max-w-[420px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-5 flex flex-col gap-4 ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
      >
        <div className="flex items-start gap-3">
          {view.danger && (
            <div className="w-8 h-8 rounded-lg bg-[var(--bg)] text-[var(--error)] flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle size={16} />
            </div>
          )}
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm font-medium text-[var(--text)]">{view.title}</h2>
            <p className="text-xs text-[var(--sub)] leading-relaxed">{view.description}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3.5"
          >
            {view.cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={
              view.danger
                ? "px-4 py-2 rounded-lg bg-[var(--error)] text-white text-xs font-medium cursor-pointer hover:opacity-90 disabled:opacity-50 transition-opacity"
                : "tc-btn-primary text-xs py-2 px-4"
            }
          >
            {loading ? "working..." : view.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
