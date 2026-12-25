"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppContext";

export function CookieNotice() {
  const { prefs, updatePrefs, isTypingActive } = useApp();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || prefs.cookieConsent !== null || isTypingActive) return null;

  return (
    <aside
      aria-label="Cookie notice"
      className="tc-page-enter fixed bottom-14 right-5 z-40 w-[300px] max-w-[calc(100vw-2rem)] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-4 shadow-2xl"
    >
      <div className="text-sm font-medium text-[var(--text)] mb-1.5">
        cookies &amp; storage
      </div>
      <p className="text-xs text-[var(--sub)] leading-relaxed mb-3.5">
        Local storage saves your theme and typing settings. Session cookies are only set when you sign in.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => updatePrefs({ cookieConsent: "all" })}
          className="tc-btn-primary flex-1 py-1.5 text-xs"
        >
          accept all
        </button>
        <button
          type="button"
          onClick={() => updatePrefs({ cookieConsent: "essential" })}
          className="flex-1 py-1.5 rounded-lg bg-[var(--bg)] text-[var(--text)] text-xs hover:bg-[var(--sub-alt)] transition-colors cursor-pointer"
        >
          essential only
        </button>
      </div>
    </aside>
  );
}
