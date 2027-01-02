"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Code2,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Gauge,
  GitBranch,
  Hash,
  Info,
  Keyboard,
  Loader2,
  Palette,
  RotateCw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Terminal,
  Type,
  User,
  Users,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import { useApp } from "./AppContext";
import { UserAvatar } from "./UserAvatar";
import { UserTag } from "./UserTag";
import { inferCustomTagIcon, isCreatorUsername, resolveTypingTier } from "@/lib/gamification";
import {
  CODE_FONTS,
  applyFontFamilyToDom,
  ensureFontLoaded,
  getCustomFontCssStack,
  loadLocalCustomFont,
} from "@/lib/fonts";
import { resolveEffectiveSeason } from "@/lib/seasons";
import { scorePaletteItem } from "@/lib/fuzzy";
import { LANGUAGES } from "@/lib/languages";
import { LanguageIcon } from "./LanguageIcon";
import {
  applyThemeToDom,
  applyUserThemeToDom,
  getVisibleThemes,
  resolveAccessibleThemeId,
} from "@/lib/themes";
import { previewKeySound } from "@/lib/sound";
import { AUTO_WRITE_PRESETS } from "@/lib/autoWrite";
import { CustomSlider } from "./ui/CustomSlider";
import {
  FUNBOX_DEFINITIONS,
  getFunboxConflict,
  resolveActiveFunboxes,
  toggleFunboxWithRules,
} from "@/lib/funboxes";
import type {
  CaretStyle,
  DifficultyMode,
  HighlightMode,
  SoundPack,
  TapeMode,
} from "@/lib/types";

type PaletteView =
  | "root"
  | "mode"
  | "language"
  | "theme"
  | "font"
  | "caret"
  | "pace"
  | "sound"
  | "highlight"
  | "difficulty"
  | "funbox"
  | "keymap"
  | "live"
  | "players"
  | "auto-write";

type FilterTab = "all" | "modes" | "languages" | "themes" | "fonts" | "players";

const FILTER_TABS: Array<{ id: FilterTab; label: string; view: PaletteView }> = [
  { id: "all", label: "all", view: "root" },
  { id: "modes", label: "modes", view: "mode" },
  { id: "languages", label: "languages", view: "language" },
  { id: "themes", label: "themes", view: "theme" },
  { id: "fonts", label: "fonts", view: "font" },
  { id: "players", label: "players", view: "players" },
];

const RECENT_STORAGE_KEY = "typercodes:palette_recent";
const MAX_RECENT = 4;

interface PlayerSearchHit {
  username: string;
  role: "user" | "admin";
  isOg?: boolean;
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
  parentLabel?: string;
  optionValue?: string;
  group?: string;
  hint?: string;
  keywords?: string[];
  active?: boolean;
  disabled?: boolean;
  recordRecent?: boolean;
  swatch?: [string, string, string];
  fontPreview?: string;
  icon?: React.ReactNode;
  player?: PlayerSearchHit;
  labelIndices?: number[];
  action: () => void;
}

function HighlightedLabel({
  text,
  indices,
}: {
  text: string;
  indices?: number[];
}) {
  if (!indices || indices.length === 0) {
    return <span className="truncate">{text}</span>;
  }
  const hitSet = new Set(indices);
  const parts: Array<{ str: string; hit: boolean }> = [];
  let buf = "";
  let curHit = hitSet.has(0);

  for (let i = 0; i < text.length; i++) {
    const h = hitSet.has(i);
    if (h !== curHit && buf) {
      parts.push({ str: buf, hit: curHit });
      buf = "";
    }
    curHit = h;
    buf += text[i];
  }
  if (buf) parts.push({ str: buf, hit: curHit });

  return (
    <span className="truncate">
      {parts.map((part, idx) =>
        part.hit ? (
          <span key={idx} className="text-[var(--main)] font-medium">
            {part.str}
          </span>
        ) : (
          <span key={idx}>{part.str}</span>
        )
      )}
    </span>
  );
}

function PalettePlayerAvatar({
  avatarUrl,
  githubHandle,
  username,
}: {
  avatarUrl: string;
  githubHandle: string;
  username?: string;
}) {
  return (
    <UserAvatar
      src={avatarUrl}
      githubHandle={githubHandle}
      username={username}
      size={24}
      className="ring-1 ring-[var(--sub-alt)]/70"
    />
  );
}

function PalettePlayerBadges({ player }: { player: PlayerSearchHit }) {
  const isCreator = isCreatorUsername(player.username);
  const showTier = !player.isPrivate && (player.bestWpm > 0 || Boolean(player.levelOverride));
  const tier = showTier ? resolveTypingTier(player.bestWpm, player.levelOverride) : null;
  const hasAny =
    isCreator ||
    player.role === "admin" ||
    Boolean(player.isOg) ||
    Boolean(tier) ||
    Boolean(player.customTag);
  if (!hasAny) return null;

  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      {isCreator ? (
        <UserTag icon="crown" label="Creator" size="sm" />
      ) : player.role === "admin" ? (
        <UserTag icon="shield" label="Admin" size="sm" />
      ) : null}
      {player.isOg && <UserTag icon="award" label="OG" size="sm" />}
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
  thock: "thock",
  creamy: "creamy",
  nk_creams: "nk creams",
  boba_u4t: "boba u4t",
  holy_panda: "holy panda",
  tealios: "tealios v2",
  akko_lavender: "akko lavenders",
  topre: "topre 45g",
  rubber_keys: "rubber keys",
  cherry_black_abs: "cherry black abs",
  cherry_black: "cherry black pbt",
  cherry_blue_abs: "cherry blue abs",
  cherry_blue: "cherry blue pbt",
  cherry_brown: "cherry brown pbt",
  box_white: "kailh box white",
  razer_green: "razer green",
  trust_gxt: "trust gxt",
  tactile: "tactile",
  typewriter: "typewriter",
  soft: "silent alpaca",
  click: "click",
  pop: "pop",
  pentatonic: "pentatonic",
  wholetone: "wholetone",
  osu: "osu",
  hitmarker: "hitmarker",
  fist_fight: "fist fight",
  beep: "beep",
  sine: "sine",
  sawtooth: "sawtooth",
  square: "square",
  triangle: "triangle",
  mechanical: "mechanical",
};

const ICON_PROPS = { size: 15, strokeWidth: 1.85 };

function parsePrefix(raw: string): { scope: PaletteView | null; term: string } {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith("@")) {
    return { scope: "players", term: trimmed.slice(1).trim() };
  }
  const m = trimmed.match(/^(lang|l|theme|t|mode|m|font|f):\s*(.*)$/i);
  if (m) {
    const key = m[1]!.toLowerCase();
    const term = m[2]!;
    if (key === "l" || key === "lang") return { scope: "language", term };
    if (key === "t" || key === "theme") return { scope: "theme", term };
    if (key === "m" || key === "mode") return { scope: "mode", term };
    if (key === "f" || key === "font") return { scope: "font", term };
  }
  return { scope: null, term: trimmed };
}

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    paletteOpen,
    setPaletteOpen,
    paletteInitialView,
    prefs,
    updatePrefs,
    siteSettings,
    partnerThemeDefs,
    user,
    adminAutoWrite,
    updateAdminAutoWrite,
    stopAdminAutoWrite,
  } = useApp();

  const [rendered, setRendered] = useState(false);
  const [closing, setClosing] = useState(false);
  const [view, setView] = useState<PaletteView>("root");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [playerHits, setPlayerHits] = useState<PlayerSearchHit[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastNavSourceRef = useRef<"keyboard" | "mouse">("keyboard");

  const restoreThemeAndFont = useCallback(() => {
    const resolvedTheme = resolveAccessibleThemeId(
      prefs.theme,
      siteSettings.seasonal,
      siteSettings.defaultTheme,
      partnerThemeDefs
    );
    applyUserThemeToDom(resolvedTheme, prefs.themeMode, prefs.customTheme, partnerThemeDefs);
    applyFontFamilyToDom(prefs.fontFamily, prefs.codeLigatures, prefs.customFont, prefs.fontWeight);
  }, [
    partnerThemeDefs,
    prefs.codeLigatures,
    prefs.customFont,
    prefs.customTheme,
    prefs.fontFamily,
    prefs.fontWeight,
    prefs.theme,
    prefs.themeMode,
    siteSettings.defaultTheme,
    siteSettings.seasonal,
  ]);

  const parsedPrefix = useMemo(() => parsePrefix(query), [query]);
  const effectiveView: PaletteView =
    view === "root" && parsedPrefix.scope ? parsedPrefix.scope : view;
  const effectiveQuery =
    view === "root" && parsedPrefix.scope ? parsedPrefix.term : query;

  // Player search
  useEffect(() => {
    if (!paletteOpen) return;
    const raw = effectiveQuery.trim();
    const shouldSearch =
      effectiveView === "players"
        ? raw.length >= 1
        : effectiveView === "root" && raw.length >= 2 && !raw.startsWith(">");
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
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [effectiveQuery, effectiveView, paletteOpen]);

  if (paletteOpen && (!rendered || closing)) {
    setRendered(true);
    setClosing(false);
  }

  useEffect(() => {
    if (paletteOpen) {
      setView(paletteInitialView);
      setQuery("");
      setSelectedIndex(0);
      lastNavSourceRef.current = "keyboard";
      try {
        const raw = localStorage.getItem(RECENT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setRecentIds(
              parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT)
            );
          }
        }
      } catch {
        // ignore storage errors
      }
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    } else if (rendered) {
      setClosing(true);
      restoreThemeAndFont();
      const id = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 120);
      return () => window.clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteOpen, paletteInitialView, rendered]);

  const closePalette = useCallback(() => setPaletteOpen(false), [setPaletteOpen]);

  const recordRecent = useCallback((id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const runItem = useCallback(
    (item: PaletteItem) => {
      if (item.recordRecent !== false && !item.id.startsWith("open-") && !item.id.startsWith("player-")) {
        recordRecent(item.id);
      }
      item.action();
    },
    [recordRecent]
  );

  const goToTypingAndReset = useCallback(() => {
    if (typeof window !== "undefined") {
      if (pathname === "/" || pathname.startsWith("/r/")) {
        if (window.location.pathname.startsWith("/r/") && pathname === "/") {
          window.history.replaceState(null, "", "/");
        }
        window.dispatchEvent(new CustomEvent("typercodes:home-reset"));
      } else {
        router.push("/");
      }
    }
  }, [pathname, router]);

  const jumpToView = useCallback((nextView: PaletteView) => {
    setView(nextView);
    setQuery("");
    setSelectedIndex(0);
    lastNavSourceRef.current = "keyboard";
    inputRef.current?.focus();
  }, []);

  const modeItems: PaletteItem[] = useMemo(() => {
    const pickMode = (patch: Partial<typeof prefs>) => {
      updatePrefs(patch);
      closePalette();
      if (pathname !== "/" && !pathname.startsWith("/r/")) {
        router.push("/");
      }
    };
    return [
      ...([15, 30, 60, 120] as const).map((sec) => ({
        id: `mode-time-${sec}`,
        label: `time ${sec}s`,
        group: "modes",
        hint: "timed",
        keywords: ["time", "timed", `${sec}s`, String(sec), "seconds"],
        icon: <Clock {...ICON_PROPS} />,
        active: prefs.mode === "time" && prefs.timeSubMode === sec,
        action: () => pickMode({ mode: "time", timeSubMode: sec }),
      })),
      ...([6, 12, 24, 40] as const).map((lines) => ({
        id: `mode-lines-${lines}`,
        label: `lines ${lines}`,
        group: "modes",
        hint: "lines",
        keywords: ["lines", `${lines} lines`, String(lines)],
        icon: <Hash {...ICON_PROPS} />,
        active: prefs.mode === "lines" && prefs.linesSubMode === lines,
        action: () => pickMode({ mode: "lines", linesSubMode: lines }),
      })),
      ...(["short", "medium", "long"] as const).map((len) => ({
        id: `mode-snippet-${len}`,
        label: `snippet ${len}`,
        group: "modes",
        hint: "snippet",
        keywords: ["snippet", len, "procedural"],
        icon: <Code2 {...ICON_PROPS} />,
        active: prefs.mode === "snippet" && prefs.snippetSubMode === len,
        action: () => pickMode({ mode: "snippet", snippetSubMode: len }),
      })),
      {
        id: "mode-github",
        label: "github mode",
        group: "modes",
        hint: "real repo files",
        keywords: ["github", "git", "repo", "open source"],
        icon: <GitBranch {...ICON_PROPS} />,
        active: prefs.mode === "github",
        action: () => pickMode({ mode: "github" }),
      },
      {
        id: "mode-daily",
        label: "daily challenge",
        group: "modes",
        hint: "today's seed",
        keywords: ["daily", "challenge", "today"],
        icon: <Flame {...ICON_PROPS} />,
        active: prefs.mode === "daily",
        action: () => pickMode({ mode: "daily" }),
      },
      {
        id: "mode-zen",
        label: "zen mode",
        group: "modes",
        hint: "unranked",
        keywords: ["zen", "free", "relax", "practice"],
        icon: <Sparkles {...ICON_PROPS} />,
        active: prefs.mode === "zen",
        action: () => pickMode({ mode: "zen" }),
      },
      {
        id: "mode-custom",
        label: "custom code",
        group: "modes",
        hint: "paste snippet",
        keywords: ["custom", "paste", "url"],
        icon: <Terminal {...ICON_PROPS} />,
        active: prefs.mode === "custom",
        action: () => pickMode({ mode: "custom" }),
      },
    ];
  }, [closePalette, pathname, prefs.linesSubMode, prefs.mode, prefs.snippetSubMode, prefs.timeSubMode, router, updatePrefs]);

  const langItems: PaletteItem[] = useMemo(() => {
    const enabled = new Set(siteSettings.enabledLanguages);
    return LANGUAGES.filter((l) => enabled.has(l.id)).map((lang) => ({
      id: `lang-${lang.id}`,
      label: lang.name,
      group: "languages",
      hint: lang.tier === "beta" ? `.${lang.short} · beta` : `.${lang.short}`,
      keywords: [lang.id, lang.name, lang.short, lang.tier, ...lang.extensions],
      icon: <LanguageIcon language={lang.id} size={14} />,
      active: prefs.language === lang.id,
      action: () => {
        updatePrefs({ language: lang.id });
        closePalette();
      },
    }));
  }, [closePalette, prefs.language, siteSettings.enabledLanguages, updatePrefs]);

  const themeItems: PaletteItem[] = useMemo(() => {
    const orderedThemes = [...getVisibleThemes(siteSettings.seasonal, partnerThemeDefs)].sort(
      (a, b) =>
        Number(Boolean(b.season)) - Number(Boolean(a.season)) ||
        Number(Boolean(b.partner)) - Number(Boolean(a.partner)) ||
        Number(Boolean(a.isLight)) - Number(Boolean(b.isLight))
    );
    return orderedThemes.map((theme) => ({
      id: `theme-${theme.id}`,
      label: theme.name,
      group: "themes",
      hint: theme.season
        ? "limited"
        : theme.partner
        ? theme.partner.creatorLabel
          ? `by ${theme.partner.creatorLabel}`
          : "partner"
        : theme.isLight
        ? "light"
        : "dark",
      keywords: [
        theme.id,
        theme.name,
        theme.isLight ? "light" : "dark",
        theme.season ?? "",
        theme.season ? "limited seasonal" : "",
        theme.partner ? "partner creator collab" : "",
        theme.partner?.creatorLabel ?? "",
      ],
      active: prefs.theme === theme.id,
      swatch: [theme.bg, theme.main, theme.text],
      action: () => {
        updatePrefs({ theme: theme.id, themeMode: "preset" });
        closePalette();
      },
    }));
  }, [closePalette, partnerThemeDefs, prefs.theme, siteSettings.seasonal, updatePrefs]);

  const fontItems: PaletteItem[] = useMemo(() => {
    const builtIn: PaletteItem[] = CODE_FONTS.map((f) => ({
      id: `font-${f.id}`,
      label: f.label.toLowerCase(),
      group: "fonts",
      hint: f.category,
      keywords: [f.id, f.label, f.category, "font", "typeface", "mono"],
      fontPreview: f.cssStack,
      icon: <Type {...ICON_PROPS} />,
      active: prefs.fontFamily === f.id,
      action: () => {
        ensureFontLoaded(f.id);
        updatePrefs({ fontFamily: f.id });
        closePalette();
      },
    }));

    const localFont = typeof window !== "undefined" ? loadLocalCustomFont() : null;
    const hasCustom =
      prefs.customFont?.source !== "none" || Boolean(prefs.customFont?.name) || Boolean(localFont);
    if (hasCustom) {
      const customLabel = (prefs.customFont?.name || localFont?.name || "custom font").toLowerCase();
      builtIn.unshift({
        id: "font-custom",
        label: customLabel,
        group: "fonts",
        hint: "custom",
        keywords: ["custom", customLabel, "font", "uploaded", "imported"],
        fontPreview: getCustomFontCssStack(prefs.customFont),
        icon: <Type {...ICON_PROPS} />,
        active: prefs.fontFamily === "custom",
        action: () => {
          updatePrefs({ fontFamily: "custom" });
          closePalette();
        },
      });
    }
    return builtIn;
  }, [closePalette, prefs.customFont, prefs.fontFamily, updatePrefs]);

  const rootItems: PaletteItem[] = useMemo(() => {
    const activeSeasonal =
      resolveEffectiveSeason(siteSettings.seasonal) !== "none" &&
      Boolean(siteSettings.seasonal?.ambientEffects);

    const base: PaletteItem[] = [
      // Test & modes
      {
        id: "action-restart",
        label: "restart test",
        group: "test & modes",
        hint: "tab + enter",
        keywords: ["restart", "reset", "new test", "retry"],
        icon: <RotateCw {...ICON_PROPS} />,
        action: () => {
          closePalette();
          goToTypingAndReset();
        },
      },
      {
        id: "open-mode",
        label: "test mode...",
        group: "test & modes",
        hint: `${prefs.mode}`,
        keywords: ["mode", "time", "lines", "snippet", "github", "daily", "zen", "custom"],
        icon: <Clock {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("mode"),
      },
      {
        id: "open-lang",
        label: "language...",
        group: "test & modes",
        hint: prefs.language,
        keywords: ["lang", "language", "programming", "code"],
        icon: <LanguageIcon language={prefs.language} size={14} />,
        recordRecent: false,
        action: () => jumpToView("language"),
      },
      {
        id: "open-difficulty",
        label: "difficulty...",
        group: "test & modes",
        hint: prefs.difficulty,
        keywords: ["difficulty", "normal", "expert", "master"],
        icon: <Flame {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("difficulty"),
      },
      {
        id: "open-funbox",
        label: "funbox...",
        group: "test & modes",
        hint: prefs.funbox,
        keywords: ["funbox", "crt", "mirror", "earthquake", "caps"],
        icon: <Gamepad2 {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("funbox"),
      },

      // Appearance
      {
        id: "open-theme",
        label: "theme...",
        group: "appearance",
        hint: prefs.theme.replace(/-/g, " "),
        keywords: ["theme", "color", "palette", "dark", "light"],
        icon: <Palette {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("theme"),
      },
      {
        id: "open-font",
        label: "font family...",
        group: "appearance",
        hint:
          prefs.fontFamily === "custom"
            ? (prefs.customFont?.name || "custom").toLowerCase()
            : prefs.fontFamily.replace(/-/g, " "),
        keywords: ["font", "typeface", "monospace", "jetbrains", "fira", "custom"],
        icon: <Type {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("font"),
      },
      {
        id: "open-highlight",
        label: "syntax highlighting...",
        group: "appearance",
        hint: prefs.highlightMode,
        keywords: ["syntax", "highlight", "mono", "color"],
        icon: <Code2 {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("highlight"),
      },
      {
        id: "open-caret",
        label: "caret style...",
        group: "appearance",
        hint: prefs.caretStyle,
        keywords: ["caret", "cursor", "block", "line", "underline"],
        icon: <SlidersHorizontal {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("caret"),
      },
      {
        id: "open-pace",
        label: "pace caret...",
        group: "appearance",
        hint: prefs.paceCaret,
        keywords: ["pace", "ghost", "pb"],
        icon: <Zap {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("pace"),
      },
      {
        id: "open-sound",
        label: "play sound on click...",
        group: "appearance",
        hint: SOUND_LABELS[prefs.soundPack],
        keywords: ["sound", "audio", "click", "mechanical", "cherry", "typewriter"],
        icon: <Volume2 {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("sound"),
      },
      {
        id: "open-keymap",
        label: "keymap...",
        group: "appearance",
        hint: prefs.keymapMode,
        keywords: ["keymap", "keyboard", "layout", "staggered", "matrix", "split"],
        icon: <Keyboard {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("keymap"),
      },
      {
        id: "open-live",
        label: "live metrics & progress...",
        group: "appearance",
        hint: prefs.liveProgressStyle,
        keywords: ["live", "progress", "wpm", "acc", "burst", "opacity", "color"],
        icon: <Gauge {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("live"),
      },

      // Toggles
      {
        id: "toggle-keymap",
        label: `keymap mode: ${prefs.keymapMode}`,
        group: "toggles",
        keywords: ["keymap", "keyboard", "visual", "keys", "toggle"],
        active: prefs.keymapMode !== "off",
        action: () => {
          const order = ["off", "static", "react", "live", "next"] as const;
          const next = order[(order.indexOf(prefs.keymapMode) + 1) % order.length]!;
          updatePrefs({ keymapMode: next });
          closePalette();
        },
      },
      {
        id: "toggle-delete-on-error",
        label: `delete on error: ${prefs.deleteOnError}`,
        group: "toggles",
        keywords: ["delete", "error", "mistake", "backspace", "toggle"],
        active: prefs.deleteOnError !== "off",
        action: () => {
          const order = ["off", "letter", "word"] as const;
          const next = order[(order.indexOf(prefs.deleteOnError) + 1) % order.length]!;
          updatePrefs({ deleteOnError: next });
          closePalette();
        },
      },
      {
        id: "toggle-comments",
        label: `comments in code: ${prefs.includeComments ? "on" : "off"}`,
        group: "toggles",
        keywords: ["comments", "@", "toggle"],
        active: prefs.includeComments,
        action: () => {
          updatePrefs({ includeComments: !prefs.includeComments });
          closePalette();
        },
      },
      {
        id: "toggle-types",
        label: `types in code: ${prefs.includeTypes ? "on" : "off"}`,
        group: "toggles",
        keywords: ["types", "annotations", "#", "toggle"],
        active: prefs.includeTypes,
        action: () => {
          updatePrefs({ includeTypes: !prefs.includeTypes });
          closePalette();
        },
      },
      {
        id: "toggle-symbols",
        label: `symbol boost: ${prefs.symbolBoost ? "on" : "off"}`,
        group: "toggles",
        keywords: ["symbols", "brackets", "{}", "toggle"],
        active: prefs.symbolBoost,
        action: () => {
          updatePrefs({ symbolBoost: !prefs.symbolBoost });
          closePalette();
        },
      },
      {
        id: "toggle-autoclose",
        label: `auto-close pairs: ${prefs.autoClosePairs ? "on" : "off"}`,
        group: "toggles",
        keywords: ["auto close", "pairs", "brackets", "quotes"],
        active: prefs.autoClosePairs,
        action: () => {
          updatePrefs({ autoClosePairs: !prefs.autoClosePairs });
          closePalette();
        },
      },
      {
        id: "toggle-indent",
        label: `auto indent: ${prefs.autoIndent ? "on" : "off"}`,
        group: "toggles",
        keywords: ["indent", "whitespace", "tabs"],
        active: prefs.autoIndent,
        action: () => {
          updatePrefs({ autoIndent: !prefs.autoIndent });
          closePalette();
        },
      },
      {
        id: "toggle-line-numbers",
        label: `line numbers: ${prefs.lineNumbers ? "on" : "off"}`,
        group: "toggles",
        keywords: ["line numbers", "gutter"],
        active: prefs.lineNumbers,
        action: () => {
          updatePrefs({ lineNumbers: !prefs.lineNumbers });
          closePalette();
        },
      },
      {
        id: "toggle-live-wpm",
        label: `live wpm: ${prefs.showLiveWpm ? "on" : "off"}`,
        group: "toggles",
        keywords: ["live", "wpm", "speed", "hud"],
        active: prefs.showLiveWpm,
        action: () => {
          updatePrefs({ showLiveWpm: !prefs.showLiveWpm });
          closePalette();
        },
      },
      {
        id: "toggle-live-acc",
        label: `live accuracy: ${prefs.showLiveAcc ? "on" : "off"}`,
        group: "toggles",
        keywords: ["live", "acc", "accuracy", "hud"],
        active: prefs.showLiveAcc,
        action: () => {
          updatePrefs({ showLiveAcc: !prefs.showLiveAcc });
          closePalette();
        },
      },
      {
        id: "toggle-smooth-caret",
        label: `smooth caret: ${prefs.smoothCaret ? "on" : "off"}`,
        group: "toggles",
        keywords: ["smooth", "caret", "cursor"],
        active: prefs.smoothCaret,
        action: () => {
          updatePrefs({ smoothCaret: !prefs.smoothCaret });
          closePalette();
        },
      },
      {
        id: "toggle-blind",
        label: `blind mode: ${prefs.blindMode ? "on" : "off"}`,
        group: "toggles",
        keywords: ["blind", "hide errors"],
        active: prefs.blindMode,
        action: () => {
          updatePrefs({ blindMode: !prefs.blindMode });
          closePalette();
        },
      },
      {
        id: "toggle-high-contrast",
        label: `high contrast: ${prefs.highContrast ? "on" : "off"}`,
        group: "toggles",
        keywords: ["contrast", "accessibility", "readable"],
        active: prefs.highContrast,
        action: () => {
          updatePrefs({ highContrast: !prefs.highContrast });
          closePalette();
        },
      },
      {
        id: "toggle-flip",
        label: `flip test colors: ${prefs.flipTestColors ? "on" : "off"}`,
        group: "toggles",
        keywords: ["flip", "invert", "colors"],
        active: prefs.flipTestColors,
        action: () => {
          updatePrefs({ flipTestColors: !prefs.flipTestColors });
          closePalette();
        },
      },
      {
        id: "toggle-syntax-dna",
        label: `show syntax dna: ${prefs.showSyntaxDna !== false ? "on" : "off"}`,
        group: "toggles",
        icon: <Eye {...ICON_PROPS} />,
        keywords: ["syntax dna", "dna", "results", "slowest"],
        active: prefs.showSyntaxDna !== false,
        action: () => {
          updatePrefs({ showSyntaxDna: prefs.showSyntaxDna === false });
          closePalette();
        },
      },
      ...(activeSeasonal
        ? [
            {
              id: "toggle-seasonal-effects",
              label: `seasonal effects: ${prefs.seasonalEffects !== false ? "on" : "off"}`,
              group: "toggles",
              icon: <Sparkles {...ICON_PROPS} />,
              keywords: ["seasonal", "effects", "snow", "fireworks", "halloween", "particles"],
              active: prefs.seasonalEffects !== false,
              action: () => {
                updatePrefs({ seasonalEffects: prefs.seasonalEffects === false });
                closePalette();
              },
            },
          ]
        : []),

      // Navigate
      {
        id: "view-players",
        label: "find player",
        group: "navigate",
        hint: "or type @name",
        keywords: ["player", "user", "profile", "search", "@"],
        icon: <Search {...ICON_PROPS} />,
        recordRecent: false,
        action: () => jumpToView("players"),
      },
      {
        id: "nav-leaderboard",
        label: "go to leaderboard",
        group: "navigate",
        keywords: ["leaderboard", "rank", "top", "scores"],
        icon: <Crown {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/leaderboard");
        },
      },
      {
        id: "nav-race",
        label: "go to live race",
        group: "navigate",
        hint: "1v1 multiplayer",
        keywords: ["race", "1v1", "duel", "multiplayer"],
        icon: <Swords {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/race");
        },
      },
      {
        id: "nav-settings",
        label: "go to settings",
        group: "navigate",
        keywords: ["settings", "preferences", "config"],
        icon: <Settings {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/settings");
        },
      },
      {
        id: "nav-about",
        label: "go to about",
        group: "navigate",
        keywords: ["about", "credits", "supporters", "stats"],
        icon: <Info {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/about");
        },
      },
      {
        id: "nav-changelog",
        label: "open changelog",
        group: "navigate",
        keywords: ["changelog", "updates", "releases", "version"],
        icon: <GitBranch {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/changelog");
        },
      },
      {
        id: "nav-profile",
        label: user ? `go to profile (${user.username})` : "sign in / register",
        group: "navigate",
        keywords: ["profile", "account", "login", "sign in", "register"],
        icon: <User {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push(user ? "/profile" : "/login");
        },
      },
      {
        id: "nav-friends",
        label: "go to friends",
        group: "navigate",
        keywords: ["friends", "social", "requests"],
        icon: <Users {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/friends");
        },
      },
    ];

    if (user?.role === "admin") {
      base.push({
        id: "open-admin-autowrite",
        label: adminAutoWrite.enabled ? "auto-write: active (configure)" : "auto-write mode...",
        group: "admin",
        hint: adminAutoWrite.enabled
          ? `${adminAutoWrite.wpm} wpm · ${adminAutoWrite.countForStats ? "ranked" : "preview"}`
          : "hidden tool",
        keywords: ["auto", "autowrite", "auto-write", "bot", "humanizer", "demo", "admin"],
        icon: <Zap {...ICON_PROPS} />,
        active: adminAutoWrite.enabled,
        recordRecent: false,
        action: () => jumpToView("auto-write"),
      });
      base.push({
        id: "nav-admin",
        label: "open admin panel",
        group: "navigate",
        keywords: ["admin", "moderation", "dashboard"],
        icon: <Shield {...ICON_PROPS} />,
        action: () => {
          closePalette();
          router.push("/admin");
        },
      });
    }

    return base;
  }, [
    adminAutoWrite.countForStats,
    adminAutoWrite.enabled,
    adminAutoWrite.wpm,
    closePalette,
    goToTypingAndReset,
    jumpToView,
    prefs,
    router,
    siteSettings.seasonal,
    updatePrefs,
    user,
  ]);

  // Searchable Monkeytype-style "Setting name > [check] option" list
  const settingOptionItems: PaletteItem[] = useMemo(() => {
    const items: PaletteItem[] = [];
    const addEnum = <T extends string | number>(
      idPrefix: string,
      parentLabel: string,
      icon: React.ReactNode,
      currentValue: T,
      options: ReadonlyArray<{ val: T; label: string; extra?: string[] }>,
      onSelect: (val: T) => void,
      extraKeywords: string[] = []
    ) => {
      for (const opt of options) {
        items.push({
          id: `${idPrefix}-${String(opt.val)}`,
          label: `${parentLabel} ${opt.label}`,
          parentLabel,
          optionValue: opt.label,
          group: "settings",
          icon,
          active: currentValue === opt.val,
          keywords: [parentLabel, opt.label, ...extraKeywords, ...(opt.extra ?? [])],
          action: () => {
            onSelect(opt.val);
            closePalette();
          },
        });
      }
    };

    const addBool = (
      idPrefix: string,
      parentLabel: string,
      icon: React.ReactNode,
      current: boolean,
      onChange: (next: boolean) => void,
      extraKeywords: string[] = []
    ) => {
      addEnum(
        idPrefix,
        parentLabel,
        icon,
        current ? "on" : "off",
        [
          { val: "off", label: "off" },
          { val: "on", label: "on" },
        ],
        (v) => onChange(v === "on"),
        extraKeywords
      );
    };

    // Core typing & difficulty
    addEnum("cfg-diff", "Test difficulty", <Flame {...ICON_PROPS} />, prefs.difficulty, [
      { val: "normal", label: "normal" },
      { val: "expert", label: "expert" },
      { val: "master", label: "master" },
    ], (difficulty) => updatePrefs({ difficulty }));

    addEnum("cfg-qrestart", "Quick restart", <RotateCw {...ICON_PROPS} />, prefs.quickRestart, [
      { val: "off", label: "off" },
      { val: "tab", label: "tab" },
      { val: "esc", label: "esc" },
    ], (quickRestart) => updatePrefs({ quickRestart }));

    addBool("cfg-blind", "Blind mode", <Eye {...ICON_PROPS} />, prefs.blindMode, (blindMode) => updatePrefs({ blindMode }));

    addEnum("cfg-stoperr", "Stop on error", <SlidersHorizontal {...ICON_PROPS} />, prefs.stopOnErrorMode, [
      { val: "off", label: "off" },
      { val: "letter", label: "letter" },
      { val: "word", label: "word" },
    ], (stopOnErrorMode) => updatePrefs({ stopOnErrorMode, stopOnError: stopOnErrorMode !== "off" }));

    addEnum("cfg-delerr", "Delete on error", <SlidersHorizontal {...ICON_PROPS} />, prefs.deleteOnError, [
      { val: "off", label: "off" },
      { val: "letter", label: "letter" },
      { val: "word", label: "word" },
    ], (deleteOnError) => updatePrefs({ deleteOnError }));

    addEnum("cfg-conf", "Confidence mode", <Shield {...ICON_PROPS} />, prefs.confidenceMode, [
      { val: "off", label: "off" },
      { val: "on", label: "on" },
      { val: "max", label: "max" },
    ], (confidenceMode) => updatePrefs({ confidenceMode }));

    addEnum("cfg-typoind", "Indicate typos", <Type {...ICON_PROPS} />, prefs.indicateTypos, [
      { val: "off", label: "off" },
      { val: "below", label: "below" },
      { val: "replace", label: "replace" },
    ], (indicateTypos) => updatePrefs({ indicateTypos }));

    if (prefs.confidenceMode === "on") {
      addBool("cfg-freedom", "Freedom mode", <Shield {...ICON_PROPS} />, prefs.freedomMode, (freedomMode) => updatePrefs({ freedomMode }));
    }
    addBool("cfg-lazy", "Lazy mode", <Zap {...ICON_PROPS} />, prefs.lazyMode, (lazyMode) => updatePrefs({ lazyMode }));
    addBool("cfg-hideextra", "Hide extra letters", <Eye {...ICON_PROPS} />, prefs.hideExtraLetters, (hideExtraLetters) => updatePrefs({ hideExtraLetters }));
    addBool("cfg-autoskipc", "Auto skip comments", <Code2 {...ICON_PROPS} />, prefs.autoSkipComments, (autoSkipComments) => updatePrefs({ autoSkipComments }));
    addBool("cfg-hlbrack", "Highlight bracket pairs", <Code2 {...ICON_PROPS} />, prefs.highlightBracketPairs, (highlightBracketPairs) => updatePrefs({ highlightBracketPairs }));
    addBool("cfg-symhints", "Symbol hints", <Keyboard {...ICON_PROPS} />, prefs.symbolHints, (symbolHints) => updatePrefs({ symbolHints }));

    addEnum<TapeMode>("cfg-tape", "Tape mode", <SlidersHorizontal {...ICON_PROPS} />, prefs.tapeMode, [
      { val: "off", label: "off" },
      { val: "letter", label: "letter" },
      { val: "word", label: "word" },
    ], (tapeMode) => updatePrefs({ tapeMode }), ["scroll", "single"]);

    if (prefs.tapeMode !== "off") {
      addEnum("cfg-tapemargin", "Tape margin", <SlidersHorizontal {...ICON_PROPS} />, prefs.tapeMargin ?? 50, [
        { val: 20, label: "20%" },
        { val: 35, label: "35%" },
        { val: 50, label: "50%" },
        { val: 65, label: "65%" },
        { val: 80, label: "80%" },
      ], (tapeMargin) => updatePrefs({ tapeMargin }), ["tape"]);
    }

    // Caret + conditional smooth caret
    addEnum("cfg-caret", "Caret style", <SlidersHorizontal {...ICON_PROPS} />, prefs.caretStyle, [
      { val: "off", label: "off" },
      { val: "line", label: "line" },
      { val: "block", label: "block" },
      { val: "outline", label: "outline" },
      { val: "underline", label: "underline" },
    ], (caretStyle) => updatePrefs({ caretStyle }));

    if (prefs.caretStyle !== "off") {
      addEnum("cfg-scaret", "Smooth caret", <SlidersHorizontal {...ICON_PROPS} />, prefs.smoothCaretSpeed, [
        { val: "off", label: "off" },
        { val: "slow", label: "slow" },
        { val: "medium", label: "medium" },
        { val: "fast", label: "fast" },
      ], (smoothCaretSpeed) => updatePrefs({ smoothCaretSpeed, smoothCaret: smoothCaretSpeed !== "off" }));
    }

    // Pace caret + conditional sub-settings
    addEnum("cfg-pace", "Pace caret", <Zap {...ICON_PROPS} />, prefs.paceCaret, [
      { val: "off", label: "off" },
      { val: "pb", label: "pb" },
      { val: "custom", label: "custom" },
    ], (paceCaret) => updatePrefs({ paceCaret }), ["ghost"]);

    if (prefs.paceCaret !== "off") {
      addEnum("cfg-pacestyle", "Pace caret style", <Zap {...ICON_PROPS} />, prefs.paceCaretStyle, [
        { val: "off", label: "off" },
        { val: "line", label: "line" },
        { val: "block", label: "block" },
        { val: "outline", label: "outline" },
        { val: "underline", label: "underline" },
      ], (paceCaretStyle) => updatePrefs({ paceCaretStyle }));
    }

    if (prefs.paceCaret === "custom") {
      addEnum("cfg-pacewpm", "Pace caret speed", <Zap {...ICON_PROPS} />, prefs.paceCaretWpm, [
        { val: 40, label: "40 wpm" },
        { val: 60, label: "60 wpm" },
        { val: 80, label: "80 wpm" },
        { val: 100, label: "100 wpm" },
        { val: 120, label: "120 wpm" },
        { val: 150, label: "150 wpm" },
      ], (paceCaretWpm) => updatePrefs({ paceCaretWpm }));
    }

    // Keymap + conditional keymap sub-settings
    addEnum("cfg-keymap", "Keymap mode", <Keyboard {...ICON_PROPS} />, prefs.keymapMode, [
      { val: "off", label: "off" },
      { val: "static", label: "static" },
      { val: "react", label: "react" },
      { val: "live", label: "live" },
      { val: "next", label: "next" },
    ], (keymapMode) => updatePrefs({ keymapMode }), ["keyboard"]);

    if (prefs.keymapMode !== "off") {
      addEnum("cfg-kmstyle", "Keymap style", <Keyboard {...ICON_PROPS} />, prefs.keymapStyle, [
        { val: "staggered", label: "staggered" },
        { val: "matrix", label: "matrix" },
        { val: "split", label: "split" },
      ], (keymapStyle) => updatePrefs({ keymapStyle }));

      addEnum("cfg-kmlegend", "Keymap legend style", <Keyboard {...ICON_PROPS} />, prefs.keymapLegendStyle, [
        { val: "lowercase", label: "lowercase" },
        { val: "uppercase", label: "uppercase" },
        { val: "blank", label: "blank" },
        { val: "dynamic", label: "dynamic" },
      ], (keymapLegendStyle) => updatePrefs({ keymapLegendStyle }));

      addEnum("cfg-kmkeys", "Keymap keys", <Keyboard {...ICON_PROPS} />, prefs.keymapKeys, [
        { val: "minimal", label: "minimal" },
        { val: "minimal_numrow", label: "minimal numrow" },
        { val: "full", label: "full" },
      ], (keymapKeys) => updatePrefs({ keymapKeys }));

      addEnum("cfg-kmsize", "Keymap size", <Keyboard {...ICON_PROPS} />, Number((prefs.keymapSize ?? 1).toFixed(1)), [
        { val: 0.7, label: "0.7" },
        { val: 0.9, label: "0.9" },
        { val: 1.0, label: "1.0" },
        { val: 1.2, label: "1.2" },
        { val: 1.4, label: "1.4" },
      ], (keymapSize) => updatePrefs({ keymapSize }));
    }

    // Live progress & conditional color/opacity
    addEnum("cfg-liveprog", "Live progress style", <Gauge {...ICON_PROPS} />, prefs.liveProgressStyle, [
      { val: "off", label: "off" },
      { val: "bar", label: "bar" },
      { val: "text", label: "text" },
      { val: "mini", label: "mini" },
    ], (liveProgressStyle) => updatePrefs({ liveProgressStyle }));

    addEnum("cfg-livespd", "Live speed style", <Gauge {...ICON_PROPS} />, prefs.liveSpeedStyle, [
      { val: "off", label: "off" },
      { val: "text", label: "text" },
      { val: "mini", label: "mini" },
    ], (liveSpeedStyle) => updatePrefs({ liveSpeedStyle, showLiveWpm: liveSpeedStyle !== "off" }));

    addEnum("cfg-liveacc", "Live accuracy style", <Gauge {...ICON_PROPS} />, prefs.liveAccStyle, [
      { val: "off", label: "off" },
      { val: "text", label: "text" },
      { val: "mini", label: "mini" },
    ], (liveAccStyle) => updatePrefs({ liveAccStyle, showLiveAcc: liveAccStyle !== "off" }));

    addEnum("cfg-liveburst", "Live burst style", <Gauge {...ICON_PROPS} />, prefs.liveBurstStyle, [
      { val: "off", label: "off" },
      { val: "text", label: "text" },
      { val: "mini", label: "mini" },
    ], (liveBurstStyle) => updatePrefs({ liveBurstStyle }));

    const anyLiveOn =
      prefs.liveProgressStyle !== "off" ||
      prefs.liveSpeedStyle !== "off" ||
      prefs.liveAccStyle !== "off" ||
      prefs.liveBurstStyle !== "off";
    if (anyLiveOn) {
      addEnum("cfg-livecol", "Live progress color", <Palette {...ICON_PROPS} />, prefs.liveProgressColor, [
        { val: "black", label: "black" },
        { val: "sub", label: "sub" },
        { val: "text", label: "text" },
        { val: "main", label: "main" },
      ], (liveProgressColor) => updatePrefs({ liveProgressColor }));

      addEnum("cfg-liveop", "Live progress opacity", <Eye {...ICON_PROPS} />, prefs.liveProgressOpacity, [
        { val: 0.25, label: "0.25" },
        { val: 0.5, label: "0.5" },
        { val: 0.75, label: "0.75" },
        { val: 1, label: "1" },
      ], (liveProgressOpacity) => updatePrefs({ liveProgressOpacity }));
    }

    // Sound + conditional sound volume
    addEnum("cfg-errsound", "Play sound on error", <Volume2 {...ICON_PROPS} />, prefs.soundOnError, [
      { val: "off", label: "off" },
      { val: "damage", label: "damage" },
      { val: "beep", label: "beep" },
      { val: "triangle", label: "triangle" },
      { val: "square", label: "square" },
      { val: "missed_punch", label: "missed punch" },
    ], (soundOnError) => updatePrefs({ soundOnError }));

    if (prefs.soundPack !== "off" || prefs.soundOnError !== "off" || prefs.playTimeWarning > 0) {
      addEnum("cfg-vol", "Sound volume", <Volume2 {...ICON_PROPS} />, Number(prefs.soundVolume.toFixed(1)), [
        { val: 0.2, label: "0.2" },
        { val: 0.4, label: "0.4" },
        { val: 0.6, label: "0.6" },
        { val: 0.8, label: "0.8" },
        { val: 1.0, label: "1.0" },
      ], (soundVolume) => updatePrefs({ soundVolume }));
    }

    // Typography, layout, visuals
    addEnum("cfg-fw", "Font weight", <Type {...ICON_PROPS} />, prefs.fontWeight ?? 500, [
      { val: 400, label: "regular 400" },
      { val: 500, label: "medium 500" },
      { val: 600, label: "semibold 600" },
    ], (fontWeight) => updatePrefs({ fontWeight }));

    addEnum("cfg-fs", "Font size", <Type {...ICON_PROPS} />, prefs.fontSize, [
      { val: 20, label: "20px" },
      { val: 24, label: "24px" },
      { val: 28, label: "28px" },
      { val: 32, label: "32px" },
      { val: 36, label: "36px" },
    ], (fontSize) => updatePrefs({ fontSize }));

    addEnum("cfg-width", "Canvas width", <SlidersHorizontal {...ICON_PROPS} />, prefs.maxLineWidth, [
      { val: "compact", label: "compact" },
      { val: "default", label: "default" },
      { val: "wide", label: "wide" },
      { val: "full", label: "full" },
    ], (maxLineWidth) => updatePrefs({ maxLineWidth }));

    addEnum("cfg-randtheme", "Random theme", <Palette {...ICON_PROPS} />, prefs.randomTheme, [
      { val: "off", label: "off" },
      { val: "on", label: "on" },
      { val: "favorite", label: "favorite" },
      { val: "light", label: "light" },
      { val: "dark", label: "dark" },
      { val: "custom", label: "custom" },
      { val: "auto", label: "auto" },
    ], (randomTheme) => updatePrefs({ randomTheme }));

    addEnum("cfg-hl", "Syntax highlighting", <Code2 {...ICON_PROPS} />, prefs.highlightMode, [
      { val: "typed", label: "typed" },
      { val: "full", label: "full" },
      { val: "mono", label: "mono" },
    ], (highlightMode) => updatePrefs({ highlightMode }));

    addEnum("cfg-unit", "Typing speed unit", <Gauge {...ICON_PROPS} />, prefs.typingSpeedUnit, [
      { val: "wpm", label: "wpm" },
      { val: "cpm", label: "cpm" },
      { val: "wps", label: "wps" },
      { val: "cps", label: "cps" },
    ], (typingSpeedUnit) => updatePrefs({ typingSpeedUnit }));

    addBool("cfg-lig", "Code ligatures", <Code2 {...ICON_PROPS} />, prefs.codeLigatures, (codeLigatures) => updatePrefs({ codeLigatures }));
    addBool("cfg-lnum", "Line numbers", <Hash {...ICON_PROPS} />, prefs.lineNumbers, (lineNumbers) => updatePrefs({ lineNumbers }));
    addBool("cfg-ws", "Whitespace indicators", <Eye {...ICON_PROPS} />, prefs.showWhitespaces, (showWhitespaces) => updatePrefs({ showWhitespaces }));
    addBool("cfg-alllines", "Show all lines", <SlidersHorizontal {...ICON_PROPS} />, prefs.showAllLines, (showAllLines) => updatePrefs({ showAllLines }));
    addBool("cfg-sscroll", "Smooth line scroll", <SlidersHorizontal {...ICON_PROPS} />, prefs.smoothLineScroll, (smoothLineScroll) => updatePrefs({ smoothLineScroll }));
    addBool("cfg-hc", "High contrast", <Eye {...ICON_PROPS} />, prefs.highContrast, (highContrast) => updatePrefs({ highContrast }));
    addBool("cfg-flip", "Flip test colors", <Palette {...ICON_PROPS} />, prefs.flipTestColors, (flipTestColors) => updatePrefs({ flipTestColors }));
    addBool("cfg-color", "Colorful mode", <Palette {...ICON_PROPS} />, prefs.colorfulMode, (colorfulMode) => updatePrefs({ colorfulMode }));
    addBool("cfg-dec", "Always show decimal", <Hash {...ICON_PROPS} />, prefs.alwaysShowDecimal, (alwaysShowDecimal) => updatePrefs({ alwaysShowDecimal }));
    addBool("cfg-zero", "Start graphs at zero", <Gauge {...ICON_PROPS} />, prefs.startGraphsAtZero, (startGraphsAtZero) => updatePrefs({ startGraphsAtZero }));
    addBool("cfg-dna", "Show Syntax DNA", <Eye {...ICON_PROPS} />, prefs.showSyntaxDna !== false, (showSyntaxDna) => updatePrefs({ showSyntaxDna }));
    addBool("cfg-confetti", "PB confetti", <Sparkles {...ICON_PROPS} />, prefs.pbConfetti, (pbConfetti) => updatePrefs({ pbConfetti }));
    addBool("cfg-indent", "Auto indent", <Code2 {...ICON_PROPS} />, prefs.autoIndent, (autoIndent) => updatePrefs({ autoIndent }));
    addBool("cfg-unindent", "Code unindent", <Code2 {...ICON_PROPS} />, prefs.codeUnindentOnBackspace, (codeUnindentOnBackspace) => updatePrefs({ codeUnindentOnBackspace }));
    addBool("cfg-strictsp", "Strict space", <Keyboard {...ICON_PROPS} />, prefs.strictSpace, (strictSpace) => updatePrefs({ strictSpace }));
    addBool("cfg-autoclose", "Auto-close pairs", <Code2 {...ICON_PROPS} />, prefs.autoClosePairs, (autoClosePairs) => updatePrefs({ autoClosePairs }));
    addBool("cfg-tips", "Show key tips", <Keyboard {...ICON_PROPS} />, prefs.showKeyTips, (showKeyTips) => updatePrefs({ showKeyTips }));
    addBool("cfg-oof", "Out of focus warning", <Eye {...ICON_PROPS} />, prefs.showOutOfFocusWarning, (showOutOfFocusWarning) => updatePrefs({ showOutOfFocusWarning }));
    addBool("cfg-caps", "Caps Lock warning", <Keyboard {...ICON_PROPS} />, prefs.capsLockWarning, (capsLockWarning) => updatePrefs({ capsLockWarning }));

    return items;
  }, [closePalette, prefs, updatePrefs]);

  const flatSearchItems: PaletteItem[] = useMemo(() => {
    const langs = langItems.map((l) => ({
      ...l,
      parentLabel: "Language",
      optionValue: l.label,
      label: `language ${l.label}`,
    }));
    const themes = themeItems.map((t) => ({
      ...t,
      parentLabel: "Theme",
      optionValue: t.label,
      label: `theme ${t.label}`,
    }));
    const fonts = fontItems.map((f) => ({
      ...f,
      parentLabel: "Font family",
      optionValue: f.label,
      label: `font ${f.label}`,
    }));
    const sounds: PaletteItem[] = (Object.keys(SOUND_LABELS) as SoundPack[]).map((p) => ({
      id: `sound-${p}`,
      label: `play sound on click ${SOUND_LABELS[p]}`,
      parentLabel: "Play sound on click",
      optionValue: SOUND_LABELS[p],
      group: "sounds",
      keywords: ["sound", "click", p, SOUND_LABELS[p]],
      icon: <Volume2 {...ICON_PROPS} />,
      active: prefs.soundPack === p,
      action: () => {
        updatePrefs({ soundPack: p });
        previewKeySound(p, prefs.soundVolume);
        closePalette();
      },
    }));
    const activeFbs = resolveActiveFunboxes(prefs);
    const funboxes: PaletteItem[] = [
      {
        id: "funbox-none",
        label: "funbox clear all",
        parentLabel: "Funbox",
        optionValue: "none",
        group: "funbox",
        hint: "turn off all practice funboxes",
        keywords: ["funbox", "none", "clear", "reset"],
        icon: <Gamepad2 {...ICON_PROPS} />,
        active: activeFbs.length === 0,
        action: () => {
          updatePrefs({ funboxes: [], funbox: "none" });
          closePalette();
        },
      },
      ...FUNBOX_DEFINITIONS.map((f) => {
        const isActive = activeFbs.includes(f.id);
        const conflictId = isActive ? null : getFunboxConflict(f.id, activeFbs);
        const conflictMeta = conflictId
          ? FUNBOX_DEFINITIONS.find((x) => x.id === conflictId)
          : null;
        return {
          id: `funbox-${f.id}`,
          label: `funbox ${f.label}`,
          parentLabel: "Funbox",
          optionValue: f.label,
          group: "funbox",
          hint: conflictMeta
            ? `conflicts with ${conflictMeta.label}`
            : `unranked · ${f.description}`,
          keywords: ["funbox", "practice", f.id, f.label],
          icon: <Gamepad2 {...ICON_PROPS} />,
          active: isActive,
          disabled: Boolean(conflictId),
          action: () => {
            if (conflictId) return;
            const next = toggleFunboxWithRules(activeFbs, f.id);
            updatePrefs({ funboxes: next, funbox: next[0] ?? "none" });
            closePalette();
          },
        };
      }),
    ];
    return [
      ...rootItems,
      ...settingOptionItems,
      ...modeItems,
      ...langs,
      ...themes,
      ...fonts,
      ...sounds,
      ...funboxes,
    ];
  }, [
    closePalette,
    fontItems,
    langItems,
    modeItems,
    prefs.soundPack,
    prefs.soundVolume,
    rootItems,
    settingOptionItems,
    themeItems,
    updatePrefs,
  ]);

  const recentItems: PaletteItem[] = useMemo(() => {
    if (recentIds.length === 0) return [];
    const byId = new Map(flatSearchItems.map((it) => [it.id, it]));
    const out: PaletteItem[] = [];
    for (const id of recentIds) {
      const found = byId.get(id);
      if (found) {
        out.push({ ...found, id: `recent-${found.id}`, group: "recent" });
      }
    }
    return out;
  }, [flatSearchItems, recentIds]);

  const viewItems: PaletteItem[] = useMemo(() => {
    if (effectiveView === "mode") return modeItems;
    if (effectiveView === "language") return langItems;
    if (effectiveView === "theme") return themeItems;
    if (effectiveView === "font") return fontItems;

    if (effectiveView === "difficulty") {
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

    if (effectiveView === "funbox") {
      const activeFbs = resolveActiveFunboxes(prefs);
      return [
        {
          id: "funbox-none",
          label: "clear all funboxes",
          hint: "normal ranked experience",
          active: activeFbs.length === 0,
          action: () => {
            updatePrefs({ funboxes: [], funbox: "none" });
            closePalette();
          },
        },
        ...FUNBOX_DEFINITIONS.map((f) => {
          const isActive = activeFbs.includes(f.id);
          const conflictId = isActive ? null : getFunboxConflict(f.id, activeFbs);
          const conflictMeta = conflictId
            ? FUNBOX_DEFINITIONS.find((x) => x.id === conflictId)
            : null;
          return {
            id: `funbox-${f.id}`,
            label: f.label,
            hint: conflictMeta
              ? `conflicts with ${conflictMeta.label}`
              : `unranked · ${f.description}`,
            active: isActive,
            disabled: Boolean(conflictId),
            action: () => {
              if (conflictId) return;
              const next = toggleFunboxWithRules(activeFbs, f.id);
              updatePrefs({ funboxes: next, funbox: next[0] ?? "none" });
              closePalette();
            },
          };
        }),
      ];
    }

    if (effectiveView === "caret") {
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

    if (effectiveView === "highlight") {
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

    if (effectiveView === "pace") {
      const modes: Array<{ id: "off" | "pb" | "custom"; label: string; hint: string }> = [
        { id: "off", label: "off", hint: "hide ghost pace caret" },
        { id: "pb", label: "personal best", hint: "race your PB for this language" },
        {
          id: "custom",
          label: `custom (${prefs.paceCaretWpm} wpm)`,
          hint: "adjust target WPM in settings",
        },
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

    if (effectiveView === "sound") {
      return settingOptionItems
        .filter((it) => it.id.startsWith("cfg-vol-") || it.id.startsWith("cfg-errsound-"))
        .concat(
          (Object.keys(SOUND_LABELS) as SoundPack[]).map((p) => ({
            id: `sound-${p}`,
            label: SOUND_LABELS[p],
            parentLabel: "Play sound on click",
            optionValue: SOUND_LABELS[p],
            active: prefs.soundPack === p,
            icon: <Volume2 {...ICON_PROPS} />,
            action: () => {
              updatePrefs({ soundPack: p });
              previewKeySound(p, prefs.soundVolume);
              closePalette();
            },
          }))
        );
    }

    if (effectiveView === "keymap") {
      return settingOptionItems.filter(
        (it) =>
          it.id.startsWith("cfg-keymap-") ||
          it.id.startsWith("cfg-kmstyle-") ||
          it.id.startsWith("cfg-kmlegend-") ||
          it.id.startsWith("cfg-kmkeys-") ||
          it.id.startsWith("cfg-kmsize-")
      );
    }

    if (effectiveView === "live") {
      return settingOptionItems.filter(
        (it) =>
          it.id.startsWith("cfg-liveprog-") ||
          it.id.startsWith("cfg-livespd-") ||
          it.id.startsWith("cfg-liveacc-") ||
          it.id.startsWith("cfg-liveburst-") ||
          it.id.startsWith("cfg-livecol-") ||
          it.id.startsWith("cfg-liveop-")
      );
    }

    if (effectiveView === "players") {
      if (!effectiveQuery.trim()) {
        return [
          {
            id: "player-hint",
            label: "type a username to search",
            icon: <Search {...ICON_PROPS} />,
            recordRecent: false,
            action: () => inputRef.current?.focus(),
          },
        ];
      }
      if (playersLoading) {
        return [
          {
            id: "player-loading",
            label: "searching players...",
            icon: <Loader2 size={15} className="animate-spin" />,
            recordRecent: false,
            action: () => undefined,
          },
        ];
      }
      if (playerHits.length === 0) {
        return [
          {
            id: "player-none",
            label: `no players matching "${effectiveQuery.trim()}"`,
            icon: <User {...ICON_PROPS} />,
            recordRecent: false,
            action: () => undefined,
          },
        ];
      }
      return playerHits.map((p) => ({
        id: `player-${p.username}`,
        label: p.username,
        hint: p.isPrivate ? "private profile" : p.bestWpm > 0 ? `${p.bestWpm} wpm` : "profile",
        player: p,
        recordRecent: false,
        action: () => {
          closePalette();
          router.push(`/u/${encodeURIComponent(p.username)}`);
        },
      }));
    }

    return [...recentItems, ...rootItems];
  }, [
    closePalette,
    effectiveQuery,
    effectiveView,
    fontItems,
    langItems,
    modeItems,
    playerHits,
    playersLoading,
    prefs.caretStyle,
    prefs.difficulty,
    prefs.funbox,
    prefs.highlightMode,
    prefs.paceCaret,
    prefs.paceCaretWpm,
    prefs.soundPack,
    prefs.soundVolume,
    recentItems,
    rootItems,
    router,
    settingOptionItems,
    themeItems,
    updatePrefs,
  ]);

  const filtered: PaletteItem[] = useMemo(() => {
    if (effectiveView === "players") return viewItems;
    const raw = effectiveQuery.trim();
    const q = raw.startsWith(">") ? raw.slice(1).trim() : raw;
    if (!q) return viewItems;

    const pool = effectiveView === "root" ? flatSearchItems : viewItems;
    const scored: Array<{ item: PaletteItem; score: number }> = [];

    for (const item of pool) {
      const res = scorePaletteItem(q, item);
      if (res) {
        scored.push({
          item: { ...item, labelIndices: res.labelIndices },
          score: res.score + (item.active ? 8 : 0),
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const results = scored.map((s) => s.item);

    if (effectiveView === "root" && playerHits.length > 0 && !raw.startsWith(">")) {
      const matchedPlayers: PaletteItem[] = playerHits.map((p) => ({
        id: `player-${p.username}`,
        label: p.username,
        group: "players",
        hint: p.isPrivate ? "private" : p.bestWpm > 0 ? `${p.bestWpm} wpm` : "player",
        player: p,
        recordRecent: false,
        action: () => {
          closePalette();
          router.push(`/u/${encodeURIComponent(p.username)}`);
        },
      }));
      return [...matchedPlayers, ...results];
    }

    return results;
  }, [closePalette, effectiveQuery, effectiveView, flatSearchItems, playerHits, router, viewItems]);

  const showGroupHeaders = effectiveView === "root" && !effectiveQuery.trim();

  useEffect(() => {
    setSelectedIndex(0);
    rowRefs.current = [];
  }, [effectiveQuery, effectiveView]);

  // Auto-scroll highlighted row into view during keyboard navigation
  useEffect(() => {
    if (!rendered || closing) return;
    if (lastNavSourceRef.current !== "keyboard") return;
    rowRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [closing, rendered, selectedIndex]);

  // Load font stylesheets lazily when viewing or searching fonts so every row renders its real typeface
  useEffect(() => {
    if (!rendered || closing) return;
    if (effectiveView === "font" || filtered.some((item) => Boolean(item.fontPreview))) {
      for (const f of CODE_FONTS) {
        ensureFontLoaded(f.id);
      }
    }
  }, [closing, effectiveView, filtered, rendered]);

  // Live theme and font preview on selection
  useEffect(() => {
    if (!rendered || closing) return;
    const hovered = filtered[selectedIndex];
    const themeId = hovered?.id.startsWith("recent-theme-")
      ? hovered.id.replace("recent-theme-", "")
      : hovered?.id.startsWith("theme-")
      ? hovered.id.replace("theme-", "")
      : null;
    const fontId = hovered?.id.startsWith("recent-font-")
      ? hovered.id.replace("recent-font-", "")
      : hovered?.id.startsWith("font-")
      ? hovered.id.replace("font-", "")
      : null;

    if (themeId && (effectiveView === "theme" || effectiveQuery.trim().length > 0)) {
      applyThemeToDom(themeId, partnerThemeDefs);
    } else {
      const resolvedTheme = resolveAccessibleThemeId(
        prefs.theme,
        siteSettings.seasonal,
        siteSettings.defaultTheme,
        partnerThemeDefs
      );
      applyUserThemeToDom(resolvedTheme, prefs.themeMode, prefs.customTheme, partnerThemeDefs);
    }

    if (fontId && (effectiveView === "font" || effectiveQuery.trim().length > 0)) {
      ensureFontLoaded(fontId as typeof prefs.fontFamily);
      applyFontFamilyToDom(
        fontId as typeof prefs.fontFamily,
        prefs.codeLigatures,
        prefs.customFont,
        prefs.fontWeight
      );
    } else {
      applyFontFamilyToDom(
        prefs.fontFamily,
        prefs.codeLigatures,
        prefs.customFont,
        prefs.fontWeight
      );
    }
  }, [
    closing,
    effectiveQuery,
    effectiveView,
    filtered,
    partnerThemeDefs,
    prefs.codeLigatures,
    prefs.customFont,
    prefs.customTheme,
    prefs.fontFamily,
    prefs.fontWeight,
    prefs.theme,
    prefs.themeMode,
    rendered,
    selectedIndex,
    siteSettings.defaultTheme,
    siteSettings.seasonal,
  ]);

  if (!rendered) return null;

  const isAutoWriteView = effectiveView === "auto-write" && user?.role === "admin";
  const isTopFilterView = !isAutoWriteView && FILTER_TABS.some((t) => t.view === effectiveView);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const count = Math.max(1, filtered.length);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex((prev) => (prev + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex((prev) => (prev - 1 + count) % count);
    } else if (e.key === "Home") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex(count - 1);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex((prev) => Math.min(count - 1, prev + 6));
    } else if (e.key === "PageUp") {
      e.preventDefault();
      lastNavSourceRef.current = "keyboard";
      setSelectedIndex((prev) => Math.max(0, prev - 6));
    } else if (e.key === "Tab" && query === "" && isTopFilterView) {
      e.preventDefault();
      const idx = FILTER_TABS.findIndex((t) => t.view === effectiveView);
      const nextIdx = (idx + (e.shiftKey ? -1 : 1) + FILTER_TABS.length) % FILTER_TABS.length;
      jumpToView(FILTER_TABS[nextIdx]!.view);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[selectedIndex];
      if (target) runItem(target);
    } else if (e.key === "Backspace" && query === "" && view !== "root") {
      jumpToView("root");
    }
  };

  const placeholderText =
    isAutoWriteView
      ? "auto-write controls (admin only)"
      : effectiveView === "players"
      ? "search username..."
      : effectiveView === "root"
      ? "search commands, @player, l:lang, t:theme, m:mode..."
      : `search ${effectiveView}...`;

  let lastGroup: string | undefined;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center pt-[6vh] sm:pt-[10vh] px-3 sm:px-4 bg-black/65 ${
        closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
      }`}
      onMouseDown={closePalette}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className={`w-full max-w-[620px] rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70 overflow-hidden ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Search input bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--sub-alt)]/55">
          {view !== "root" ? (
            <button
              type="button"
              onClick={() => jumpToView("root")}
              aria-label="Back to all commands"
              className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft size={16} strokeWidth={1.75} />
            </button>
          ) : (
            <Search size={16} strokeWidth={1.75} className="text-[var(--sub)] shrink-0" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholderText}
            className="w-full bg-transparent text-[0.95rem] text-[var(--text)] placeholder:text-[var(--sub)] caret-[var(--main)] focus:outline-none no-focus-ring"
          />
          {playersLoading && (
            <Loader2 size={14} className="text-[var(--sub)] animate-spin shrink-0" />
          )}
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filter tabs */}
        {isTopFilterView && (
          <div className="flex items-center gap-1 px-3 py-2 border-b border-[var(--sub-alt)]/40 overflow-x-auto tc-no-scrollbar">
            {FILTER_TABS.map((tab) => {
              const active = effectiveView === tab.view;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => jumpToView(tab.view)}
                  className={`px-2 py-1 rounded-md text-[0.72rem] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--bg-alt)] text-[var(--main)] font-medium"
                      : "text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)]/50"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Results list or hidden admin auto-write controls */}
        {isAutoWriteView ? (
          <div className="p-4 flex flex-col gap-4 max-h-[460px] overflow-y-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--sub)]">Presets</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {AUTO_WRITE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateAdminAutoWrite(preset.patch)}
                    className="px-2.5 py-1 rounded-md bg-[var(--bg-alt)] border border-[var(--sub-alt)]/60 text-[var(--text)] hover:border-[var(--main)] hover:text-[var(--main)] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-lg bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-3.5">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text)]">Speed (supports decimals)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={20}
                      max={450}
                      step={0.01}
                      aria-label="Auto-write exact decimal WPM"
                      value={Number(adminAutoWrite.wpm.toFixed(2))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          updateAdminAutoWrite({ wpm: Math.max(20, Math.min(450, Math.round(v * 100) / 100)) });
                        }
                      }}
                      className="w-20 rounded bg-[var(--bg)] border border-[var(--sub-alt)]/60 px-2 py-0.5 text-right font-mono text-[var(--main)] tabular-nums"
                    />
                    <span className="text-[var(--sub)]">wpm</span>
                  </div>
                </div>
                <CustomSlider
                  ariaLabel="Auto-write speed in WPM"
                  min={20}
                  max={450}
                  step={0.1}
                  value={adminAutoWrite.wpm}
                  onChange={(wpm) => updateAdminAutoWrite({ wpm: Math.round(wpm * 100) / 100 })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text)]">Hidden countdown before start</span>
                  <span className="font-mono text-[var(--text)] tabular-nums">{adminAutoWrite.hiddenCountdownSec ?? 0}s</span>
                </div>
                <CustomSlider
                  ariaLabel="Hidden countdown before start"
                  min={0}
                  max={15}
                  step={1}
                  value={adminAutoWrite.hiddenCountdownSec ?? 0}
                  onChange={(hiddenCountdownSec) => updateAdminAutoWrite({ hiddenCountdownSec })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text)]">Simulated aborted runs (Tab + Enter)</span>
                  <span className="font-mono text-[var(--text)] tabular-nums">{adminAutoWrite.fakeAttempts ?? 0}</span>
                </div>
                <CustomSlider
                  ariaLabel="Simulated failed attempts before target run"
                  min={0}
                  max={5}
                  step={1}
                  value={adminAutoWrite.fakeAttempts ?? 0}
                  onChange={(fakeAttempts) => updateAdminAutoWrite({ fakeAttempts })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text)]">Consistency</span>
                  <span className="font-mono text-[var(--text)] tabular-nums">{adminAutoWrite.consistency}%</span>
                </div>
                <CustomSlider
                  ariaLabel="Auto-write consistency percentage"
                  min={40}
                  max={100}
                  step={1}
                  value={adminAutoWrite.consistency}
                  onChange={(consistency) => updateAdminAutoWrite({ consistency })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text)]">Accuracy</span>
                  <span className="font-mono text-[var(--text)] tabular-nums">{adminAutoWrite.accuracy}%</span>
                </div>
                <CustomSlider
                  ariaLabel="Auto-write accuracy percentage"
                  min={85}
                  max={100}
                  step={1}
                  value={adminAutoWrite.accuracy}
                  onChange={(accuracy) => updateAdminAutoWrite({ accuracy })}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {(
                [
                  {
                    key: "humanizer" as const,
                    label: "Humanizer",
                    hint: "Natural speed waves, jitter, and realistic rhythm",
                    value: adminAutoWrite.humanizer,
                    disabled: false,
                  },
                  {
                    key: "autoCorrectMistakes" as const,
                    label: "Auto-correct typos",
                    hint: "Backspace and retype simulated QWERTY mistakes",
                    value: adminAutoWrite.autoCorrectMistakes,
                    disabled: !adminAutoWrite.humanizer || adminAutoWrite.accuracy >= 100,
                  },
                  {
                    key: "pauseOnSymbols" as const,
                    label: "Symbol & line pauses",
                    hint: "Slightly slower on shifted brackets, symbols, and Enter",
                    value: adminAutoWrite.pauseOnSymbols,
                    disabled: !adminAutoWrite.humanizer,
                  },
                  {
                    key: "countForStats" as const,
                    label: "Count towards leaderboard & stats",
                    hint: adminAutoWrite.countForStats
                      ? "Saves to profile, XP, PBs, and leaderboard"
                      : "Preview only, excluded from stats and leaderboards",
                    value: adminAutoWrite.countForStats,
                    disabled: false,
                  },
                ] as const
              ).map((row) => (
                <button
                  key={row.key}
                  type="button"
                  disabled={row.disabled}
                  onClick={() => updateAdminAutoWrite({ [row.key]: !row.value })}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[var(--bg-alt)] border text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    row.value && !row.disabled
                      ? "border-[var(--main)]/45"
                      : "border-[var(--sub-alt)]/45"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[var(--text)] font-medium">{row.label}</div>
                    <div className="text-[0.68rem] text-[var(--sub)]">{row.hint}</div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded text-[0.68rem] font-medium ${
                      row.value && !row.disabled
                        ? "bg-[var(--main)] text-[var(--bg)]"
                        : "bg-[var(--bg)] text-[var(--sub)]"
                    }`}
                  >
                    {row.value ? "on" : "off"}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => jumpToView("root")}
                className="px-3 py-2 rounded-lg bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Back
              </button>
              {adminAutoWrite.enabled ? (
                <button
                  type="button"
                  onClick={() => {
                    stopAdminAutoWrite();
                    closePalette();
                  }}
                  className="px-4 py-2 rounded-lg bg-[var(--error)] text-white font-medium cursor-pointer"
                >
                  Stop auto-write
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    updateAdminAutoWrite({ enabled: true });
                    closePalette();
                    if (pathname !== "/" && !pathname.startsWith("/r/")) {
                      router.push("/");
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[var(--main)] text-[var(--bg)] font-medium cursor-pointer"
                >
                  Start auto-write
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="max-h-[min(380px,54dvh)] overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[var(--sub)] flex flex-col items-center gap-1.5">
              <span>nothing matched &quot;{effectiveQuery.trim()}&quot;</span>
              <span className="text-[0.68rem] opacity-75">
                try @username, l:python, t:tokyo, m:30, or f:fira
              </span>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === selectedIndex;
              const renderHeader =
                showGroupHeaders && item.group && item.group !== lastGroup;
              if (item.group) lastGroup = item.group;

              return (
                <div key={item.id}>
                  {renderHeader && (
                    <div className="px-4 pt-2.5 pb-1 text-[0.68rem] text-[var(--sub)]">
                      {item.group}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    type="button"
                    disabled={item.disabled}
                    onMouseMove={() => {
                      if (item.disabled) return;
                      if (selectedIndex !== idx) {
                        lastNavSourceRef.current = "mouse";
                        setSelectedIndex(idx);
                      }
                    }}
                    onClick={() => {
                      if (item.disabled) return;
                      runItem(item);
                    }}
                    className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-[0.86rem] transition-colors duration-75 ${
                      item.disabled
                        ? "opacity-40 cursor-not-allowed text-[var(--sub)]"
                        : selected
                        ? "bg-[var(--text)] text-[var(--bg)] font-medium cursor-pointer"
                        : "text-[var(--text)]/85 hover:bg-[var(--bg-alt)]/55 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.player ? (
                        <PalettePlayerAvatar
                          avatarUrl={item.player.avatarUrl}
                          githubHandle={item.player.githubHandle}
                          username={item.player.username}
                        />
                      ) : (
                        <span
                          className={`w-5 flex items-center justify-center shrink-0 ${
                            selected ? "text-[var(--bg)]" : "text-[var(--sub)]"
                          }`}
                        >
                          {item.icon}
                        </span>
                      )}
                      {item.parentLabel && item.optionValue ? (
                        <span className="flex items-center gap-2 min-w-0 truncate">
                          <span className="opacity-80 shrink-0">{item.parentLabel}</span>
                          <ChevronRight size={13} strokeWidth={2} className="opacity-65 shrink-0" />
                          <span className="w-3.5 inline-flex items-center justify-center shrink-0">
                            {item.active && (
                              <Check
                                size={13}
                                strokeWidth={2.4}
                                className={selected ? "text-[var(--bg)]" : "text-[var(--main)]"}
                                aria-label="active"
                              />
                            )}
                          </span>
                          <span className="truncate">{item.optionValue}</span>
                        </span>
                      ) : (
                        <>
                          <span
                            className="truncate"
                            style={item.fontPreview ? { fontFamily: item.fontPreview } : undefined}
                          >
                            <HighlightedLabel text={item.label} indices={item.labelIndices} />
                          </span>
                          {item.player && <PalettePlayerBadges player={item.player} />}
                          {item.active && (
                            <Check
                              size={13}
                              strokeWidth={2.2}
                              className={selected ? "text-[var(--bg)] shrink-0" : "text-[var(--main)] shrink-0"}
                              aria-label="active"
                            />
                          )}
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      {item.fontPreview && (
                        <span
                          style={{
                            fontFamily: item.fontPreview,
                            fontVariantLigatures: prefs.codeLigatures ? "contextual" : "none",
                          }}
                          className={`hidden sm:inline-block text-[0.75rem] tabular-nums transition-colors ${
                            selected ? "text-[var(--bg)]/80" : "text-[var(--sub)]"
                          }`}
                        >
                          {"const fn = () => 0 != 1"}
                        </span>
                      )}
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
                          className={`text-[0.72rem] tabular-nums ${
                            selected ? "text-[var(--bg)]/75" : "text-[var(--sub)]"
                          }`}
                        >
                          {item.hint}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>
        )}

        {/* Footer keyboard hints */}
        <div className="border-t border-[var(--sub-alt)]/50 px-4 py-2 flex items-center justify-between gap-3 text-[0.68rem] text-[var(--sub)] select-none">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="tc-kbd">↑↓</span>
              <span>move</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="tc-kbd">↵</span>
              <span>select</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <span className="tc-kbd">tab</span>
              <span>category</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="tc-kbd">esc</span>
              <span>close</span>
            </span>
          </div>
          <span className="tabular-nums shrink-0">
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>
        </div>
      </div>
    </div>
  );
}
