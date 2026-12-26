"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./AppContext";
import { applyThemeToDom } from "@/lib/themes";

const DISMISSED_POPUP_KEY = "typercodes:dismissed_troll_popup";

export function TrollOverlay() {
  const { activeTroll, prefs } = useApp();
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

    if (activeTroll?.forceTheme) {
      applyThemeToDom(activeTroll.forceTheme);
    } else {
      applyThemeToDom(prefs.theme);
    }

    return () => {
      root.classList.remove("tc-troll-upside-down");
      root.classList.remove("tc-troll-comic");
      applyThemeToDom(prefs.theme);
    };
  }, [activeTroll?.comicFont, activeTroll?.forceTheme, activeTroll?.upsideDown, prefs.theme]);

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
              className="tc-modal-panel w-full max-w-md rounded-2xl bg-[var(--bg)] border-2 border-[var(--main)] p-6 flex flex-col gap-4 shadow-2xl"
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
