"use client";

import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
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
      className="fixed bottom-5 right-5 z-40 w-[320px] max-w-[calc(100vw-2rem)] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-5 shadow-2xl"
    >
      <div className="flex items-center gap-2 text-base font-medium text-[var(--sub)] mb-2">
        <Cookie size={18} />
        <span>we use cookies by the way</span>
      </div>
      <p className="text-xs text-[var(--text)]/85 leading-relaxed mb-4">
        Local storage remembers your theme and typing preferences. Session cookies only run when you sign in.
      </p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => updatePrefs({ cookieConsent: "all" })}
          className="tc-btn-primary w-full py-2 text-xs"
        >
          accept all
        </button>
        <button
          type="button"
          onClick={() => updatePrefs({ cookieConsent: "essential" })}
          className="w-full py-2 rounded-lg bg-[var(--bg)] text-[var(--text)] text-xs hover:bg-[var(--sub-alt)] transition-colors cursor-pointer"
        >
          essential only
        </button>
      </div>
    </aside>
  );
}
