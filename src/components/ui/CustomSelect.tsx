"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";

export interface CustomSelectOption {
  value: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  swatch?: [string, string, string];
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "select...",
  searchable = false,
  searchPlaceholder = "search...",
  ariaLabel,
  className = "",
  buttonClassName = "",
  surface = "bg",
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  surface?: "bg" | "alt";
  disabled?: boolean;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);
  const lastCoordsRef = useRef(coords);
  if (open && coords) lastCoordsRef.current = coords;
  const { mounted: menuMounted, closing: menuClosing } = useAnimatedPresence(
    open && Boolean(coords),
    120
  );
  const activeCoords = open && coords ? coords : lastCoordsRef.current;

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [options, query]);

  const updatePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estHeight = Math.min(280, (searchable ? 46 : 0) + filtered.length * 36 + 16);
    const openUp = spaceBelow < estHeight && rect.top > estHeight;
    const width = Math.max(rect.width, 180);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      openUp,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, filtered.length, searchable]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const selIdx = Math.max(0, filtered.findIndex((o) => o.value === value));
    setHighlightIdx(selIdx);
    if (searchable) {
      window.setTimeout(() => searchRef.current?.focus(), 0);
    }

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyNav = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightIdx((i) => (i + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightIdx((i) => (i - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      const hit = filtered[highlightIdx];
      if (hit) handleSelect(hit.value);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyNav}
        className={`w-full flex items-center justify-between gap-2 rounded-lg ${
          surface === "alt" ? "bg-[var(--bg-alt)]" : "bg-[var(--bg)]"
        } text-[var(--text)] px-3 py-2 text-xs border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          open ? "border-[var(--main)]" : "border-[var(--sub-alt)]/55 hover:border-[var(--sub)]"
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.icon && (
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--sub)]">
              {selectedOption.icon}
            </span>
          )}
          {selectedOption?.swatch && (
            <span className="flex items-center gap-0.5 shrink-0">
              {selectedOption.swatch.map((hex, i) => (
                <span
                  key={i}
                  style={{ backgroundColor: hex }}
                  className="w-2 h-2 rounded-full"
                />
              ))}
            </span>
          )}
          <span className={selectedOption ? "truncate" : "text-[var(--sub)] truncate"}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-[var(--sub)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--main)]" : ""
          }`}
        />
      </button>

      {menuMounted &&
        activeCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            style={{
              position: "fixed",
              left: `${activeCoords.left}px`,
              width: `${activeCoords.width}px`,
              ...(activeCoords.openUp
                ? { bottom: `${window.innerHeight - activeCoords.top}px` }
                : { top: `${activeCoords.top}px` }),
            }}
            className={`z-[90] rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] shadow-[0_18px_48px_rgba(0,0,0,0.52)] overflow-hidden ${
              activeCoords.openUp ? "origin-bottom" : "origin-top"
            } ${menuClosing ? "tc-popover-out pointer-events-none" : "tc-popover-in"}`}
          >
            {searchable && (
              <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--sub-alt)]/60">
                <Search size={12} className="text-[var(--sub)] shrink-0" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHighlightIdx(0);
                  }}
                  onKeyDown={handleKeyNav}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--sub)] focus:outline-none no-focus-ring"
                />
              </div>
            )}
            <div className="max-h-60 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <div className="px-3 py-3 text-center text-[0.72rem] text-[var(--sub)]">
                  no matches
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightIdx;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                        isHighlighted
                          ? "bg-[var(--bg-alt)] text-[var(--text)]"
                          : "text-[var(--text)]/88 hover:bg-[var(--bg-alt)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        {opt.icon && (
                          <span
                            className={`inline-flex items-center justify-center shrink-0 ${
                              isSelected ? "text-[var(--main)]" : "text-[var(--sub)]"
                            }`}
                          >
                            {opt.icon}
                          </span>
                        )}
                        {opt.swatch && (
                          <span className="flex items-center gap-0.5 shrink-0">
                            {opt.swatch.map((hex, i) => (
                              <span
                                key={i}
                                style={{ backgroundColor: hex }}
                                className="w-2 h-2 rounded-full"
                              />
                            ))}
                          </span>
                        )}
                        <span className={isSelected ? "text-[var(--main)] font-medium truncate" : "truncate"}>
                          {opt.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {opt.hint && (
                          <span className="text-[0.66rem] text-[var(--sub)]">{opt.hint}</span>
                        )}
                        {isSelected && <Check size={12} className="text-[var(--main)]" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
