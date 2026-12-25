"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Code2,
  Crown,
  Info,
  Palette,
  Search,
  Settings,
  Shield,
  Sparkles,
  User,
  Volume2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { LANGUAGES } from "@/lib/languages";
import { THEMES, applyThemeToDom } from "@/lib/themes";
import type { CaretStyle, HighlightMode, SoundPack } from "@/lib/types";

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  active?: boolean;
  swatch?: [string, string, string];
  icon?: React.ReactNode;
  action: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const {
    paletteOpen,
    setPaletteOpen,
    paletteInitialView,
    prefs,
    updatePrefs,
    siteSettings,
    user,
  } = useApp();

  const [view, setView] = useState<"root" | "language" | "theme" | "caret" | "pace" | "sound" | "highlight">("root");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (paletteOpen) {
      setView(paletteInitialView);
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [paletteOpen, paletteInitialView]);

  const items: PaletteItem[] = useMemo(() => {
    if (view === "language") {
      const enabled = new Set(siteSettings.enabledLanguages);
      return LANGUAGES.filter((l) => enabled.has(l.id)).map((lang) => ({
        id: `lang-${lang.id}`,
        label: lang.name,
        hint: `.${lang.short}`,
        active: prefs.language === lang.id,
        action: () => {
          updatePrefs({ language: lang.id });
          setPaletteOpen(false);
        },
      }));
    }

    if (view === "theme") {
      return THEMES.map((theme) => ({
        id: `theme-${theme.id}`,
        label: theme.name,
        active: prefs.theme === theme.id,
        swatch: [theme.bg, theme.main, theme.text],
        action: () => {
          updatePrefs({ theme: theme.id });
          setPaletteOpen(false);
        },
      }));
    }

    if (view === "caret") {
      const styles: CaretStyle[] = ["line", "block", "underline", "outline"];
      return styles.map((s) => ({
        id: `caret-${s}`,
        label: s,
        active: prefs.caretStyle === s,
        action: () => {
          updatePrefs({ caretStyle: s });
          setPaletteOpen(false);
        },
      }));
    }

    if (view === "highlight") {
      const modes: Array<{ id: HighlightMode; label: string; hint: string }> = [
        { id: "typed", label: "typed only", hint: "syntax color appears as you type" },
        { id: "full", label: "full syntax", hint: "subtle highlighting from start" },
        { id: "mono", label: "monochrome", hint: "pure monkeytype contrast" },
      ];
      return modes.map((m) => ({
        id: `hl-${m.id}`,
        label: m.label,
        hint: m.hint,
        active: prefs.highlightMode === m.id,
        action: () => {
          updatePrefs({ highlightMode: m.id });
          setPaletteOpen(false);
        },
      }));
    }

    if (view === "pace") {
      const modes: Array<{ id: "off" | "pb" | "custom"; label: string; hint: string }> = [
        { id: "off", label: "off", hint: "hide ghost pace caret" },
        { id: "pb", label: "personal best", hint: "race your PB for this language" },
        { id: "custom", label: `custom (${prefs.paceCaretWpm} wpm)`, hint: "adjust target WPM in settings" },
      ];
      return modes.map((m) => ({
        id: `pace-${m.id}`,
        label: m.label,
        hint: m.hint,
        active: prefs.paceCaret === m.id,
        action: () => {
          updatePrefs({ paceCaret: m.id });
          setPaletteOpen(false);
        },
      }));
    }

    if (view === "sound") {
      const packs: SoundPack[] = ["off", "mechanical", "soft", "typewriter"];
      return packs.map((p) => ({
        id: `sound-${p}`,
        label: p,
        active: prefs.soundPack === p,
        action: () => {
          updatePrefs({ soundPack: p });
          setPaletteOpen(false);
        },
      }));
    }

    const base: PaletteItem[] = [
      {
        id: "open-lang",
        label: "language...",
        hint: prefs.language,
        icon: <Code2 size={15} />,
        action: () => {
          setView("language");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "open-theme",
        label: "theme...",
        hint: prefs.theme.replace(/-/g, " "),
        icon: <Palette size={15} />,
        action: () => {
          setView("theme");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "open-highlight",
        label: "syntax highlighting...",
        hint: prefs.highlightMode,
        icon: <Sparkles size={15} />,
        action: () => {
          setView("highlight");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "open-caret",
        label: "caret style...",
        hint: prefs.caretStyle,
        icon: <ChevronRight size={15} />,
        action: () => {
          setView("caret");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "open-sound",
        label: "key sound...",
        hint: prefs.soundPack,
        icon: <Volume2 size={15} />,
        action: () => {
          setView("sound");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "toggle-indent",
        label: `auto indent: ${prefs.autoIndent ? "on" : "off"}`,
        action: () => {
          updatePrefs({ autoIndent: !prefs.autoIndent });
          setPaletteOpen(false);
        },
      },
      {
        id: "toggle-line-numbers",
        label: `line numbers: ${prefs.lineNumbers ? "on" : "off"}`,
        action: () => {
          updatePrefs({ lineNumbers: !prefs.lineNumbers });
          setPaletteOpen(false);
        },
      },
      {
        id: "toggle-comments",
        label: `comments in generated code: ${prefs.includeComments ? "on" : "off"}`,
        action: () => {
          updatePrefs({ includeComments: !prefs.includeComments });
          setPaletteOpen(false);
        },
      },
      {
        id: "open-pace",
        label: "pace caret...",
        hint: prefs.paceCaret,
        action: () => {
          setView("pace");
          setQuery("");
          setSelectedIndex(0);
        },
      },
      {
        id: "toggle-autoclose",
        label: `auto-close pairs: ${prefs.autoClosePairs ? "on" : "off"}`,
        action: () => {
          updatePrefs({ autoClosePairs: !prefs.autoClosePairs });
          setPaletteOpen(false);
        },
      },
      {
        id: "nav-race",
        label: "live race room...",
        hint: "multiplayer",
        action: () => {
          setPaletteOpen(false);
          router.push("/race");
        },
      },
      {
        id: "nav-leaderboard",
        label: "go to leaderboard",
        icon: <Crown size={15} />,
        action: () => {
          setPaletteOpen(false);
          router.push("/leaderboard");
        },
      },
      {
        id: "nav-settings",
        label: "go to settings",
        icon: <Settings size={15} />,
        action: () => {
          setPaletteOpen(false);
          router.push("/settings");
        },
      },
      {
        id: "nav-about",
        label: "go to about",
        icon: <Info size={15} />,
        action: () => {
          setPaletteOpen(false);
          router.push("/about");
        },
      },
      {
        id: "nav-profile",
        label: user ? `go to profile (${user.username})` : "sign in / register",
        icon: <User size={15} />,
        action: () => {
          setPaletteOpen(false);
          router.push(user ? "/profile" : "/login");
        },
      },
    ];

    if (user?.role === "admin") {
      base.push({
        id: "nav-admin",
        label: "open admin panel",
        icon: <Shield size={15} />,
        action: () => {
          setPaletteOpen(false);
          router.push("/admin");
        },
      });
    }

    return base;
  }, [prefs, router, setPaletteOpen, siteSettings.enabledLanguages, updatePrefs, user, view]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, view]);

  // Live theme preview while hovering or arrowing through theme list
  useEffect(() => {
    if (!paletteOpen) {
      applyThemeToDom(prefs.theme);
      return;
    }
    if (view === "theme") {
      const hovered = filtered[selectedIndex];
      if (hovered?.id.startsWith("theme-")) {
        applyThemeToDom(hovered.id.replace("theme-", ""));
      }
    } else {
      applyThemeToDom(prefs.theme);
    }
  }, [filtered, paletteOpen, prefs.theme, selectedIndex, view]);

  if (!paletteOpen) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      filtered[selectedIndex]?.action();
    } else if (e.key === "Backspace" && query === "" && view !== "root") {
      setView("root");
    }
  };

  return (
    <div
      className="tc-modal-backdrop fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/65 backdrop-blur-[2px]"
      onMouseDown={() => setPaletteOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className="tc-modal-panel w-full max-w-lg rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--sub-alt)]">
          <Search size={16} className="text-[var(--main)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={view === "root" ? "type to search commands..." : `search ${view}...`}
            className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--sub)] focus:outline-none"
          />
          {view !== "root" && (
            <button
              type="button"
              onClick={() => {
                setView("root");
                setQuery("");
              }}
              className="text-[0.7rem] text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
            >
              back
            </button>
          )}
        </div>

        <div className="max-h-[340px] overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--sub)]">
              nothing matched &quot;{query}&quot;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.action}
                  className={`w-full px-4 py-2 flex items-center justify-between text-left text-sm cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--text)] text-[var(--bg)]"
                      : "text-[var(--text)] hover:bg-[var(--bg-alt)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.icon && (
                      <span className={selected ? "text-[var(--bg)]" : "text-[var(--sub)]"}>
                        {item.icon}
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                    {item.active && (
                      <span
                        className={`text-[0.65rem] px-1.5 py-0.5 rounded ${
                          selected ? "bg-[var(--bg)] text-[var(--main)]" : "text-[var(--main)]"
                        }`}
                      >
                        active
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {item.swatch && (
                      <span className="flex items-center gap-1 px-1.5 py-1 rounded bg-black/20">
                        {item.swatch.map((hex, sIdx) => (
                          <span
                            key={sIdx}
                            style={{ backgroundColor: hex }}
                            className="w-2.5 h-2.5 rounded-full"
                          />
                        ))}
                      </span>
                    )}
                    {item.hint && (
                      <span
                        className={`text-xs ${selected ? "text-[var(--bg)]/75" : "text-[var(--sub)]"}`}
                      >
                        {item.hint}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
