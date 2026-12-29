"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./AppContext";
import { applyThemeToDom } from "@/lib/themes";

const DISMISSED_POPUP_KEY = "typercodes:dismissed_troll_popup";
const DVD_COLORS = ["#ff5f6d", "#ffc371", "#56f09f", "#4facfe", "#c471ed", "#ffe066"];

function BouncingDvdLogo() {
  const elRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    let x = 40;
    let y = 80;
    let vx = 2.6;
    let vy = 2.2;
    let colorIdx = 0;

    const tick = () => {
      const el = elRef.current;
      if (el) {
        const w = el.offsetWidth || 132;
        const h = el.offsetHeight || 40;
        const maxX = Math.max(0, window.innerWidth - w);
        const maxY = Math.max(0, window.innerHeight - h);

        x += vx;
        y += vy;
        let bounced = false;
        if (x <= 0 || x >= maxX) {
          vx = -vx;
          x = Math.max(0, Math.min(maxX, x));
          bounced = true;
        }
        if (y <= 0 || y >= maxY) {
          vy = -vy;
          y = Math.max(0, Math.min(maxY, y));
          bounced = true;
        }
        if (bounced) {
          colorIdx = (colorIdx + 1) % DVD_COLORS.length;
          el.style.backgroundColor = DVD_COLORS[colorIdx]!;
        }
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={elRef}
      aria-hidden="true"
      style={{ backgroundColor: DVD_COLORS[0] }}
      className="fixed top-0 left-0 z-[65] pointer-events-none px-4 py-2 rounded-lg font-brand font-semibold text-sm text-[#111214] shadow-[0_14px_36px_rgba(0,0,0,0.42)] select-none will-change-transform"
    >
      typer.codes
    </div>,
    document.body
  );
}

function FlashbangOverlay({ active }: { active: boolean }) {
  const [flashOpacity, setFlashOpacity] = useState(0);
  const lastFlashRef = useRef(0);

  useEffect(() => {
    if (!active) {
      setFlashOpacity(0);
      return;
    }

    const triggerFlash = () => {
      const now = Date.now();
      if (now - lastFlashRef.current < 4500) return;
      lastFlashRef.current = now;
      setFlashOpacity(1);
      window.setTimeout(() => setFlashOpacity(0), 120);
    };

    // Immediate flash on activation
    triggerFlash();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        triggerFlash();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-hidden="true"
      style={{
        opacity: flashOpacity,
        transition: flashOpacity === 1 ? "opacity 60ms linear" : "opacity 2200ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="fixed inset-0 z-[80] bg-white pointer-events-none"
    />,
    document.body
  );
}

export function TrollOverlay() {
  const { activeTroll, prefs, partnerThemeDefs } = useApp();
  const [dismissedNonce, setDismissedNonce] = useState<string>("");

  useEffect(() => {
    try {
      setDismissedNonce(localStorage.getItem(DISMISSED_POPUP_KEY) || "");
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (activeTroll?.upsideDown) root.classList.add("tc-troll-upside-down");
    else root.classList.remove("tc-troll-upside-down");

    if (activeTroll?.comicFont) root.classList.add("tc-troll-comic");
    else root.classList.remove("tc-troll-comic");

    if (activeTroll?.rainbowChaos) root.classList.add("tc-troll-rainbow");
    else root.classList.remove("tc-troll-rainbow");

    if (activeTroll?.forceTheme) {
      applyThemeToDom(activeTroll.forceTheme, partnerThemeDefs);
    } else {
      applyThemeToDom(prefs.theme, partnerThemeDefs);
    }

    return () => {
      root.classList.remove("tc-troll-upside-down");
      root.classList.remove("tc-troll-comic");
      root.classList.remove("tc-troll-rainbow");
      applyThemeToDom(prefs.theme, partnerThemeDefs);
    };
  }, [
    activeTroll?.comicFont,
    activeTroll?.forceTheme,
    activeTroll?.rainbowChaos,
    activeTroll?.upsideDown,
    partnerThemeDefs,
    prefs.theme,
  ]);

  if (!activeTroll) return null;

  const showPopup = Boolean(
    activeTroll.popupMessage &&
      activeTroll.popupNonce &&
      dismissedNonce !== activeTroll.popupNonce
  );

  const dismissPopup = () => {
    if (!activeTroll.popupNonce) return;
    setDismissedNonce(activeTroll.popupNonce);
    try {
      localStorage.setItem(DISMISSED_POPUP_KEY, activeTroll.popupNonce);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <FlashbangOverlay active={Boolean(activeTroll.flashbang)} />
      {activeTroll.dvdLogo && <BouncingDvdLogo />}

      {activeTroll.bannerText && (
        <div className="w-full bg-[var(--main)] text-[var(--bg)] text-center text-xs font-medium px-4 py-2 select-none">
          {activeTroll.bannerText}
        </div>
      )}

      {showPopup &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="tc-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center px-4 bg-black/70"
            onMouseDown={dismissPopup}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Message"
              className="tc-modal-panel w-full max-w-md rounded-2xl bg-[var(--bg)] border-2 border-[var(--main)] p-6 flex flex-col gap-4 shadow-[0_14px_36px_rgba(0,0,0,0.42)]"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-[var(--text)] leading-relaxed whitespace-pre-wrap">
                {activeTroll.popupMessage}
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={dismissPopup}
                  className="tc-btn-primary text-xs py-2 px-4"
                >
                  ok
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
