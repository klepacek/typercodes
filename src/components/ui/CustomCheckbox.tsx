"use client";

import { Check } from "lucide-react";

export function CustomCheckbox({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  className = "",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 text-left cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed group ${className}`}
    >
      <span
        className={`w-4 h-4 rounded-[5px] inline-flex items-center justify-center shrink-0 border transition-colors ${
          checked
            ? "bg-[var(--main)] border-[var(--main)] text-[var(--bg)]"
            : "bg-[var(--bg)] border-[var(--sub-alt)] group-hover:border-[var(--sub)] text-transparent"
        }`}
      >
        <Check size={11} strokeWidth={3} />
      </span>
      {label !== undefined && (
        <span className="text-xs text-[var(--text)]">{label}</span>
      )}
    </button>
  );
}
