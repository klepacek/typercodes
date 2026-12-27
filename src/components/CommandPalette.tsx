"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Code2,
  Crown,
  Flame,
  Gamepad2,
  GitBranch,
  Info,
  Palette,
  Search,
  Settings,
  Shield,
  User,
  Volume2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { UserTag } from "./UserTag";
import { inferCustomTagIcon, isCreatorUsername, resolveTypingTier } from "@/lib/gamification";
import { LANGUAGES } from "@/lib/languages";
import { LanguageIcon } from "./LanguageIcon";
import { applyThemeToDom, getVisibleThemes } from "@/lib/themes";
import { previewKeySound } from "@/lib/sound";
import type {
  CaretStyle,
  DifficultyMode,
  FunboxMode,
  HighlightMode,
  SoundPack,
} from "@/lib/types";

type PaletteView =
  | "root"
  | "language"
  | "theme"
  | "caret"
  | "pace"
  | "sound"
  | "highlight"
  | "difficulty"
  | "funbox"
  | "players";

interface PlayerSearchHit {
  username: string;
  role: "user" | "admin";
  avatarUrl: string;
  githubHandle: string;
  customTag: string;
  levelOverride: string;
  bestWpm: number;
  isPrivate: boolean;
  isChampion: boolean;
}

interface PaletteItem {
  id: string;
  label: string;
  group?: string;
  hint?: string;
  active?: boolean;
  swatch?: [string, string, string];
  icon?: React.ReactNode;
  player?: PlayerSearchHit;
  action: () => void;
}

function PalettePlayerAvatar({
  avatarUrl,
  githubHandle,
  selected,
}: {
  avatarUrl: string;
  githubHandle: string;
  selected: boolean;
}) {
  const [imgErr, setImgErr] = useState(false);
  const handle = githubHandle.replace(/^@/, "").trim();
  const src =
    avatarUrl || (handle ? `https://github.com/${encodeURIComponent(handle)}.png?size=48` : "");

  useEffect(() => {
    setImgErr(false);
  }, [src]);

  const showImg = Boolean(src) && !imgErr;

  return (
    <span
      className={`w-6 h-6 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 ${
        selected
          ? "bg-[var(--bg)]/15 text-[var(--bg)] ring-1 ring-[var(--bg)]/25"
          : "bg-[var(--bg-alt)] text-[var(--sub)] ring-1 ring-[var(--sub-alt)]/70"
      }`}
    >
      {showImg ? (
        <img
          src={src}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setImgErr(true)}
        />
      ) : (
        <User size={13} strokeWidth={2.1} />
      )}
    </span>
  );
}

function PalettePlayerBadges({ player }: { player: PlayerSearchHit }) {
  const isCreator = isCreatorUsername(player.username);
  const showTier = !player.isPrivate && (player.bestWpm > 0 || Boolean(player.levelOverride));
  const tier = showTier ? resolveTypingTier(player.bestWpm, player.levelOverride) : null;
  const hasAny = isCreator || player.role === "admin" || Boolean(tier) || Boolean(player.customTag);
  if (!hasAny) return null;

  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      {isCreator ? (
        <UserTag icon="crown" label="Creator" size="sm" />
      ) : player.role === "admin" ? (
        <UserTag icon="shield" label="Admin" size="sm" />
      ) : null}
      {tier && (
        <UserTag
          icon={tier.icon}
          label={tier.label}
          size="sm"
          rgb={player.isChampion}
          title={player.isChampion ? `#1 on leaderboard · ${tier.label}` : tier.label}
        />
      )}
      {player.customTag && (
        <UserTag icon={inferCustomTagIcon(player.customTag)} label={player.customTag} size="sm" />
      )}
    </span>
  );
}

const SOUND_LABELS: Record<SoundPack, string> = {
  off: "off",
  click: "click",
  beep: "beep",
  pop: "pop",
  nk_creams: "nk creams",
  typewriter: "typewriter",
  osu: "osu",
  hitmarker: "hitmarker",
  sine: "sine",
  sawtooth: "sawtooth",
  square: "square",
  triangle: "triangle",
  mechanical: "mechanical",
  soft: "soft",
  cherry_brown: "cherry brown",
  cherry_blue: "cherry blue",
};

const FUNBOX_OPTIONS: Array<{ id: FunboxMode; label: string; hint: string }> = [
  { id: "none", label: "none", hint: "normal mode" },
  { id: "all_caps", label: "all caps", hint: "uppercase code" },
  { id: "nospace", label: "nospace", hint: "strip extra spaces" },
  { id: "weakspot", label: "weakspot", hint: "extra tricky symbols" },
  { id: "crt", label: "crt", hint: "retro scanlines" },
  { id: "earthquake", label: "earthquake", hint: "gentle screen shake" },
  { id: "nausea", label: "nausea", hint: "slow sway" },
  { id: "mirror", label: "mirror", hint: "horizontally flipped" },
];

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

  const [rendered, setRendered] = useState(false);
  const [closing, setClosing] = useState(false);
  const [view, setView] = useState<PaletteView>("root");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [listExpanded, setListExpanded] = useState(false);
  const [playerHits, setPlayerHits] = useState<PlayerSearchHit[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!paletteOpen) return;
    const raw = query.trim();
    const shouldSearch = view === "players" ? raw.length >= 1 : view === "root" && raw.length >= 2 && !raw.startsWith(">");
    if (!shouldSearch) {
      setPlayerHits([]);
      setPlayersLoading(false);
      return;
    }
    let cancelled = false;
    setPlayersLoading(true);
    const id = window.setTimeout(() => {
      fetch(`/api/players/search?q=${encodeURIComponent(raw)}`, { cache: "no-store" })
        .then((r) =>
          r.ok
            ? (r.json() as Promise<{ players?: PlayerSearchHit[] }>)
            : Promise.resolve({ players: [] })
        )
        .then((d) => {
          if (!cancelled) setPlayerHits(d.players ?? []);
        })
        .catch(() => {
          if (!cancelled) setPlayerHits([]);
        })
        .finally(() => {
          if (!cancelled) setPlayersLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [paletteOpen, query, view]);

  if (paletteOpen && (!rendered || closing)) {
    setRendered(true);
    setClosing(false);
  }

  useEffect(() => {
    if (paletteOpen) {
      setView(paletteInitialView);
      setQuery("");
      setSelectedIndex(0);
      setListExpanded(paletteInitialView !== "root" || prefs.singleListCommandLine === "on");
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    } else if (rendered) {
      setClosing(true);
      applyThemeToDom(prefs.theme);
      const id = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [paletteOpen, paletteInitialView, prefs.singleListCommandLine, prefs.theme, rendered]);

  const closePalette = () => setPaletteOpen(false);

  const rootItems: PaletteItem[] = useMemo(() => {
    const base: PaletteItem[] = [
      {
        id: "open-lang",
        label: "language...",
        hint: prefs.language,
        icon: <LanguageIcon language={prefs.language} size={14} />,
        action: () => {
          setView("language");
          setQuery("");
          setSelectedIndex(0);
          setListExpanded(true);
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
          setListExpanded(true);
        },
      },
      {
        id: "open-difficulty",
        label: "difficulty...",
        hint: prefs.difficulty,
        icon: <Flame size={15} />,
        action: () => {
          setView("difficulty");
          setQuery("");
          setSelectedIndex(0);
          setListExpanded(true);
        },
      },
      {
        id: "open-funbox",
        label: "funbox...",
        hint: prefs.funbox,
        icon: <Gamepad2 size={15} />,
        action: () => {
          setView("funbox");
          setQuery("");
          setSelectedIndex(0);
          setListExpanded(true);
        },
      },
      {
        id: "open-highlight",
        label: "syntax highlighting...",
        hint: prefs.highlightMode,
        icon: <Code2 size={15} />,
        action: () => {
          setView("highlight");
          setQuery("");
          setSelectedIndex(0);
          setListExpanded(true);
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
          setListExpanded(true);
        },
      },
      {
        id: "open-sound",
        label: "play sound on click...",
        hint: SOUND_LABELS[prefs.soundPack],
        icon: <Volume2 size={15} />,
        action: () => {
          setView("sound");
          setQuery("");
          setSelectedIndex(0);
          setListExpanded(true);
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
          setListExpanded(true);
        },
      },
      {
        id: "toggle-blind",
        label: `blind mode: ${prefs.blindMode ? "on" : "off"}`,
        action: () => {
          updatePrefs({ blindMode: !prefs.blindMode });
          closePalette();
        },
      },
      {
        id: "toggle-indent",
        label: `auto indent: ${prefs.autoIndent ? "on" : "off"}`,
        action: () => {
          updatePrefs({ autoIndent: !prefs.autoIndent });
          closePalette();
        },
      },
      {
        id: "toggle-line-numbers",
        label: `line numbers: ${prefs.lineNumbers ? "on" : "off"}`,
        action: () => {
          updatePrefs({ lineNumbers: !prefs.lineNumbers });
          closePalette();
        },
      },
      {
        id: "toggle-comments",
        label: `comments in code: ${prefs.includeComments ? "on" : "off"}`,
        action: () => {
          updatePrefs({ includeComments: !prefs.includeComments });
          closePalette();
        },
      },
      {
        id: "toggle-autoclose",
        label: `auto-close pairs: ${prefs.autoClosePairs ? "on" : "off"}`,
        action: () => {
          updatePrefs({ autoClosePairs: !prefs.autoClosePairs });
          closePalette();
        },
      },
      {
        id: "toggle-high-contrast",
        label: `high contrast: ${prefs.highContrast ? "on" : "off"}`,
        action: () => {
          updatePrefs({ highContrast: !prefs.highContrast });
          closePalette();
        },
      },
      {
        id: "toggle-flip",
        label: `flip test colors: ${prefs.flipTestColors ? "on" : "off"}`,
        action: () => {
          updatePrefs({ flipTestColors: !prefs.flipTestColors });
          closePalette();
        },
      },
      {
        id: "nav-leaderboard",
        label: "go to leaderboard",
        icon: <Crown size={15} />,
        action: () => {
          closePalette();
          router.push("/leaderboard");
        },
      },
      {
        id: "nav-race",
        label: "go to live race room",
        hint: "multiplayer",
        action: () => {
          closePalette();
          router.push("/race");
        },
      },
      {
        id: "nav-settings",
        label: "go to settings",
        icon: <Settings size={15} />,
        action: () => {
          closePalette();
          router.push("/settings");
        },
      },
      {
        id: "nav-about",
        label: "go to about",
        icon: <Info size={15} />,
        action: () => {
          closePalette();
          router.push("/about");
        },
      },
      {
        id: "nav-changelog",
        label: "open changelog",
        icon: <GitBranch size={15} />,
        action: () => {
          closePalette();
          router.push("/changelog");
        },
      },
      {
        id: "nav-profile",
        label: user ? `go to profile (${user.username})` : "sign in / register",
        icon: <User size={15} />,
        action: () => {
          closePalette();
          router.push(user ? "/profile" : "/login");
        },
      },
      {
        id: "view-players",
        label: "find player",
        hint: "search usernames",
        icon: <Search size={15} />,
        action: () => {
          setView("players");
          setQuery("");
          setListExpanded(true);
        },
      },
    ];

    if (user?.role === "admin") {
      base.push({
        id: "nav-admin",
        label: "open admin panel",
        icon: <Shield size={15} />,
        action: () => {
          closePalette();
          router.push("/admin");
        },
      });
    }

    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs, router, updatePrefs, user]);

  const flatSearchItems: PaletteItem[] = useMemo(() => {
    const enabled = new Set(siteSettings.enabledLanguages);
    const langs: PaletteItem[] = LANGUAGES.filter((l) => enabled.has(l.id)).map((lang) => ({
      id: `flat-lang-${lang.id}`,
      label: `language: ${lang.name}`,
      hint: `.${lang.short}`,
      icon: <LanguageIcon language={lang.id} size={14} />,
      active: prefs.language === lang.id,
      action: () => {
        updatePrefs({ language: lang.id });
        closePalette();
      },
    }));
    const orderedThemes = [...getVisibleThemes(siteSettings.seasonal)].sort(
      (a, b) => Number(Boolean(b.season)) - Number(Boolean(a.season))
    );
    const themes: PaletteItem[] = orderedThemes.map((theme) => ({
      id: `theme-${theme.id}`,
      label: `theme: ${theme.name}`,
      hint: theme.season ? "limited" : undefined,
      active: prefs.theme === theme.id,
      swatch: [theme.bg, theme.main, theme.text],
      action: () => {
        updatePrefs({ theme: theme.id });
        closePalette();
      },
    }));
    const sounds: PaletteItem[] = (Object.keys(SOUND_LABELS) as SoundPack[]).map((p) => ({
      id: `flat-sound-${p}`,
      label: `sound: ${SOUND_LABELS[p]}`,
      active: prefs.soundPack === p,
      action: () => {
        updatePrefs({ soundPack: p });
        previewKeySound(p, prefs.soundVolume);
        closePalette();
      },
    }));
    const funboxes: PaletteItem[] = FUNBOX_OPTIONS.map((f) => ({
      id: `flat-funbox-${f.id}`,
      label: `funbox: ${f.label}`,
      hint: f.hint,
      active: prefs.funbox === f.id,
      action: () => {
        updatePrefs({ funbox: f.id });
        closePalette();
      },
    }));
    return [...rootItems, ...langs, ...themes, ...sounds, ...funboxes];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.funbox, prefs.language, prefs.soundPack, prefs.soundVolume, prefs.theme, rootItems, siteSettings.enabledLanguages, siteSettings.seasonal, updatePrefs]);

  const items: PaletteItem[] = useMemo(() => {
    if (view === "language") {
      const enabled = new Set(siteSettings.enabledLanguages);
      return LANGUAGES.filter((l) => enabled.has(l.id)).map((lang) => ({
        id: `lang-${lang.id}`,
        label: lang.name,
        hint: `.${lang.short}`,
        icon: <LanguageIcon language={lang.id} size={14} />,
        active: prefs.language === lang.id,
        action: () => {
          updatePrefs({ language: lang.id });
          closePalette();
        },
      }));
    }

    if (view === "theme") {
      const orderedThemes = [...getVisibleThemes(siteSettings.seasonal)].sort(
        (a, b) => Number(Boolean(b.season)) - Number(Boolean(a.season))
      );
      return orderedThemes.map((theme) => ({
        id: `theme-${theme.id}`,
        label: theme.name,
        hint: theme.season ? "limited" : undefined,
        active: prefs.theme === theme.id,
        swatch: [theme.bg, theme.main, theme.text],
        action: () => {
          updatePrefs({ theme: theme.id });
          closePalette();
        },
      }));
    }

    if (view === "difficulty") {
      const modes: Array<{ id: DifficultyMode; hint: string }> = [
        { id: "normal", hint: "classic experience" },
        { id: "expert", hint: "fails on incorrect word" },
        { id: "master", hint: "fails on any typo" },
      ];
      return modes.map((m) => ({
        id: `diff-${m.id}`,
        label: m.id,
        hint: m.hint,
        active: prefs.difficulty === m.id,
        action: () => {
          updatePrefs({ difficulty: m.id });
          closePalette();
        },
      }));
    }

    if (view === "funbox") {
      return FUNBOX_OPTIONS.map((f) => ({
        id: `funbox-${f.id}`,
        label: f.label,
        hint: f.hint,
        active: prefs.funbox === f.id,
        action: () => {
          updatePrefs({ funbox: f.id });
          closePalette();
        },
      }));
    }

    if (view === "caret") {
      const styles: CaretStyle[] = ["off", "line", "block", "underline", "outline"];
      return styles.map((s) => ({
        id: `caret-${s}`,
        label: s,
        active: prefs.caretStyle === s,
        action: () => {
          updatePrefs({ caretStyle: s });
          closePalette();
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
          closePalette();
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
          closePalette();
        },
      }));
    }

    if (view === "sound") {
      return (Object.keys(SOUND_LABELS) as SoundPack[]).map((p) => ({
        id: `sound-${p}`,
        label: SOUND_LABELS[p],
        active: prefs.soundPack === p,
        action: () => {
          updatePrefs({ soundPack: p });
          previewKeySound(p, prefs.soundVolume);
          closePalette();
        },
      }));
    }

    if (view === "players") {
      if (!query.trim()) {
        return [
          {
            id: "player-hint",
            label: "type a username to search...",
            icon: <Search size={15} />,
            action: () => inputRef.current?.focus(),
          },
        ];
      }
      if (playersLoading) {
        return [
          {
            id: "player-loading",
            label: "searching players...",
            icon: <Search size={15} />,
            action: () => undefined,
          },
        ];
      }
      if (playerHits.length === 0) {
        return [
          {
            id: "player-none",
            label: `no players matching "${query.trim()}"`,
            icon: <User size={15} />,
            action: () => undefined,
          },
        ];
      }
      return playerHits.map((p) => ({
        id: `player-${p.username}`,
        label: p.username,
        hint: p.isPrivate ? "private profile" : p.bestWpm > 0 ? `${p.bestWpm} wpm` : "profile",
        player: p,
        action: () => {
          closePalette();
          router.push(`/u/${encodeURIComponent(p.username)}`);
        },
      }));
    }

    const q = query.trim();
    if (q.length > 0 && q !== ">") {
      const matchedPlayers: PaletteItem[] = playerHits.map((p) => ({
        id: `player-${p.username}`,
        label: p.username,
        hint: p.isPrivate ? "private" : p.bestWpm > 0 ? `${p.bestWpm} wpm` : "player",
        player: p,
        action: () => {
          closePalette();
          router.push(`/u/${encodeURIComponent(p.username)}`);
        },
      }));
      return [...matchedPlayers, ...flatSearchItems];
    }
    return rootItems;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flatSearchItems, playerHits, playersLoading, prefs, query, rootItems, siteSettings.enabledLanguages, siteSettings.seasonal, updatePrefs, view]);

  const filtered = useMemo(() => {
    if (view === "players") return items;
    const raw = query.trim().toLowerCase();
    const q = raw.startsWith(">") ? raw.slice(1).trim() : raw;
    if (!q) return items;
    return items.filter(
      (item) =>
        item.id.startsWith("player-") ||
        item.label.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query, view]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, view]);

  // Live theme preview while hovering or arrowing through theme list
  useEffect(() => {
    if (!rendered || closing) return;
    const hovered = filtered[selectedIndex];
    if (hovered?.id.startsWith("theme-") && (view === "theme" || query.trim().length > 0)) {
      applyThemeToDom(hovered.id.replace("theme-", ""));
    } else {
      applyThemeToDom(prefs.theme);
    }
  }, [closing, filtered, prefs.theme, query, rendered, selectedIndex, view]);

  if (!rendered) return null;

  const showList =
    view !== "root" ||
    prefs.singleListCommandLine === "on" ||
    query.trim().length > 0 ||
    listExpanded;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!showList) {
        setListExpanded(true);
        setSelectedIndex(0);
        return;
      }
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!showList) return;
      setSelectedIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!showList) {
        setListExpanded(true);
        return;
      }
      filtered[selectedIndex]?.action();
    } else if (e.key === "Backspace" && query === "" && view !== "root") {
      setView("root");
      if (prefs.singleListCommandLine === "manual") setListExpanded(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/65 ${
        closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
      }`}
      onMouseDown={closePalette}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className={`w-full max-w-[600px] rounded-2xl bg-[var(--bg)] shadow-[0_22px_64px_rgba(0,0,0,0.52)] overflow-hidden ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center gap-3.5 px-5 py-4 ${
            showList ? "border-b border-[var(--sub-alt)]/55" : ""
          }`}
        >
          <Search size={18} strokeWidth={2.2} className="text-[var(--sub)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.length > 0) setListExpanded(true);
            }}
            onKeyDown={onKeyDown}
            placeholder={view === "root" ? "Search..." : `Search ${view}...`}
            className="w-full bg-transparent text-[1rem] text-[var(--text)] placeholder:text-[var(--sub)] caret-[var(--main)] focus:outline-none no-focus-ring"
          />
          {view !== "root" && (
            <button
              type="button"
              onClick={() => {
                setView("root");
                setQuery("");
                if (prefs.singleListCommandLine === "manual") setListExpanded(false);
              }}
              className="text-[0.72rem] text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
            >
              back
            </button>
          )}
        </div>

        <div
          className="tc-accordion-content"
          data-open={showList ? "true" : "false"}
        >
          <div className="tc-accordion-inner">
            <div className="max-h-[360px] overflow-y-auto py-1.5">
              {filtered.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-[var(--sub)]">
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
                      className={`w-full px-5 py-2.5 flex items-center justify-between text-left text-[0.86rem] cursor-pointer transition-colors duration-150 ease-out ${
                        selected
                          ? "bg-[var(--text)] text-[var(--bg)]"
                          : "text-[var(--text)]/90 hover:bg-[var(--bg-alt)]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.player ? (
                          <PalettePlayerAvatar
                            avatarUrl={item.player.avatarUrl}
                            githubHandle={item.player.githubHandle}
                            selected={selected}
                          />
                        ) : (
                          item.icon && (
                            <span className={selected ? "text-[var(--bg)]" : "text-[var(--sub)]"}>
                              {item.icon}
                            </span>
                          )
                        )}
                        <span className="truncate">{item.label}</span>
                        {item.player && <PalettePlayerBadges player={item.player} />}
                        {item.active && (
                          <span
                            className={`text-[0.65rem] px-1.5 py-0.5 rounded font-semibold ${
                              selected
                                ? "bg-[var(--bg)] text-[var(--main)]"
                                : "text-[var(--main)]"
                            }`}
                          >
                            active
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        {item.swatch && (
                          <span className="flex items-center gap-1 px-1.5 py-1 rounded bg-black/25">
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
                            className={`text-xs ${
                              selected ? "text-[var(--bg)]/75" : "text-[var(--sub)]"
                            }`}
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
      </div>
    </div>
  );
}
