"use client";

import { createPortal } from "react-dom";
import { CustomNumberInput } from "@/components/ui/CustomNumberInput";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";

interface CustomAmountModalProps {
  open: boolean;
  mode: "time" | "lines";
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onApply: (clampedValue: number) => void;
}

export function CustomAmountModal({
  open,
  mode,
  value,
  onChange,
  onClose,
  onApply,
}: CustomAmountModalProps) {
  const { mounted, closing } = useAnimatedPresence(open, 150);

  if (!mounted || typeof document === "undefined") return null;

  const isTime = mode === "time";

  return createPortal(
    <div
      data-state={closing ? "closed" : "open"}
      className="tc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
      onMouseDown={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = Math.floor(Number(value));
          const clamped = isTime
            ? Math.max(5, Math.min(600, Number.isFinite(val) ? val : 30))
            : Math.max(4, Math.min(60, Number.isFinite(val) ? val : 12));
          onApply(clamped);
          onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={isTime ? "Custom duration" : "Custom line count"}
        data-state={closing ? "closed" : "open"}
        className="tc-modal-panel w-full max-w-xs max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-4 sm:p-5 flex flex-col gap-4"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="text-sm font-medium text-[var(--text)]">
          {isTime ? "custom test duration (seconds)" : "custom line count"}
        </div>
        <CustomNumberInput
          value={Number(value) || (isTime ? 30 : 12)}
          min={isTime ? 5 : 4}
          max={isTime ? 600 : 60}
          step={isTime ? 5 : 1}
          suffix={isTime ? "sec" : "lines"}
          ariaLabel={isTime ? "Custom duration" : "Custom line count"}
          onChange={(n) => onChange(String(n))}
          autoFocus
        />
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="tc-btn-subtle text-xs py-2">
            cancel
          </button>
          <button type="submit" className="tc-btn-primary text-xs py-2">
            apply
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
