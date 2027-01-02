"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function CustomTooltip({
  heading,
  detail,
  className = "inline-flex items-center",
  disabled = false,
  children,
}: {
  heading: string;
  detail?: string;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; placement: "top" | "bottom" }>({
    left: 0,
    top: 0,
    placement: "top",
  });

  const updatePos = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const tipWidth = tipRef.current?.offsetWidth ?? 210;
    const tipHeight = tipRef.current?.offsetHeight ?? 48;
    const vw = window.innerWidth;
    const padding = 12;

    const centeredLeft = rect.left + rect.width / 2 - tipWidth / 2;
    const left = Math.max(padding, Math.min(vw - tipWidth - padding, centeredLeft));

    const placeTop = rect.top >= tipHeight + 14;
    const top = placeTop ? rect.top - tipHeight - 8 : rect.bottom + 8;

    setPos({
      left,
      top,
      placement: placeTop ? "top" : "bottom",
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    const id = requestAnimationFrame(updatePos);
    return () => cancelAnimationFrame(id);
  }, [open, updatePos]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <span
      ref={anchorRef}
      onMouseEnter={() => {
        if (!disabled) setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
      onMouseDown={() => setOpen(false)}
      onFocus={() => {
        if (!disabled) setOpen(true);
      }}
      onBlur={() => setOpen(false)}
      className={className}
    >
      {children}
      {open &&
        !disabled &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            style={{
              position: "fixed",
              left: `${pos.left}px`,
              top: `${pos.top}px`,
              zIndex: 90,
            }}
            data-placement={pos.placement}
            className="tc-tooltip-in pointer-events-none max-w-[220px] rounded-md bg-[var(--bg-alt)] px-2.5 py-1.5 text-left"
          >
            <div className="text-[0.72rem] font-medium text-[var(--main)] leading-snug">
              {heading}
            </div>
            {detail && (
              <div className="text-[0.68rem] text-[var(--sub)] leading-snug mt-0.5">
                {detail}
              </div>
            )}
          </div>,
          document.body
        )}
    </span>
  );
}
