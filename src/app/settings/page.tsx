"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlignLeft,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FastForward,
  Flame,
  Gamepad2,
  Gauge,
  Hash,
  Image as ImageIcon,
  Indent,
  Keyboard,
  Link2,
  List,
  MousePointer2,
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Square,
  Star,
  TextCursor,
  Trash2,
  TriangleAlert,
  Type,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomColorPicker } from "@/components/ui/CustomColorPicker";
import { CustomNumberInput } from "@/components/ui/CustomNumberInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CustomSlider } from "@/components/ui/CustomSlider";
import {
  THEMES,
  applyCustomThemeToDom,
  applyThemeToDom,
  applyUserThemeToDom,
  findThemeById,
  getVisibleThemes,
  sanitizeHexColor,
  sortThemesDarkThenLight,
} from "@/lib/themes";
import {
  FUNBOX_DEFINITIONS,
  getFunboxConflict,
  resolveActiveFunboxes,
  toggleFunboxWithRules,
} from "@/lib/funboxes";
import { resolveEffectiveSeason, SEASON_MAP } from "@/lib/seasons";
import {
  CODE_FONTS,
  clearLocalCustomFont,
  ensureFontLoaded,
  getCustomFontCssStack,
  loadLocalCustomFont,
  saveLocalCustomFont,
  type FontCategory,
} from "@/lib/fonts";
import {
  clearLocalBackgroundImage,
  getLocalBackgroundImage,
  readImageFileAsDataUrl,
  sanitizeCustomBgUrl,
  setLocalBackgroundImage,
} from "@/lib/customBackground";
import {
  decodeSettingsPresetCode,
  decodeThemePresetCode,
  encodeSettingsPresetCode,
  encodeThemePresetCode,
} from "@/lib/presetCodes";
import { LANGUAGES } from "@/lib/languages";
import { LanguageIcon } from "@/components/LanguageIcon";
import { playKeySound, playTimeWarningTick, preloadSoundPack, previewKeySound } from "@/lib/sound";
import { ScrollToTop } from "@/components/ScrollToTop";
import {
  DEFAULT_CUSTOM_THEME,
  type CanvasWidthMode,
  type CaretStyle,
  type ConfidenceMode,
  type CustomBackgroundFit,
  type CustomThemeColors,
  type DeleteOnErrorMode,
  type DifficultyMode,
  type FontFamilyId,
  type FontWeightSetting,
  type FunboxMode,
  type HighlightMode,
  type IndicateTyposMode,
  type KeymapKeys,
  type KeymapLegendStyle,
  type KeymapMode,
  type KeymapStyle,
  type LiveMetricStyle,
  type LiveProgressColor,
  type LiveProgressStyle,
  type PublicUser,
  type QuickRestartMode,
  type RandomThemeMode,
  type RepeatQuotesMode,
  type SavedCustomTheme,
  type ShowAverageMode,
  type SmoothCaretSpeed,
  type SoundOnErrorMode,
  type SoundPack,
  type StopOnErrorMode,
  type TapeMode,
  type TimeWarningSeconds,
  type TypedEffectMode,
  type TypingSpeedUnit,
} from "@/lib/types";

type GroupId =
  | "behavior"
  | "input"
  | "sound"
  | "caret"
  | "appearance"
  | "theme"
  | "hide"
  | "account"
  | "danger";

const GROUPS: Array<{ id: GroupId; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { id: "behavior", label: "behavior", icon: Wrench },
  { id: "input", label: "input", icon: Keyboard },
  { id: "sound", label: "sound", icon: Volume2 },
  { id: "caret", label: "caret", icon: TextCursor },
  { id: "appearance", label: "appearance", icon: Palette },
  { id: "theme", label: "theme", icon: Paintbrush },
  { id: "hide", label: "hide elements", icon: EyeOff },
  { id: "account", label: "account", icon: User },
  { id: "danger", label: "danger zone", icon: TriangleAlert },
];

const CUSTOM_THEME_PRIMARY_FIELDS: Array<{ key: keyof CustomThemeColors; label: string }> = [
  { key: "bg", label: "background" },
  { key: "main", label: "main" },
  { key: "sub", label: "sub" },
  { key: "text", label: "text" },
  { key: "caret", label: "caret" },
  { key: "subAlt", label: "sub alt" },
  { key: "error", label: "error" },
  { key: "errorExtra", label: "extra error" },
];

const CUSTOM_THEME_COLORFUL_FIELDS: Array<{ key: keyof CustomThemeColors; label: string }> = [
  { key: "colorfulError", label: "error" },
  { key: "colorfulErrorExtra", label: "extra error" },
];

const SOUND_PACKS: Array<{ id: SoundPack; label: string }> = [
  { id: "off", label: "off" },
  { id: "thock", label: "thock" },
  { id: "creamy", label: "creamy" },
  { id: "nk_creams", label: "nk creams" },
  { id: "boba_u4t", label: "boba u4t" },
  { id: "holy_panda", label: "holy panda" },
  { id: "tealios", label: "tealios v2" },
  { id: "akko_lavender", label: "akko lavenders" },
  { id: "topre", label: "topre 45g" },
  { id: "rubber_keys", label: "rubber keys" },
  { id: "cherry_black_abs", label: "cherry black abs" },
  { id: "cherry_black", label: "cherry black pbt" },
  { id: "cherry_blue_abs", label: "cherry blue abs" },
  { id: "cherry_blue", label: "cherry blue pbt" },
  { id: "cherry_brown", label: "cherry brown pbt" },
  { id: "box_white", label: "kailh box white" },
  { id: "razer_green", label: "razer green" },
  { id: "trust_gxt", label: "trust gxt" },
  { id: "tactile", label: "tactile" },
  { id: "typewriter", label: "typewriter" },
  { id: "soft", label: "silent alpaca" },
  { id: "click", label: "click" },
  { id: "pop", label: "pop" },
  { id: "osu", label: "osu" },
  { id: "hitmarker", label: "hitmarker" },
  { id: "fist_fight", label: "fist fight" },
  { id: "pentatonic", label: "pentatonic" },
  { id: "wholetone", label: "wholetone" },
  { id: "beep", label: "beep" },
  { id: "sine", label: "sine" },
  { id: "triangle", label: "triangle" },
  { id: "square", label: "square" },
  { id: "sawtooth", label: "sawtooth" },
  { id: "mechanical", label: "mechanical" },
];

function SettingRow({
  icon,
  title,
  description,
  children,
  stack = false,
  visible = true,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  stack?: boolean;
  visible?: boolean;
}) {
  if (!visible) return null;
  if (stack) {
    return (
      <div className="flex flex-col gap-3 py-2">
        <div>
          <div className="flex items-center gap-2 text-[0.88rem] text-[var(--sub)]">
            <span className="shrink-0">{icon}</span>
            <span>{title}</span>
          </div>
          <p className="text-[0.88rem] text-[var(--text)]/90 mt-1 leading-snug">{description}</p>
        </div>
        <div>{children}</div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-4 md:gap-8 items-center py-2">
      <div>
        <div className="flex items-center gap-2 text-[0.88rem] text-[var(--sub)]">
          <span className="shrink-0">{icon}</span>
          <span>{title}</span>
        </div>
        <p className="text-[0.88rem] text-[var(--text)]/90 mt-1 leading-snug">{description}</p>
      </div>
      <div className="w-full">{children}</div>
    </div>
  );
}

function SegmentedButtons<T extends string | number>({
  options,
  value,
  onChange,
  onHoverChange,
  columns,
}: {
  options: Array<{ id: T; label: string; style?: React.CSSProperties }>;
  value: T;
  onChange: (next: T) => void;
  onHoverChange?: (hovered: T | null) => void;
  columns?: number;
}) {
  const responsiveColClass =
    columns === 2
      ? "grid grid-cols-2 gap-2"
      : columns === 3
      ? "grid grid-cols-2 sm:grid-cols-3 gap-2"
      : columns === 4
      ? "grid grid-cols-2 sm:grid-cols-4 gap-2"
      : columns === 5
      ? "grid grid-cols-2 sm:grid-cols-5 gap-2"
      : columns && columns >= 6
      ? "grid grid-cols-2 sm:grid-cols-6 gap-2"
      : "flex flex-wrap sm:flex-nowrap gap-2";

  return (
    <div className={responsiveColClass}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={String(opt.id)}
            type="button"
            onClick={() => onChange(opt.id)}
            onMouseEnter={() => onHoverChange?.(opt.id)}
            onMouseLeave={() => onHoverChange?.(null)}
            className={`${active ? "tc-mt-btn-active" : "tc-mt-btn"} ${
              columns ? "w-full" : "flex-1"
            } text-[0.82rem] py-2.5 px-3.5 whitespace-nowrap`}
          >
            <span style={opt.style}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ToggleButtons({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <SegmentedButtons
      value={value ? "on" : "off"}
      onChange={(next) => onChange(next === "on")}
      options={[
        { id: "off", label: "off" },
        { id: "on", label: "on" },
      ]}
    />
  );
}

function AccordionGroup({
  id,
  label,
  open,
  onToggle,
  children,
}: {
  id: GroupId;
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section id={`group-${id}`} className="scroll-mt-8 flex flex-col gap-3">
      <button
        type="button"
        onClick={onToggle}
        className="w-fit flex items-center gap-2.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer no-focus-ring"
      >
        <ChevronDown
          size={22}
          strokeWidth={2.5}
          className={`transition-transform duration-200 ${open ? "rotate-0" : "-rotate-90"}`}
        />
        <h2 className="text-[1.5rem] font-normal tracking-tight">{label}</h2>
      </button>

      <div className="tc-accordion-content -mx-1.5" data-open={open ? "true" : "false"}>
        <div className="tc-accordion-inner">
          <div className="flex flex-col gap-5 px-1.5 pt-1.5 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

function SettingsContent() {
  const { prefs, updatePrefs, resetPrefs, user, setUser, siteSettings, partnerThemeDefs } = useApp();

  const visibleThemes = useMemo(
    () => getVisibleThemes(siteSettings.seasonal, partnerThemeDefs),
    [siteSettings.seasonal, partnerThemeDefs]
  );
  const seasonalThemes = useMemo(
    () => visibleThemes.filter((t) => Boolean(t.season)),
    [visibleThemes]
  );
  const partnerThemeList = useMemo(
    () => visibleThemes.filter((t) => Boolean(t.partner)),
    [visibleThemes]
  );
  const coreThemes = useMemo(
    () => sortThemesDarkThenLight(visibleThemes.filter((t) => !t.season && !t.partner)),
    [visibleThemes]
  );
  const favoriteThemeList = useMemo(
    () =>
      sortThemesDarkThenLight(
        visibleThemes.filter((t) => prefs.favoriteThemes.includes(t.id))
      ),
    [visibleThemes, prefs.favoriteThemes]
  );

  const [search, setSearch] = useState("");
  const [themeFilter, setThemeFilter] = useState<"all" | "dark" | "light" | "favorite">("all");
  const [fontCategory, setFontCategory] = useState<"all" | FontCategory>("all");
  const [customFontNameDraft, setCustomFontNameDraft] = useState(prefs.customFont?.name || "");
  const [customFontUrlDraft, setCustomFontUrlDraft] = useState(prefs.customFont?.url || "");
  const [customFontStatus, setCustomFontStatus] = useState<string | null>(null);
  const [localFontName, setLocalFontName] = useState<string>("");

  const [bgUrlDraft, setBgUrlDraft] = useState(prefs.customBackground?.url || "");
  const [hasLocalBg, setHasLocalBg] = useState(false);
  const [bgStatus, setBgStatus] = useState<string | null>(null);

  const [saveThemeOpen, setSaveThemeOpen] = useState(false);
  const [saveThemeName, setSaveThemeName] = useState("");
  const [importThemeOpen, setImportThemeOpen] = useState(false);
  const [importThemeDraft, setImportThemeDraft] = useState("");
  const [customThemeStatus, setCustomThemeStatus] = useState<string | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [hoveredClickSound, setHoveredClickSound] = useState<SoundPack | null>(null);
  const [hoveredErrorSound, setHoveredErrorSound] = useState<SoundOnErrorMode | null>(null);

  useEffect(() => {
    if (!hoveredClickSound && !hoveredErrorSound) return;
    if (hoveredClickSound && hoveredClickSound !== "off") {
      preloadSoundPack(hoveredClickSound, "off");
    }
    if (hoveredErrorSound && hoveredErrorSound !== "off") {
      preloadSoundPack(prefs.soundPack, hoveredErrorSound);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (hoveredClickSound && hoveredClickSound !== "off") {
        const kind =
          e.key === "Backspace"
            ? "backspace"
            : e.key === "Enter"
            ? "enter"
            : e.key === " "
            ? "space"
            : "ok";
        playKeySound(hoveredClickSound, kind, prefs.soundVolume, "off");
        return;
      }
      if (hoveredErrorSound && hoveredErrorSound !== "off") {
        playKeySound(prefs.soundPack, "err", prefs.soundVolume, hoveredErrorSound);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hoveredClickSound, hoveredErrorSound, prefs.soundPack, prefs.soundVolume]);
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({
    behavior: true,
    input: true,
    sound: true,
    caret: true,
    appearance: true,
    theme: true,
    hide: true,
    account: true,
    danger: true,
  });

  const [customHexDraft, setCustomHexDraft] = useState<CustomThemeColors>(
    prefs.customTheme ?? DEFAULT_CUSTOM_THEME
  );

  useEffect(() => {
    setCustomHexDraft(prefs.customTheme ?? DEFAULT_CUSTOM_THEME);
  }, [prefs.customTheme]);

  useEffect(() => {
    setCustomFontNameDraft(prefs.customFont?.name || "");
    setCustomFontUrlDraft(prefs.customFont?.url || "");
    const localFont = loadLocalCustomFont();
    setLocalFontName(localFont?.name || "");
    setHasLocalBg(Boolean(getLocalBackgroundImage()));
    setBgUrlDraft(prefs.customBackground?.url || "");
  }, [prefs.customBackground?.url, prefs.customFont?.name, prefs.customFont?.url]);

  // Preload preset fonts cleanly when browsing Settings
  useEffect(() => {
    for (const f of CODE_FONTS) {
      ensureFontLoaded(f.id);
    }
  }, []);

  const toggleFavoriteTheme = (themeId: string) => {
    const current = prefs.favoriteThemes ?? [];
    const next = current.includes(themeId)
      ? current.filter((id) => id !== themeId)
      : [...current, themeId];
    updatePrefs({ favoriteThemes: next });
  };

  const updateCustomThemeColor = (key: keyof CustomThemeColors, value: string) => {
    setCustomHexDraft((prev) => ({ ...prev, [key]: value }));
    if (/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
      const sanitized = sanitizeHexColor(
        value,
        DEFAULT_CUSTOM_THEME[key] ?? DEFAULT_CUSTOM_THEME.error
      );
      const next: CustomThemeColors = {
        ...DEFAULT_CUSTOM_THEME,
        ...prefs.customTheme,
        [key]: sanitized,
      };
      if (key === "bg") {
        // Keep secondary recessed surface harmonised with custom background unless explicitly customized elsewhere
        next.bgAlt = sanitized;
      }
      updatePrefs({ themeMode: "custom", customTheme: next });
    }
  };

  const loadPresetIntoCustom = () => {
    const preset = findThemeById(prefs.theme, partnerThemeDefs) ?? THEMES[0]!;
    const next: CustomThemeColors = {
      bg: preset.bg,
      bgAlt: preset.bgAlt,
      main: preset.main,
      caret: preset.caret,
      sub: preset.sub,
      subAlt: preset.subAlt,
      text: preset.text,
      error: preset.error,
      errorExtra: preset.errorExtra,
      colorfulError: preset.error,
      colorfulErrorExtra: preset.errorExtra,
    };
    setCustomHexDraft(next);
    updatePrefs({ themeMode: "custom", customTheme: next });
    setCustomThemeStatus(`Loaded "${preset.name}" into custom palette.`);
    window.setTimeout(() => setCustomThemeStatus(null), 2200);
  };

  const handleShareCustomTheme = async () => {
    try {
      const code = encodeThemePresetCode({
        ...DEFAULT_CUSTOM_THEME,
        ...prefs.customTheme,
      });
      await navigator.clipboard.writeText(code);
      setCustomThemeStatus("Copied shareable custom theme code.");
    } catch {
      setCustomThemeStatus("Could not copy custom theme code.");
    }
    window.setTimeout(() => setCustomThemeStatus(null), 2400);
  };

  const handleSaveCustomTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveThemeName.trim().slice(0, 40);
    if (!trimmed) return;
    const entry: SavedCustomTheme = {
      id: `custom-${Date.now().toString(36)}`,
      name: trimmed,
      colors: {
        ...DEFAULT_CUSTOM_THEME,
        ...prefs.customTheme,
      },
    };
    const nextSaved = [...(prefs.savedCustomThemes ?? []).slice(-23), entry];
    updatePrefs({ savedCustomThemes: nextSaved });
    setSaveThemeName("");
    setSaveThemeOpen(false);
    setCustomThemeStatus(`Saved "${trimmed}".`);
    window.setTimeout(() => setCustomThemeStatus(null), 2200);
  };

  const handleImportCustomTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const res = decodeThemePresetCode(importThemeDraft);
    if (!res.ok) {
      setCustomThemeStatus(res.error);
      window.setTimeout(() => setCustomThemeStatus(null), 2800);
      return;
    }
    setCustomHexDraft(res.colors);
    updatePrefs({ themeMode: "custom", customTheme: res.colors });
    setImportThemeDraft("");
    setImportThemeOpen(false);
    setCustomThemeStatus(res.name ? `Applied theme "${res.name}".` : "Applied custom theme code.");
    window.setTimeout(() => setCustomThemeStatus(null), 2400);
  };

  const handleUploadCustomFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2_500_000) {
      setCustomFontStatus("Font file must be under 2.5 MB.");
      window.setTimeout(() => setCustomFontStatus(null), 2600);
      return;
    }
    const cleanName = file.name.replace(/\.(ttf|otf|woff2?)$/i, "").slice(0, 48) || "custom font";
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read font file."));
        reader.readAsDataURL(file);
      });
      if (!saveLocalCustomFont(cleanName, dataUrl)) {
        setCustomFontStatus("Browser storage is full for local fonts.");
        window.setTimeout(() => setCustomFontStatus(null), 2600);
        return;
      }
      setLocalFontName(cleanName);
      setCustomFontNameDraft(cleanName);
      updatePrefs({
        fontFamily: "custom",
        customFont: { name: cleanName, source: "local", url: "" },
      });
      setCustomFontStatus(`Loaded local font "${cleanName}".`);
      window.setTimeout(() => setCustomFontStatus(null), 2400);
    } catch {
      setCustomFontStatus("Could not load font file.");
      window.setTimeout(() => setCustomFontStatus(null), 2400);
    }
  };

  const handleApplyCustomFont = () => {
    const name = customFontNameDraft.replace(/["'<>\\;{}]/g, "").trim().slice(0, 64);
    const url = customFontUrlDraft.trim().slice(0, 500);
    if (!name && !url) {
      setCustomFontStatus("Enter a font family name or stylesheet URL.");
      window.setTimeout(() => setCustomFontStatus(null), 2400);
      return;
    }
    if (url && !/^https:\/\//i.test(url)) {
      setCustomFontStatus("Stylesheet URL must start with https://");
      window.setTimeout(() => setCustomFontStatus(null), 2600);
      return;
    }
    updatePrefs({
      fontFamily: "custom",
      customFont: {
        name: name || "custom",
        source: url ? "url" : "system",
        url,
      },
    });
    setCustomFontStatus(`Applied custom font "${name || "custom"}".`);
    window.setTimeout(() => setCustomFontStatus(null), 2200);
  };

  const handleClearCustomFont = () => {
    clearLocalCustomFont();
    setLocalFontName("");
    setCustomFontNameDraft("");
    setCustomFontUrlDraft("");
    updatePrefs({
      fontFamily: prefs.fontFamily === "custom" ? "roboto-mono" : prefs.fontFamily,
      customFont: { name: "", source: "none", url: "" },
    });
    setCustomFontStatus("Cleared custom font.");
    window.setTimeout(() => setCustomFontStatus(null), 2000);
  };

  const handleUploadLocalBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (!setLocalBackgroundImage(dataUrl)) {
        setBgStatus("Image too large for browser local storage.");
        window.setTimeout(() => setBgStatus(null), 2800);
        return;
      }
      setHasLocalBg(true);
      setBgStatus("Local background saved in this browser.");
      window.setTimeout(() => setBgStatus(null), 2400);
    } catch {
      setBgStatus("Could not load image file.");
      window.setTimeout(() => setBgStatus(null), 2400);
    }
  };

  const handleSaveBgUrl = (rawUrl: string) => {
    setBgUrlDraft(rawUrl);
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      updatePrefs({
        customBackground: { ...prefs.customBackground, url: "" },
      });
      return;
    }
    const safe = sanitizeCustomBgUrl(trimmed);
    if (safe) {
      updatePrefs({
        customBackground: { ...prefs.customBackground, url: safe.slice(0, 500) },
      });
    }
  };

  // Profile state
  const [bio, setBio] = useState(user?.bio ?? "");
  const [githubHandle, setGithubHandle] = useState(user?.githubHandle ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [activeSessions, setActiveSessions] = useState<number | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);

  // Data state
  const [confirmClearStep, setConfirmClearStep] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [dataStatus, setDataStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [configStatus, setConfigStatus] = useState<string | null>(null);

  useEffect(() => {
    setBio(user?.bio ?? "");
    setGithubHandle(user?.githubHandle ?? "");
  }, [user?.bio, user?.githubHandle]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/account?info=sessions", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ activeSessions?: number }>) : null))
      .then((d) => {
        if (d?.activeSessions !== undefined) setActiveSessions(d.activeSessions);
      })
      .catch(() => undefined);
  }, [user]);

  const toggleGroup = (id: GroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpToGroup = (id: GroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      document.getElementById(`group-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 20);
  };

  const q = search.trim().toLowerCase();
  const match = (...terms: string[]) => !q || terms.some((t) => t.toLowerCase().includes(q));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    setProfileSaving(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, githubHandle }),
      });
      const j = (await res.json().catch(() => ({}))) as { user?: PublicUser; error?: string };
      if (!res.ok) {
        setProfileStatus({ kind: "err", text: j.error || "Could not save profile." });
        return;
      }
      if (j.user) setUser(j.user);
      setProfileStatus({ kind: "ok", text: "Profile saved." });
    } catch {
      setProfileStatus({ kind: "err", text: "Network error while saving profile." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    if (newPassword.length < 8) {
      setPasswordStatus({ kind: "err", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ kind: "err", text: "New passwords do not match." });
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPasswordStatus({ kind: "err", text: j.error || "Could not update password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordStatus({ kind: "ok", text: "Password updated." });
    } catch {
      setPasswordStatus({ kind: "err", text: "Network error while updating password." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionStatus(null);
    const res = await fetch("/api/account?scope=other-sessions", { method: "DELETE" });
    const j = (await res.json().catch(() => ({}))) as { revoked?: number };
    if (res.ok) {
      const revoked = j.revoked ?? 0;
      setActiveSessions(1);
      setSessionStatus(
        revoked > 0
          ? `Signed out ${revoked} other device${revoked === 1 ? "" : "s"}.`
          : "No other active sessions found."
      );
    }
  };

  const handleClearHistory = async () => {
    setDataStatus(null);
    const res = await fetch("/api/account?scope=history", { method: "DELETE" });
    const j = (await res.json().catch(() => ({}))) as { deleted?: number };
    setConfirmClearStep(false);
    if (res.ok) {
      setDataStatus({
        kind: "ok",
        text: `Cleared ${j.deleted ?? 0} saved test result${j.deleted === 1 ? "" : "s"}.`,
      });
    } else {
      setDataStatus({ kind: "err", text: "Could not clear test history." });
    }
  };

  const handleExportConfigCode = async () => {
    try {
      const code = encodeSettingsPresetCode(prefs);
      await navigator.clipboard.writeText(code);
      setConfigStatus("Copied shareable settings preset code.");
      window.setTimeout(() => setConfigStatus(null), 2400);
    } catch {
      setConfigStatus("Could not copy settings preset code.");
    }
  };

  const handleExportConfig = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(prefs, null, 2));
      setConfigStatus("Copied config JSON to clipboard.");
      window.setTimeout(() => setConfigStatus(null), 2000);
    } catch {
      setConfigStatus("Could not copy config JSON.");
    }
  };

  const handleImportConfig = () => {
    setImportDraft("");
    setImportModalOpen(true);
  };

  const handleConfirmImport = (e: React.FormEvent) => {
    e.preventDefault();
    const res = decodeSettingsPresetCode(importDraft);
    if (!res.ok) {
      setConfigStatus(res.error);
      window.setTimeout(() => setConfigStatus(null), 2800);
      return;
    }
    updatePrefs(res.prefs);
    setConfigStatus("Imported settings preset successfully.");
    setImportModalOpen(false);
    window.setTimeout(() => setConfigStatus(null), 2400);
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto py-8 pb-20 flex flex-col gap-10">
      {/* Quick-jump navigation bar + search */}
      <div className="flex flex-col gap-4">
        <nav
          aria-label="Settings sections"
          className="w-full rounded-xl bg-[var(--bg-alt)] px-4 py-3 sm:px-6 sm:py-3.5 flex flex-wrap items-center justify-around gap-x-5 gap-y-2.5 text-[0.82rem] text-[var(--sub)]"
        >
          {GROUPS.map((g) => {
            const Icon = g.icon;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => jumpToGroup(g.id)}
                className="inline-flex items-center gap-2 hover:text-[var(--text)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                <Icon size={15} className="shrink-0" />
                <span>{g.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="relative max-w-md w-full mx-auto">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settings..."
            className="tc-input pl-10 py-2.5 text-xs rounded-xl"
          />
        </div>
      </div>

      {/* 1. BEHAVIOR */}
      <AccordionGroup
        id="behavior"
        label="behavior"
        open={Boolean(q) || openGroups.behavior}
        onToggle={() => toggleGroup("behavior")}
      >
        <SettingRow
          icon={<Star size={13} />}
          title="difficulty"
          description="Normal is the classic typing test experience. Expert fails the test if you submit a space or newline with an incorrect word. Master fails on any single incorrect key."
          visible={match("difficulty", "normal", "expert", "master", "behavior")}
        >
          <SegmentedButtons<DifficultyMode>
            value={prefs.difficulty}
            onChange={(difficulty) => updatePrefs({ difficulty })}
            options={[
              { id: "normal", label: "normal" },
              { id: "expert", label: "expert" },
              { id: "master", label: "master" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<RotateCw size={13} />}
          title="quick restart"
          description='Press tab or esc to quickly restart the test. Selecting "esc" moves opening the command line search to the tab key.'
          visible={match("quick restart", "tab", "esc", "behavior")}
        >
          <SegmentedButtons<QuickRestartMode>
            value={prefs.quickRestart}
            onChange={(quickRestart) => updatePrefs({ quickRestart })}
            options={[
              { id: "off", label: "off" },
              { id: "esc", label: "esc" },
              { id: "tab", label: "tab" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<RotateCw size={13} />}
          title="repeat snippet"
          description="When restarting mid test, replay the exact same code snippet instead of generating a new one."
          visible={match("repeat snippet", "repeat", "quotes", "same", "restart", "behavior")}
        >
          <SegmentedButtons<RepeatQuotesMode>
            value={prefs.repeatQuotes}
            onChange={(repeatQuotes) => updatePrefs({ repeatQuotes })}
            options={[
              { id: "off", label: "off" },
              { id: "typing", label: "typing" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<EyeOff size={13} />}
          title="blind mode"
          description="No errors or incorrect characters are highlighted while typing. Helps you focus on raw speed."
          visible={match("blind mode", "errors", "behavior")}
        >
          <ToggleButtons value={prefs.blindMode} onChange={(blindMode) => updatePrefs({ blindMode })} />
        </SettingRow>

        <SettingRow
          icon={<List size={13} />}
          title="single list command line"
          description='When enabled, pressing escape shows all commands immediately. Selecting "manual" keeps the clean Search... bar until you type.'
          visible={match("single list command line", "search", "escape", "behavior")}
        >
          <SegmentedButtons<"manual" | "on">
            value={prefs.singleListCommandLine}
            onChange={(singleListCommandLine) => updatePrefs({ singleListCommandLine })}
            options={[
              { id: "manual", label: "manual" },
              { id: "on", label: "on" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="min speed"
          description="Automatically fails and restarts a test if your speed drops below a threshold."
          visible={match("min speed", "wpm", "threshold", "behavior")}
        >
          <div className="flex flex-col gap-2">
            <CustomNumberInput
              value={prefs.minSpeedWpm}
              min={10}
              max={250}
              step={5}
              suffix="wpm"
              ariaLabel="Minimum speed"
              onChange={(minSpeedWpm) => updatePrefs({ minSpeedWpm })}
            />
            <SegmentedButtons<"off" | "custom">
              value={prefs.minSpeedMode}
              onChange={(minSpeedMode) => updatePrefs({ minSpeedMode })}
              options={[
                { id: "off", label: "off" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Flame size={13} />}
          title="min accuracy"
          description="Automatically fails and restarts a test if your accuracy falls below a threshold."
          visible={match("min accuracy", "acc", "threshold", "behavior")}
        >
          <div className="flex flex-col gap-2">
            <CustomNumberInput
              value={prefs.minAccPercent}
              min={50}
              max={100}
              step={1}
              suffix="%"
              ariaLabel="Minimum accuracy"
              onChange={(minAccPercent) => updatePrefs({ minAccPercent })}
            />
            <SegmentedButtons<"off" | "custom">
              value={prefs.minAccMode}
              onChange={(minAccMode) => updatePrefs({ minAccMode })}
              options={[
                { id: "off", label: "off" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<LanguageIcon language={prefs.language} size={13} />}
          title="language"
          description="Change which programming language you want to type."
          visible={match("language", "programming", "default", "behavior")}
        >
          <CustomSelect
            ariaLabel="Default programming language"
            value={prefs.language}
            searchable
            searchPlaceholder="search language..."
            onChange={(val) => updatePrefs({ language: val as typeof prefs.language })}
            options={LANGUAGES.map((l) => ({
              value: l.id,
              label: l.name,
              hint: l.tier === "beta" ? `.${l.short} · beta` : `.${l.short}`,
              icon: <LanguageIcon language={l.id} size={13} />,
            }))}
            buttonClassName="bg-[var(--bg-alt)] py-2.5"
          />
        </SettingRow>

        <SettingRow
          icon={<Gamepad2 size={13} />}
          title="funbox (unranked · practice only)"
          description="Stack compatible modes to alter code generation, visuals, or behavior. Incompatible modes in the same conflict group cannot stack. Funbox runs never count toward leaderboards or PBs."
          stack
          visible={match("funbox", "caps", "crt", "earthquake", "nausea", "mirror", "weakspot", "nospace", "practice", "behavior")}
        >
          {(() => {
            const activeFbs = resolveActiveFunboxes(prefs);
            return (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {FUNBOX_DEFINITIONS.map((fb) => {
                    const active = activeFbs.includes(fb.id);
                    const conflictId = active ? null : getFunboxConflict(fb.id, activeFbs);
                    const conflictMeta = conflictId
                      ? FUNBOX_DEFINITIONS.find((f) => f.id === conflictId)
                      : null;
                    return (
                      <button
                        key={fb.id}
                        type="button"
                        disabled={Boolean(conflictId)}
                        title={
                          conflictMeta
                            ? `Conflicts with "${conflictMeta.label}"`
                            : fb.description
                        }
                        onClick={() => {
                          const next = toggleFunboxWithRules(activeFbs, fb.id);
                          updatePrefs({
                            funboxes: next,
                            funbox: next[0] ?? "none",
                          });
                        }}
                        className={`${
                          active ? "tc-mt-btn-active" : "tc-mt-btn"
                        } w-full flex flex-col items-start justify-center gap-0.5 text-left py-2.5 px-3.5 ${
                          conflictId ? "opacity-35 cursor-not-allowed" : ""
                        }`}
                      >
                        <span className="text-[0.82rem] leading-tight" style={fb.previewStyle}>
                          {fb.label}
                        </span>
                        <span className="text-[0.68rem] opacity-65 leading-tight truncate w-full">
                          {conflictMeta ? `conflicts: ${conflictMeta.label}` : fb.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {activeFbs.length > 0 && (
                  <div className="flex items-center justify-between gap-3 text-xs text-[var(--sub)]">
                    <span>
                      active ({activeFbs.length}): practice only, unranked
                    </span>
                    <button
                      type="button"
                      onClick={() => updatePrefs({ funboxes: [], funbox: "none" })}
                      className="text-[var(--error)] hover:underline cursor-pointer"
                    >
                      clear all funboxes
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </SettingRow>

        <SettingRow
          icon={<TriangleAlert size={13} />}
          title="practice-only chaos settings (unranked)"
          description="Optional troll & chaos modifiers you can toggle on for practice runs. Tests remain unranked while any chaos modifier is enabled."
          stack
          visible={match("troll", "chaos", "runaway", "blur", "rainbow", "swap", "unranked", "practice", "behavior")}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                { key: "runawayRestart", label: "runaway restart", desc: "button dodges cursor" },
                { key: "blurPulse", label: "blur pulse", desc: "canvas softly blurs in waves" },
                { key: "rainbowChaos", label: "rainbow hue", desc: "cycles colors on canvas" },
                { key: "swapKeys", label: "vowel swap", desc: "60% chance to swap vowels" },
              ] as const
            ).map((item) => {
              const enabled = Boolean(prefs.chaosSettings?.[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    updatePrefs({
                      chaosSettings: {
                        ...(prefs.chaosSettings ?? {
                          runawayRestart: false,
                          blurPulse: false,
                          rainbowChaos: false,
                          swapKeys: false,
                        }),
                        [item.key]: !enabled,
                      },
                    })
                  }
                  className={`${
                    enabled ? "tc-mt-btn-active" : "tc-mt-btn"
                  } w-full flex flex-col items-start gap-0.5 text-left py-2.5 px-3.5`}
                >
                  <span className="text-[0.82rem] leading-tight">{item.label}</span>
                  <span className="text-[0.68rem] opacity-65 leading-tight">{item.desc}</span>
                </button>
              );
            })}
          </div>
        </SettingRow>
      </AccordionGroup>

      {/* 2. INPUT */}
      <AccordionGroup
        id="input"
        label="input"
        open={Boolean(q) || openGroups.input}
        onToggle={() => toggleGroup("input")}
      >
        <SettingRow
          icon={<Square size={12} />}
          title="stop on error"
          description="Letter mode stops input when pressing any incorrect character. Word mode blocks advancing to the next token until mistakes are corrected."
          visible={match("stop on error", "word", "letter", "input")}
        >
          <SegmentedButtons<StopOnErrorMode>
            value={prefs.stopOnErrorMode}
            onChange={(stopOnErrorMode) =>
              updatePrefs({ stopOnErrorMode, stopOnError: stopOnErrorMode === "letter" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "word", label: "word" },
              { id: "letter", label: "letter" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Trash2 size={13} />}
          title="delete on error"
          description="Automatically delete mistakes so you build clean muscle memory. Letter removes the previous character, word clears the current token."
          visible={match("delete on error", "backspace", "mistake", "letter", "word", "input")}
        >
          <SegmentedButtons<DeleteOnErrorMode>
            value={prefs.deleteOnError}
            onChange={(deleteOnError) => updatePrefs({ deleteOnError })}
            options={[
              { id: "off", label: "off" },
              { id: "letter", label: "letter" },
              { id: "word", label: "word" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Shield size={13} />}
          title="confidence mode"
          description="When enabled, you cannot backspace back into previous words or lines. Max disables backspace completely."
          visible={match("confidence mode", "backspace", "max", "input")}
        >
          <SegmentedButtons<ConfidenceMode>
            value={prefs.confidenceMode}
            onChange={(confidenceMode) => updatePrefs({ confidenceMode })}
            options={[
              { id: "off", label: "off" },
              { id: "on", label: "on" },
              { id: "max", label: "max" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Shield size={13} />}
          title="freedom mode"
          description="Allow backspacing across words even when confidence mode is enabled."
          visible={prefs.confidenceMode === "on" && match("freedom mode", "backspace", "confidence", "input")}
        >
          <ToggleButtons
            value={prefs.freedomMode}
            onChange={(freedomMode) => updatePrefs({ freedomMode })}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="indicate typos"
          description='Shows typos you made. "below" renders your typed key underneath, "replace" swaps it inline.'
          visible={match("indicate typos", "replace", "below", "input")}
        >
          <SegmentedButtons<IndicateTyposMode>
            value={prefs.indicateTypos}
            onChange={(indicateTypos) => updatePrefs({ indicateTypos })}
            options={[
              { id: "off", label: "off" },
              { id: "below", label: "below" },
              { id: "replace", label: "replace" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<EyeOff size={13} />}
          title="hide extra letters"
          description="Prevents wrong characters on spaces from showing extra typed glyphs."
          visible={match("hide extra letters", "extra", "typo", "input")}
        >
          <ToggleButtons
            value={prefs.hideExtraLetters}
            onChange={(hideExtraLetters) => updatePrefs({ hideExtraLetters })}
          />
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="lazy mode"
          description="Relax letter case matching when practicing casual coding speed."
          visible={match("lazy mode", "case", "relaxed", "input")}
        >
          <ToggleButtons
            value={prefs.lazyMode}
            onChange={(lazyMode) => updatePrefs({ lazyMode })}
          />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="highlight bracket pairs"
          description="Subtly underlines matching delimiters near your cursor in code snippets."
          visible={match("highlight bracket pairs", "brackets", "pairs", "input")}
        >
          <ToggleButtons
            value={prefs.highlightBracketPairs}
            onChange={(highlightBracketPairs) => updatePrefs({ highlightBracketPairs })}
          />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="auto skip comments"
          description="Automatically advance past leading comment lines when starting or pressing enter."
          visible={match("auto skip comments", "comments", "skip", "input")}
        >
          <ToggleButtons
            value={prefs.autoSkipComments}
            onChange={(autoSkipComments) => updatePrefs({ autoSkipComments })}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="symbol hints"
          description="Show subtle keyboard tips for tricky shift/symbol pairs while practicing."
          visible={match("symbol hints", "hints", "symbols", "input")}
        >
          <ToggleButtons
            value={prefs.symbolHints}
            onChange={(symbolHints) => updatePrefs({ symbolHints })}
          />
        </SettingRow>

        <SettingRow
          icon={<Indent size={13} />}
          title="auto indent on enter"
          description="Automatically skip leading indentation spaces after pressing enter."
          visible={match("auto indent", "enter", "input")}
        >
          <ToggleButtons value={prefs.autoIndent} onChange={(autoIndent) => updatePrefs({ autoIndent })} />
        </SettingRow>

        <SettingRow
          icon={<Indent size={13} />}
          title="code unindent on backspace"
          description="Deletes a whole blank indentation line back to the previous line when pressing backspace."
          visible={match("unindent", "backspace", "indent", "input")}
        >
          <ToggleButtons
            value={prefs.codeUnindentOnBackspace}
            onChange={(codeUnindentOnBackspace) => updatePrefs({ codeUnindentOnBackspace })}
          />
        </SettingRow>

        <SettingRow
          icon={<Square size={12} />}
          title="strict space"
          description="Blocks advancing with space when a non-space character is expected and counts it as an error."
          visible={match("strict space", "space", "error", "input")}
        >
          <ToggleButtons
            value={prefs.strictSpace}
            onChange={(strictSpace) => updatePrefs({ strictSpace })}
          />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="ide auto-close pairs"
          description="Auto-complete matching (), {}, [], and quotes, and let you type past editor-closed delimiters without error or hesitation penalty."
          visible={match("auto-close", "pairs", "brackets", "input")}
        >
          <ToggleButtons
            value={prefs.autoClosePairs}
            onChange={(autoClosePairs) => updatePrefs({ autoClosePairs })}
          />
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="syntax highlighting"
          description="Choose whether syntax colors appear as you type, upfront, or pure monochrome."
          visible={match("syntax highlighting", "typed", "full", "mono", "input")}
        >
          <SegmentedButtons<HighlightMode>
            value={prefs.highlightMode}
            onChange={(highlightMode) => updatePrefs({ highlightMode })}
            options={[
              { id: "typed", label: "typed" },
              { id: "full", label: "full" },
              { id: "mono", label: "mono" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<AlignLeft size={13} />}
          title="comments in generated code"
          description="Include realistic inline comments when synthesizing procedural snippets."
          visible={match("comments", "generated", "input")}
        >
          <ToggleButtons
            value={prefs.includeComments}
            onChange={(includeComments) => updatePrefs({ includeComments })}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="type annotations"
          description="Include structs, interfaces, records, and parameter types where supported."
          visible={match("type annotations", "types", "input")}
        >
          <ToggleButtons
            value={prefs.includeTypes}
            onChange={(includeTypes) => updatePrefs({ includeTypes })}
          />
        </SettingRow>

        <SettingRow
          icon={<Hash size={13} />}
          title="symbol density boost"
          description="Favor operators, brackets, ternaries, and bitwise syntax for harder drills."
          visible={match("symbol density", "symbols", "operators", "input")}
        >
          <ToggleButtons
            value={prefs.symbolBoost}
            onChange={(symbolBoost) => updatePrefs({ symbolBoost })}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 3. SOUND */}
      <AccordionGroup
        id="sound"
        label="sound"
        open={Boolean(q) || openGroups.sound}
        onToggle={() => toggleGroup("sound")}
      >
        <SettingRow
          icon={<Volume2 size={13} />}
          title="sound volume"
          description="Change the volume of the real recorded mechanical switch and synth sound effects."
          visible={
            (prefs.soundPack !== "off" || prefs.soundOnError !== "off" || prefs.playTimeWarning > 0) &&
            match("sound volume", "volume", "sound")
          }
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-8">
              {prefs.soundVolume.toFixed(1)}
            </span>
            <CustomSlider
              min={0.1}
              max={1}
              step={0.1}
              value={prefs.soundVolume}
              ariaLabel="Sound volume"
              onChange={(soundVolume) => updatePrefs({ soundVolume })}
              className="flex-1"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Volume2 size={13} />}
          title="play sound on click"
          description="Plays a real recorded mechanical switch or synth sound when you press a key. Hover any option and press keys on your keyboard to test it live."
          stack
          visible={match("play sound on click", "click", "sound", "mechanical", "typewriter", "cherry", "osu", "razer", "trust", "wholetone", "fist")}
        >
          <SegmentedButtons<SoundPack>
            value={prefs.soundPack}
            onChange={(soundPack) => {
              updatePrefs({ soundPack });
              previewKeySound(soundPack, prefs.soundVolume);
            }}
            onHoverChange={setHoveredClickSound}
            columns={4}
            options={SOUND_PACKS}
          />
        </SettingRow>

        <SettingRow
          icon={<VolumeX size={13} />}
          title="play sound on error"
          description="Plays a short audio cue alongside your click sound when you press an incorrect key. Hover any option and press keys to test."
          visible={match("play sound on error", "damage", "beep", "triangle", "square", "missed punch", "sound")}
        >
          <SegmentedButtons<SoundOnErrorMode>
            value={prefs.soundOnError}
            onChange={(soundOnError) => {
              updatePrefs({ soundOnError });
              if (soundOnError !== "off") {
                playKeySound(prefs.soundPack, "err", prefs.soundVolume, soundOnError);
              }
            }}
            onHoverChange={setHoveredErrorSound}
            options={[
              { id: "off", label: "off" },
              { id: "damage", label: "damage" },
              { id: "beep", label: "beep" },
              { id: "triangle", label: "triangle" },
              { id: "square", label: "square" },
              { id: "missed_punch", label: "missed punch" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Volume2 size={13} />}
          title="play time warning"
          description="Plays a subtle countdown tick during the final seconds of timed tests."
          visible={match("play time warning", "countdown", "timer", "warning", "sound")}
        >
          <SegmentedButtons<TimeWarningSeconds>
            value={prefs.playTimeWarning}
            onChange={(playTimeWarning) => {
              updatePrefs({ playTimeWarning });
              if (playTimeWarning > 0) {
                playTimeWarningTick(prefs.soundVolume, false);
              }
            }}
            options={[
              { id: 0, label: "off" },
              { id: 1, label: "1s" },
              { id: 3, label: "3s" },
              { id: 5, label: "5s" },
              { id: 10, label: "10s" },
            ]}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 4. CARET */}
      <AccordionGroup
        id="caret"
        label="caret"
        open={Boolean(q) || openGroups.caret}
        onToggle={() => toggleGroup("caret")}
      >
        <SettingRow
          icon={<MousePointer2 size={13} />}
          title="smooth caret"
          description="The caret will glide smoothly between characters and lines."
          visible={prefs.caretStyle !== "off" && match("smooth caret", "slow", "medium", "fast", "caret")}
        >
          <SegmentedButtons<SmoothCaretSpeed>
            value={prefs.smoothCaretSpeed}
            onChange={(smoothCaretSpeed) =>
              updatePrefs({ smoothCaretSpeed, smoothCaret: smoothCaretSpeed !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "slow", label: "slow" },
              { id: "medium", label: "medium" },
              { id: "fast", label: "fast" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="caret style"
          description="Change the style of the caret during the test."
          stack
          visible={match("caret style", "line", "block", "outline", "underline", "caret")}
        >
          <SegmentedButtons<CaretStyle>
            value={prefs.caretStyle}
            onChange={(caretStyle) => updatePrefs({ caretStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "line", label: "default" },
              { id: "block", label: "block" },
              { id: "outline", label: "outline" },
              { id: "underline", label: "underline" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="pace caret"
          description='Displays a second ghost caret moving at a constant speed. "pb" uses your personal best for the current language.'
          visible={match("pace caret", "ghost", "pb", "custom", "caret")}
        >
          <div className="flex flex-col gap-2">
            {prefs.paceCaret === "custom" && (
              <CustomNumberInput
                value={prefs.paceCaretWpm}
                min={20}
                max={220}
                step={5}
                suffix="wpm"
                ariaLabel="Pace caret speed"
                onChange={(paceCaretWpm) => updatePrefs({ paceCaretWpm })}
              />
            )}
            <SegmentedButtons<"off" | "pb" | "custom">
              value={prefs.paceCaret}
              onChange={(paceCaret) => updatePrefs({ paceCaret })}
              options={[
                { id: "off", label: "off" },
                { id: "pb", label: "pb" },
                { id: "custom", label: "custom" },
              ]}
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<RotateCcw size={13} />}
          title="repeated pace"
          description="When repeating a snippet, automatically spawn a ghost pace caret at your previous run speed if pace caret is off."
          visible={match("repeated pace", "ghost", "repeat", "caret")}
        >
          <ToggleButtons
            value={prefs.repeatedPace}
            onChange={(repeatedPace) => updatePrefs({ repeatedPace })}
          />
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="pace caret style"
          description="Change the shape of the ghost pace caret during the test."
          stack
          visible={prefs.paceCaret !== "off" && match("pace caret style", "caret")}
        >
          <SegmentedButtons<CaretStyle>
            value={prefs.paceCaretStyle}
            onChange={(paceCaretStyle) => updatePrefs({ paceCaretStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "line", label: "default" },
              { id: "block", label: "block" },
              { id: "outline", label: "outline" },
              { id: "underline", label: "underline" },
            ]}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 5. APPEARANCE */}
      <AccordionGroup
        id="appearance"
        label="appearance"
        open={Boolean(q) || openGroups.appearance}
        onToggle={() => toggleGroup("appearance")}
      >
        <SettingRow
          icon={<AlignLeft size={13} />}
          title="smooth line scroll"
          description="When enabled, lines will scroll smoothly upward as you progress."
          visible={match("smooth line scroll", "scroll", "appearance")}
        >
          <ToggleButtons
            value={prefs.smoothLineScroll}
            onChange={(smoothLineScroll) => updatePrefs({ smoothLineScroll })}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="live progress style"
          description="Change the style of the timer/line counter during a test."
          stack
          visible={match("live progress style", "timer", "bar", "mini", "appearance")}
        >
          <SegmentedButtons<LiveProgressStyle>
            value={prefs.liveProgressStyle}
            onChange={(liveProgressStyle) => updatePrefs({ liveProgressStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "bar", label: "bar" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="live speed style"
          description="Change the style of the live WPM displayed during the test."
          visible={match("live speed style", "wpm", "appearance")}
        >
          <SegmentedButtons<LiveMetricStyle>
            value={prefs.liveSpeedStyle}
            onChange={(liveSpeedStyle) =>
              updatePrefs({ liveSpeedStyle, showLiveWpm: liveSpeedStyle !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="live accuracy style"
          description="Change the style of the live accuracy displayed during the test."
          visible={match("live accuracy style", "acc", "appearance")}
        >
          <SegmentedButtons<LiveMetricStyle>
            value={prefs.liveAccStyle}
            onChange={(liveAccStyle) =>
              updatePrefs({ liveAccStyle, showLiveAcc: liveAccStyle !== "off" })
            }
            options={[
              { id: "off", label: "off" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="live burst speed"
          description="Show your rolling 2.5 second burst typing speed next to live metrics during a test."
          visible={match("live burst speed", "burst", "speed", "wpm", "appearance")}
        >
          <SegmentedButtons<LiveMetricStyle>
            value={prefs.liveBurstStyle}
            onChange={(liveBurstStyle) => updatePrefs({ liveBurstStyle })}
            options={[
              { id: "off", label: "off" },
              { id: "text", label: "text" },
              { id: "mini", label: "mini" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="keymap mode"
          description="Displays your layout while taking a test. React flashes what you pressed, live highlights keys while held, and next shows what to press next."
          visible={match("keymap mode", "keyboard", "layout", "next", "react", "live", "static", "appearance")}
        >
          <SegmentedButtons<KeymapMode>
            value={prefs.keymapMode}
            onChange={(keymapMode) => updatePrefs({ keymapMode })}
            options={[
              { id: "off", label: "off" },
              { id: "static", label: "static" },
              { id: "react", label: "react" },
              { id: "live", label: "live" },
              { id: "next", label: "next" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="keymap style"
          description="Choose staggered, uniform matrix, or split ergonomic row alignment."
          visible={prefs.keymapMode !== "off" && match("keymap style", "staggered", "matrix", "split", "keyboard", "appearance")}
        >
          <SegmentedButtons<KeymapStyle>
            value={prefs.keymapStyle}
            onChange={(keymapStyle) => updatePrefs({ keymapStyle })}
            options={[
              { id: "staggered", label: "staggered" },
              { id: "matrix", label: "matrix" },
              { id: "split", label: "split" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="keymap legend style"
          description="Choose lowercase, uppercase, blank keycaps, or dynamic legends that follow Shift."
          visible={prefs.keymapMode !== "off" && match("keymap legend style", "lowercase", "uppercase", "blank", "dynamic", "keyboard", "appearance")}
        >
          <SegmentedButtons<KeymapLegendStyle>
            value={prefs.keymapLegendStyle}
            onChange={(keymapLegendStyle) => updatePrefs({ keymapLegendStyle })}
            options={[
              { id: "lowercase", label: "lowercase" },
              { id: "uppercase", label: "uppercase" },
              { id: "blank", label: "blank" },
              { id: "dynamic", label: "dynamic" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="keymap keys"
          description="Choose a minimal alpha layout, include the number row, or show full modifier keys."
          visible={prefs.keymapMode !== "off" && match("keymap keys", "minimal", "numrow", "full", "keyboard", "appearance")}
        >
          <SegmentedButtons<KeymapKeys>
            value={prefs.keymapKeys}
            onChange={(keymapKeys) => updatePrefs({ keymapKeys })}
            options={[
              { id: "minimal", label: "minimal" },
              { id: "minimal_numrow", label: "minimal numrow" },
              { id: "full", label: "full" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="keymap size"
          description="Change the scale of the keymap."
          visible={prefs.keymapMode !== "off" && match("keymap size", "scale", "small", "big", "keyboard", "appearance")}
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-8">
              {(prefs.keymapSize ?? 1).toFixed(1)}
            </span>
            <CustomSlider
              min={0.5}
              max={1.5}
              step={0.1}
              value={prefs.keymapSize ?? 1}
              ariaLabel="Keymap size"
              onChange={(keymapSize) => updatePrefs({ keymapSize })}
              className="flex-1"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="live progress color"
          description="Change the color of the timer, progress bar, live speed, and accuracy text."
          visible={
            (prefs.liveProgressStyle !== "off" ||
              prefs.liveSpeedStyle !== "off" ||
              prefs.liveAccStyle !== "off" ||
              prefs.liveBurstStyle !== "off") &&
            match("live progress color", "color", "appearance")
          }
        >
          <SegmentedButtons<LiveProgressColor>
            value={prefs.liveProgressColor}
            onChange={(liveProgressColor) => updatePrefs({ liveProgressColor })}
            options={[
              { id: "black", label: "black" },
              { id: "sub", label: "sub" },
              { id: "text", label: "text" },
              { id: "main", label: "main" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="live progress opacity"
          description="Change the opacity of the live timer, speed, and accuracy text."
          visible={
            (prefs.liveProgressStyle !== "off" ||
              prefs.liveSpeedStyle !== "off" ||
              prefs.liveAccStyle !== "off" ||
              prefs.liveBurstStyle !== "off") &&
            match("live progress opacity", "opacity", "appearance")
          }
        >
          <SegmentedButtons<0.25 | 0.5 | 0.75 | 1>
            value={prefs.liveProgressOpacity}
            onChange={(liveProgressOpacity) => updatePrefs({ liveProgressOpacity })}
            options={[
              { id: 0.25, label: "0.25" },
              { id: 0.5, label: "0.5" },
              { id: 0.75, label: "0.75" },
              { id: 1, label: "1" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="font size"
          description={`Adjust the code canvas font size (${prefs.fontSize}px).`}
          visible={match("font size", "text", "appearance")}
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-10">
              {prefs.fontSize}px
            </span>
            <CustomSlider
              min={16}
              max={38}
              step={1}
              value={prefs.fontSize}
              ariaLabel="Font size"
              onChange={(fontSize) => updatePrefs({ fontSize })}
              className="flex-1"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<FastForward size={13} />}
          title="tape mode"
          description="Scroll code horizontally on a single line centered on the caret, just like Monkeytype tape mode."
          visible={match("tape mode", "scroll", "single line", "letter", "word", "appearance")}
        >
          <SegmentedButtons<TapeMode>
            value={prefs.tapeMode}
            onChange={(tapeMode) => updatePrefs({ tapeMode })}
            options={[
              { id: "off", label: "off" },
              { id: "letter", label: "letter" },
              { id: "word", label: "word" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<SlidersHorizontal size={13} />}
          title="tape margin"
          description={`Horizontal anchor position (${prefs.tapeMargin ?? 50}%) for tape mode scrolling.`}
          visible={prefs.tapeMode !== "off" && match("tape margin", "tape", "margin", "appearance")}
        >
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--sub)] tabular-nums w-10">
              {prefs.tapeMargin ?? 50}%
            </span>
            <CustomSlider
              min={15}
              max={85}
              step={5}
              value={prefs.tapeMargin ?? 50}
              ariaLabel="Tape margin"
              onChange={(tapeMargin) => updatePrefs({ tapeMargin })}
              className="flex-1"
            />
          </div>
        </SettingRow>

        <SettingRow
          icon={<Hash size={13} />}
          title="line numbers"
          description="Show muted line numbers along the left gutter of the code canvas."
          visible={match("line numbers", "gutter", "appearance")}
        >
          <ToggleButtons
            value={prefs.lineNumbers}
            onChange={(lineNumbers) => updatePrefs({ lineNumbers })}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="whitespace indicators"
          description="Render subtle dots for spaces and newline glyphs."
          visible={match("whitespace", "dots", "appearance")}
        >
          <ToggleButtons
            value={prefs.showWhitespaces}
            onChange={(showWhitespaces) => updatePrefs({ showWhitespaces })}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="high contrast"
          description="Brightens untyped code against the background for easier reading on any theme."
          visible={match("high contrast", "readability", "bright", "untyped", "appearance")}
        >
          <ToggleButtons
            value={prefs.highContrast}
            onChange={(highContrast) => updatePrefs({ highContrast })}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="flip test colors"
          description="By default typed text is brighter than untyped text. Enable to flip the contrast."
          visible={match("flip test colors", "contrast", "appearance")}
        >
          <ToggleButtons
            value={prefs.flipTestColors}
            onChange={(flipTestColors) => updatePrefs({ flipTestColors })}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="font weight"
          description="Adjust typing and interface font thickness so characters read clearly without looking thin."
          visible={match("font weight", "weight", "bold", "thin", "appearance")}
        >
          <SegmentedButtons<FontWeightSetting>
            value={prefs.fontWeight ?? 500}
            onChange={(fontWeight) => updatePrefs({ fontWeight })}
            options={[
              { id: 400, label: "regular 400" },
              { id: 500, label: "medium 500" },
              { id: 600, label: "semibold 600" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Type size={13} />}
          title="font family"
          description="Switch from over 40 coding typefaces or import your own local font file or stylesheet URL."
          stack
          visible={match("font family", "font", "jetbrains", "fira", "ibm", "roboto", "source", "inconsolata", "space", "ubuntu", "custom font", "appearance")}
        >
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `all (${CODE_FONTS.length})` },
                    { id: "monospace", label: "monospace" },
                    { id: "ligatures", label: "ligatures" },
                    { id: "sans", label: "sans" },
                    { id: "slab", label: "slab" },
                    { id: "retro", label: "retro" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFontCategory(cat.id)}
                    className={`${
                      fontCategory === cat.id ? "tc-mt-btn-active" : "tc-mt-btn"
                    } text-[0.72rem] py-1 px-2.5`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              {prefs.fontFamily === "custom" && (
                <span className="text-[0.72rem] text-[var(--main)]">
                  active custom: {prefs.customFont?.name || localFontName || "custom font"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {(prefs.fontFamily === "custom" || Boolean(localFontName) || prefs.customFont?.source !== "none") && (
                <button
                  type="button"
                  onClick={() => updatePrefs({ fontFamily: "custom" })}
                  className={`${
                    prefs.fontFamily === "custom" ? "tc-mt-btn-active" : "tc-mt-btn"
                  } flex flex-col items-start justify-center gap-0.5 py-2.5 px-3.5 text-left`}
                  style={{ fontFamily: getCustomFontCssStack(prefs.customFont) }}
                >
                  <span className="text-[0.82rem] leading-tight truncate w-full">
                    {prefs.customFont?.name || localFontName || "Custom Font"}
                  </span>
                  <span className="text-[0.68rem] opacity-65 leading-tight">
                    const fn = () =&gt; 0 != 1
                  </span>
                </button>
              )}
              {CODE_FONTS.filter((f) => fontCategory === "all" || f.category === fontCategory).map((font) => {
                const active = prefs.fontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => updatePrefs({ fontFamily: font.id as FontFamilyId })}
                    className={`${
                      active ? "tc-mt-btn-active" : "tc-mt-btn"
                    } flex flex-col items-start justify-center gap-0.5 py-2.5 px-3.5 text-left`}
                    style={{ fontFamily: font.cssStack }}
                  >
                    <span className="text-[0.82rem] leading-tight truncate w-full">{font.label}</span>
                    <span className="text-[0.68rem] opacity-65 leading-tight">
                      const fn = () =&gt; 0 != 1
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom font import card */}
            <div className="rounded-xl bg-[var(--bg-alt)] p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[var(--text)]">
                  <Upload size={13} strokeWidth={1.85} className="text-[var(--main)]" />
                  <span>import custom font</span>
                </div>
                {(localFontName || prefs.customFont?.source !== "none") && (
                  <button
                    type="button"
                    onClick={handleClearCustomFont}
                    className="text-[0.72rem] text-[var(--error)] hover:underline cursor-pointer"
                  >
                    clear custom font
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
                <label className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-3 cursor-pointer shrink-0">
                  <Upload size={13} strokeWidth={1.85} />
                  <span>{localFontName ? `uploaded: ${localFontName}` : "upload font file"}</span>
                  <input
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
                    onChange={handleUploadCustomFontFile}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={customFontNameDraft}
                  onChange={(e) => setCustomFontNameDraft(e.target.value)}
                  placeholder="font family name (e.g. Cascadia Code)"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
                <input
                  type="url"
                  value={customFontUrlDraft}
                  onChange={(e) => setCustomFontUrlDraft(e.target.value)}
                  placeholder="https://fonts.googleapis.com/... (optional)"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomFont}
                  className="tc-mt-btn bg-[var(--bg)] text-xs py-2 px-3.5 shrink-0"
                >
                  apply
                </button>
              </div>
              <p className="text-[0.72rem] text-[var(--sub)]">
                Local font files (.ttf, .otf, .woff, .woff2) stay in your browser local storage and are never uploaded.
              </p>
              {customFontStatus && (
                <span className="text-xs text-[var(--main)]">{customFontStatus}</span>
              )}
            </div>
          </div>
        </SettingRow>

        <SettingRow
          icon={<ImageIcon size={13} />}
          title="custom background"
          description="Set an image url or local image to use as a custom background image. Local image always takes priority over the image url and stays in your browser local storage without uploading."
          visible={match("custom background", "background", "wallpaper", "image", "cover", "contain", "max", "appearance")}
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <label className="tc-mt-btn flex-1 text-xs py-2 cursor-pointer">
                <ImageIcon size={13} strokeWidth={1.85} />
                <span>{hasLocalBg ? "change local image" : "use local image"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLocalBackground}
                  className="hidden"
                />
              </label>
              {hasLocalBg && (
                <button
                  type="button"
                  onClick={() => {
                    clearLocalBackgroundImage();
                    setHasLocalBg(false);
                    setBgStatus("Cleared local background image.");
                    window.setTimeout(() => setBgStatus(null), 2000);
                  }}
                  className="tc-mt-btn text-xs py-2 px-3 text-[var(--error)]"
                  title="Remove local image"
                >
                  clear
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-[0.7rem] text-[var(--sub)]">
              <div className="h-px flex-1 bg-[var(--sub-alt)]" />
              <span>or</span>
              <div className="h-px flex-1 bg-[var(--sub-alt)]" />
            </div>

            <input
              type="url"
              value={bgUrlDraft}
              onChange={(e) => handleSaveBgUrl(e.target.value)}
              placeholder="image url"
              className="tc-input text-xs py-2"
            />

            <SegmentedButtons<CustomBackgroundFit>
              value={prefs.customBackground?.fit || "cover"}
              onChange={(fit) =>
                updatePrefs({
                  customBackground: { ...prefs.customBackground, fit },
                })
              }
              options={[
                { id: "cover", label: "cover" },
                { id: "contain", label: "contain" },
                { id: "max", label: "max" },
              ]}
            />

            {(hasLocalBg || Boolean(prefs.customBackground?.url)) && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[0.7rem] text-[var(--sub)]">
                    <span>opacity</span>
                    <span className="tabular-nums">
                      {Math.round((prefs.customBackground?.opacity ?? 0.25) * 100)}%
                    </span>
                  </div>
                  <CustomSlider
                    min={0.05}
                    max={0.85}
                    step={0.05}
                    value={prefs.customBackground?.opacity ?? 0.25}
                    ariaLabel="Background opacity"
                    onChange={(opacity) =>
                      updatePrefs({
                        customBackground: { ...prefs.customBackground, opacity },
                      })
                    }
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[0.7rem] text-[var(--sub)]">
                    <span>blur</span>
                    <span className="tabular-nums">{prefs.customBackground?.blur ?? 0}px</span>
                  </div>
                  <CustomSlider
                    min={0}
                    max={12}
                    step={1}
                    value={prefs.customBackground?.blur ?? 0}
                    ariaLabel="Background blur"
                    onChange={(blur) =>
                      updatePrefs({
                        customBackground: { ...prefs.customBackground, blur },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {bgStatus && <span className="text-xs text-[var(--main)]">{bgStatus}</span>}
          </div>
        </SettingRow>

        <SettingRow
          icon={<Code2 size={13} />}
          title="code ligatures"
          description="Enable programming ligatures (=>, !=, ===) for fonts that support them such as JetBrains Mono or Fira Code."
          visible={match("ligatures", "arrows", "font", "appearance")}
        >
          <ToggleButtons
            value={prefs.codeLigatures}
            onChange={(codeLigatures) => updatePrefs({ codeLigatures })}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="typed effect"
          description="Customize how already-typed correct characters appear during a test."
          visible={match("typed effect", "fade", "hide", "dots", "keep", "appearance")}
        >
          <SegmentedButtons<TypedEffectMode>
            value={prefs.typedEffect}
            onChange={(typedEffect) => updatePrefs({ typedEffect })}
            options={[
              { id: "keep", label: "keep" },
              { id: "fade", label: "fade" },
              { id: "hide", label: "hide" },
              { id: "dots", label: "dots" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<AlignLeft size={13} />}
          title="show all lines"
          description="Show the entire snippet at once instead of scrolling inside a fixed-height viewport."
          visible={match("show all lines", "lines", "scroll", "appearance")}
        >
          <ToggleButtons
            value={prefs.showAllLines}
            onChange={(showAllLines) => updatePrefs({ showAllLines })}
          />
        </SettingRow>

        <SettingRow
          icon={<AlignLeft size={13} />}
          title="canvas width"
          description="Control the maximum width of the typing canvas on larger screens."
          visible={match("canvas width", "max line width", "wide", "compact", "full", "appearance")}
        >
          <SegmentedButtons<CanvasWidthMode>
            value={prefs.maxLineWidth}
            onChange={(maxLineWidth) => updatePrefs({ maxLineWidth })}
            options={[
              { id: "compact", label: "compact" },
              { id: "default", label: "default" },
              { id: "wide", label: "wide" },
              { id: "full", label: "full" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="typing speed unit"
          description="Display live and result typing speed in WPM, CPM, WPS, or CPS."
          visible={match("typing speed unit", "unit", "wpm", "cpm", "wps", "cps", "appearance")}
        >
          <SegmentedButtons<TypingSpeedUnit>
            value={prefs.typingSpeedUnit}
            onChange={(typingSpeedUnit) => updatePrefs({ typingSpeedUnit })}
            options={[
              { id: "wpm", label: "wpm" },
              { id: "cpm", label: "cpm" },
              { id: "wps", label: "wps" },
              { id: "cps", label: "cps" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Hash size={13} />}
          title="always show decimal places"
          description="Always display one decimal place on speed, accuracy, and consistency readouts."
          visible={match("decimal", "precision", "always show decimal", "appearance")}
        >
          <ToggleButtons
            value={prefs.alwaysShowDecimal}
            onChange={(alwaysShowDecimal) => updatePrefs({ alwaysShowDecimal })}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="start graphs at zero"
          description="Start the results speed chart Y-axis at 0. Turn off to zoom into speed variations."
          visible={match("start graphs at zero", "graph", "chart", "zero", "appearance")}
        >
          <ToggleButtons
            value={prefs.startGraphsAtZero}
            onChange={(startGraphsAtZero) => updatePrefs({ startGraphsAtZero })}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="colorful mode"
          description="Boost vivid syntax coloring across the entire typing canvas."
          visible={match("colorful mode", "syntax", "appearance")}
        >
          <ToggleButtons
            value={prefs.colorfulMode}
            onChange={(colorfulMode) => updatePrefs({ colorfulMode })}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 6. THEME */}
      <AccordionGroup
        id="theme"
        label="theme"
        open={Boolean(q) || openGroups.theme}
        onToggle={() => toggleGroup("theme")}
      >
        <SettingRow
          icon={<Palette size={13} />}
          title="random theme"
          description="After completing or restarting a test, a random theme is applied temporarily without overwriting your saved default. Choose off, any preset, favorites, light, dark, saved custom themes, or auto system match."
          stack
          visible={match("random theme", "shuffle", "favorite", "dark", "light", "custom", "auto", "theme")}
        >
          <SegmentedButtons<RandomThemeMode>
            value={prefs.randomTheme}
            onChange={(randomTheme) => updatePrefs({ randomTheme })}
            options={[
              { id: "off", label: "off" },
              { id: "on", label: "on" },
              { id: "favorite", label: "favorite" },
              { id: "light", label: "light" },
              { id: "dark", label: "dark" },
              { id: "custom", label: "custom" },
              { id: "auto", label: "auto" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Palette size={13} />}
          title="auto switch theme"
          description="Automatically switch between your chosen dark and light themes based on your system color scheme."
          stack={prefs.autoSwitchTheme}
          visible={match("auto switch theme", "system", "dark", "light", "theme")}
        >
          <div className="flex flex-col gap-3">
            <ToggleButtons
              value={prefs.autoSwitchTheme}
              onChange={(autoSwitchTheme) => updatePrefs({ autoSwitchTheme })}
            />
            {prefs.autoSwitchTheme && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                <div className="flex flex-col gap-1">
                  <span className="text-[0.7rem] text-[var(--sub)]">dark theme</span>
                  <CustomSelect
                    ariaLabel="Auto switch dark theme"
                    value={prefs.autoSwitchDarkTheme}
                    onChange={(autoSwitchDarkTheme) => updatePrefs({ autoSwitchDarkTheme })}
                    options={coreThemes
                      .filter((t) => !t.isLight)
                      .map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[0.7rem] text-[var(--sub)]">light theme</span>
                  <CustomSelect
                    ariaLabel="Auto switch light theme"
                    value={prefs.autoSwitchLightTheme}
                    onChange={(autoSwitchLightTheme) => updatePrefs({ autoSwitchLightTheme })}
                    options={coreThemes
                      .filter((t) => Boolean(t.isLight))
                      .map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
              </div>
            )}
          </div>
        </SettingRow>

        <SettingRow
          icon={<Paintbrush size={13} />}
          title="theme"
          description="Completely change the look and feel of the website by picking one of the presets, or by creating your own custom color palette."
          visible={match("theme mode", "preset", "custom", "theme")}
        >
          <SegmentedButtons<"preset" | "custom">
            value={prefs.themeMode}
            onChange={(themeMode) => updatePrefs({ themeMode })}
            options={[
              { id: "preset", label: "preset" },
              { id: "custom", label: "custom" },
            ]}
          />
        </SettingRow>

        {prefs.themeMode === "custom" ? (
          <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-5 tc-tab-panel">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {CUSTOM_THEME_PRIMARY_FIELDS.map((field) => {
                const fallbackHex = DEFAULT_CUSTOM_THEME[field.key] ?? DEFAULT_CUSTOM_THEME.error;
                const hexVal = sanitizeHexColor(prefs.customTheme?.[field.key], fallbackHex);
                return (
                  <CustomColorPicker
                    key={field.key}
                    label={field.label}
                    value={hexVal}
                    draftValue={customHexDraft[field.key] ?? hexVal}
                    onChange={(hex) => updateCustomThemeColor(field.key, hex)}
                  />
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5 pt-2 border-t border-[var(--bg)]">
              <span className="text-xs text-[var(--sub)]">when colorful mode is enabled:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {CUSTOM_THEME_COLORFUL_FIELDS.map((field) => {
                  const fallbackHex =
                    DEFAULT_CUSTOM_THEME[field.key] ?? DEFAULT_CUSTOM_THEME.error;
                  const hexVal = sanitizeHexColor(prefs.customTheme?.[field.key], fallbackHex);
                  return (
                    <CustomColorPicker
                      key={field.key}
                      label={field.label}
                      value={hexVal}
                      draftValue={customHexDraft[field.key] ?? hexVal}
                      onChange={(hex) => updateCustomThemeColor(field.key, hex)}
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <button
                type="button"
                onClick={loadPresetIntoCustom}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2"
              >
                load from preset
              </button>
              <button
                type="button"
                onClick={handleShareCustomTheme}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2"
              >
                <Share2 size={13} strokeWidth={1.85} />
                <span>share</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportThemeOpen((v) => !v);
                  setSaveThemeOpen(false);
                }}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2"
              >
                <Link2 size={13} strokeWidth={1.85} />
                <span>import code</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaveThemeOpen((v) => !v);
                  setImportThemeOpen(false);
                }}
                className="tc-mt-btn bg-[var(--bg)] text-xs py-2"
              >
                <Plus size={13} strokeWidth={1.85} />
                <span>save as new</span>
              </button>
            </div>

            {saveThemeOpen && (
              <form onSubmit={handleSaveCustomTheme} className="flex flex-wrap gap-2 items-center tc-tab-panel">
                <input
                  type="text"
                  value={saveThemeName}
                  onChange={(e) => setSaveThemeName(e.target.value)}
                  placeholder="name your custom theme..."
                  maxLength={40}
                  autoFocus
                  className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[180px]"
                />
                <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                  save theme
                </button>
              </form>
            )}

            {importThemeOpen && (
              <form onSubmit={handleImportCustomTheme} className="flex flex-wrap gap-2 items-center tc-tab-panel">
                <input
                  type="text"
                  value={importThemeDraft}
                  onChange={(e) => setImportThemeDraft(e.target.value)}
                  placeholder="paste tc-theme:... preset code or JSON..."
                  autoFocus
                  className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[200px] font-mono-code"
                />
                <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                  apply code
                </button>
              </form>
            )}

            {customThemeStatus && (
              <span className="text-xs text-[var(--main)]">{customThemeStatus}</span>
            )}

            {(prefs.savedCustomThemes?.length ?? 0) > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-[var(--bg)]">
                <div className="text-xs text-[var(--sub)]">
                  saved custom themes ({prefs.savedCustomThemes.length})
                </div>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
                  onMouseLeave={() =>
                    applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                  }
                >
                  {prefs.savedCustomThemes.map((saved) => (
                    <div
                      key={saved.id}
                      onMouseEnter={() => applyCustomThemeToDom(saved.colors)}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs hover:ring-1 hover:ring-[var(--sub)] transition-colors duration-125"
                      style={{ backgroundColor: saved.colors.bgAlt || saved.colors.bg, color: saved.colors.text }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCustomHexDraft(saved.colors);
                          updatePrefs({ themeMode: "custom", customTheme: saved.colors });
                          setCustomThemeStatus(`Applied "${saved.name}".`);
                          window.setTimeout(() => setCustomThemeStatus(null), 2000);
                        }}
                        className="flex-1 flex items-center justify-between gap-2 min-w-0 cursor-pointer text-left"
                      >
                        <span className="truncate">{saved.name}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span style={{ backgroundColor: saved.colors.main }} className="w-2.5 h-2.5 rounded-full" />
                          <span style={{ backgroundColor: saved.colors.sub }} className="w-2.5 h-2.5 rounded-full" />
                          <span style={{ backgroundColor: saved.colors.text }} className="w-2.5 h-2.5 rounded-full" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updatePrefs({
                            savedCustomThemes: prefs.savedCustomThemes.filter((x) => x.id !== saved.id),
                          });
                        }}
                        aria-label={`Delete ${saved.name}`}
                        className="shrink-0 opacity-65 hover:opacity-100 cursor-pointer"
                        style={{ color: saved.colors.error }}
                      >
                        <Trash2 size={12} strokeWidth={1.85} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <p className="text-[0.8rem] text-[var(--sub)]">
              Hover any theme to preview it live. Click to save, or star your favorites.
            </p>

            {prefs.favoriteThemes.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-xs text-[var(--sub)]">
                  favorites
                </div>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
                  onMouseLeave={() =>
                    applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                  }
                >
                  {favoriteThemeList.map((theme) => {
                    const active = prefs.theme === theme.id;
                    return (
                      <div
                        key={`fav-${theme.id}`}
                        onMouseEnter={() => applyThemeToDom(theme.id, partnerThemeDefs)}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs transition-colors duration-125 ${
                          active ? "ring-2 ring-[var(--main)]" : "hover:ring-1 hover:ring-[var(--sub)]"
                        }`}
                        style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                      >
                        <button
                          type="button"
                          onClick={() => updatePrefs({ theme: theme.id, themeMode: "preset" })}
                          className="flex-1 flex items-center justify-between gap-2 min-w-0 cursor-pointer text-left"
                        >
                          <span className="truncate">{theme.name}</span>
                          <span className="flex items-center gap-1 shrink-0">
                            <span style={{ backgroundColor: theme.main }} className="w-2.5 h-2.5 rounded-full" />
                            <span style={{ backgroundColor: theme.sub }} className="w-2.5 h-2.5 rounded-full" />
                            <span style={{ backgroundColor: theme.text }} className="w-2.5 h-2.5 rounded-full" />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteTheme(theme.id)}
                          aria-label={`Unfavorite ${theme.name}`}
                          className="shrink-0 cursor-pointer opacity-90 hover:opacity-100"
                          style={{ color: theme.main }}
                        >
                          <Star size={13} className="fill-current" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {seasonalThemes.length > 0 && (() => {
              const activeSeason = resolveEffectiveSeason(siteSettings.seasonal);
              if (activeSeason === "none") return null;
              return (
              <div className="flex flex-col gap-2">
                <div className="text-xs text-[var(--main)]">
                  {SEASON_MAP[activeSeason].name} (limited)
                </div>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
                  onMouseLeave={() =>
                    applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                  }
                >
                  {seasonalThemes
                    .filter(
                      (t) =>
                        !q ||
                        t.name.toLowerCase().includes(q) ||
                        "theme".includes(q) ||
                        "seasonal".includes(q) ||
                        "limited".includes(q)
                    )
                    .map((theme) => {
                      const active = prefs.theme === theme.id;
                      const isFav = prefs.favoriteThemes.includes(theme.id);
                      return (
                        <div
                          key={theme.id}
                          onMouseEnter={() => applyThemeToDom(theme.id, partnerThemeDefs)}
                          className={`flex items-center justify-between gap-2 px-3 py-3 rounded-lg text-xs transition-colors duration-125 ${
                            active
                              ? "ring-2 ring-[var(--main)]"
                              : "hover:ring-1 hover:ring-[var(--sub)]"
                          }`}
                          style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                        >
                          <button
                            type="button"
                            onClick={() => updatePrefs({ theme: theme.id, themeMode: "preset" })}
                            className="flex-1 flex items-center justify-between gap-2 min-w-0 cursor-pointer text-left"
                          >
                            <span className="truncate">{theme.name}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                style={{ backgroundColor: theme.main }}
                                className="w-2.5 h-2.5 rounded-full"
                              />
                              <span
                                style={{ backgroundColor: theme.sub }}
                                className="w-2.5 h-2.5 rounded-full"
                              />
                              <span
                                style={{ backgroundColor: theme.text }}
                                className="w-2.5 h-2.5 rounded-full"
                              />
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteTheme(theme.id)}
                            aria-label={isFav ? `Unfavorite ${theme.name}` : `Favorite ${theme.name}`}
                            className="shrink-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                            style={{ color: isFav ? theme.main : theme.sub }}
                          >
                            <Star size={13} className={isFav ? "fill-current" : ""} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
              );
            })()}

            {partnerThemeList.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--sub)]">
                  <span>partner themes</span>
                  {(user?.isPartner || user?.role === "admin") && (
                    <Link
                      href="/theme-studio"
                      className="text-[var(--main)] hover:underline underline-offset-4"
                    >
                      open theme studio
                    </Link>
                  )}
                </div>
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5"
                  onMouseLeave={() =>
                    applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                  }
                >
                  {partnerThemeList
                    .filter(
                      (t) =>
                        !q ||
                        t.name.toLowerCase().includes(q) ||
                        (t.partner?.creatorLabel || "").toLowerCase().includes(q) ||
                        "theme".includes(q) ||
                        "partner".includes(q)
                    )
                    .map((theme) => {
                      const active = prefs.theme === theme.id;
                      const isFav = prefs.favoriteThemes.includes(theme.id);
                      return (
                        <div
                          key={theme.id}
                          onMouseEnter={() => applyThemeToDom(theme.id, partnerThemeDefs)}
                          className={`flex items-center justify-between gap-2 px-3 py-3 rounded-lg text-xs transition-colors duration-125 ${
                            active ? "ring-2 ring-[var(--main)]" : "hover:ring-1 hover:ring-[var(--sub)]"
                          }`}
                          style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                        >
                          <button
                            type="button"
                            onClick={() => updatePrefs({ theme: theme.id, themeMode: "preset" })}
                            className="flex-1 flex flex-col gap-1 min-w-0 cursor-pointer text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium">{theme.name}</span>
                              <span className="flex items-center gap-1 shrink-0">
                                <span style={{ backgroundColor: theme.main }} className="w-2.5 h-2.5 rounded-full" />
                                <span style={{ backgroundColor: theme.sub }} className="w-2.5 h-2.5 rounded-full" />
                                <span style={{ backgroundColor: theme.text }} className="w-2.5 h-2.5 rounded-full" />
                              </span>
                            </div>
                            {theme.partner?.creatorLabel && (
                              <span className="text-[11px] truncate opacity-75">
                                by{" "}
                                {theme.partner.creatorUrl ? (
                                  <a
                                    href={theme.partner.creatorUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-0.5 hover:underline underline-offset-2"
                                    style={{ color: theme.main }}
                                  >
                                    <span>{theme.partner.creatorLabel}</span>
                                    <ExternalLink size={10} />
                                  </a>
                                ) : (
                                  <span>{theme.partner.creatorLabel}</span>
                                )}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteTheme(theme.id)}
                            aria-label={isFav ? `Unfavorite ${theme.name}` : `Favorite ${theme.name}`}
                            className="shrink-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                            style={{ color: isFav ? theme.main : theme.sub }}
                          >
                            <Star size={13} className={isFav ? "fill-current" : ""} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--sub)]">
                {coreThemes.length} core themes
              </span>
              <SegmentedButtons<"all" | "dark" | "light" | "favorite">
                value={themeFilter}
                onChange={setThemeFilter}
                options={[
                  { id: "all", label: "all" },
                  { id: "dark", label: "dark" },
                  { id: "light", label: "light" },
                  { id: "favorite", label: "favorites" },
                ]}
              />
            </div>

            {(() => {
              const filteredCore = coreThemes.filter((t) => {
                if (themeFilter === "dark" && t.isLight) return false;
                if (themeFilter === "light" && !t.isLight) return false;
                if (themeFilter === "favorite" && !prefs.favoriteThemes.includes(t.id)) return false;
                return !q || t.name.toLowerCase().includes(q) || "theme".includes(q);
              });

              const renderThemeCard = (theme: (typeof coreThemes)[number]) => {
                const active = prefs.theme === theme.id;
                const isFav = prefs.favoriteThemes.includes(theme.id);
                return (
                  <div
                    key={theme.id}
                    onMouseEnter={() => applyThemeToDom(theme.id, partnerThemeDefs)}
                    className={`flex items-center justify-between gap-2 px-3 py-3 rounded-lg text-xs transition-colors duration-125 ${
                      active ? "ring-2 ring-[var(--main)]" : "hover:ring-1 hover:ring-[var(--sub)]"
                    }`}
                    style={{ backgroundColor: theme.bgAlt, color: theme.text }}
                  >
                    <button
                      type="button"
                      onClick={() => updatePrefs({ theme: theme.id, themeMode: "preset" })}
                      className="flex-1 flex items-center justify-between gap-2 min-w-0 cursor-pointer text-left"
                    >
                      <span className="truncate">{theme.name}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span
                          style={{ backgroundColor: theme.main }}
                          className="w-2.5 h-2.5 rounded-full"
                        />
                        <span
                          style={{ backgroundColor: theme.sub }}
                          className="w-2.5 h-2.5 rounded-full"
                        />
                        <span
                          style={{ backgroundColor: theme.text }}
                          className="w-2.5 h-2.5 rounded-full"
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteTheme(theme.id)}
                      aria-label={isFav ? `Unfavorite ${theme.name}` : `Favorite ${theme.name}`}
                      className="shrink-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                      style={{ color: isFav ? theme.main : theme.sub }}
                    >
                      <Star size={13} className={isFav ? "fill-current" : ""} />
                    </button>
                  </div>
                );
              };

              if (themeFilter === "all") {
                const darkThemes = filteredCore.filter((t) => !t.isLight);
                const lightThemes = filteredCore.filter((t) => Boolean(t.isLight));
                return (
                  <div
                    className="flex flex-col gap-5"
                    onMouseLeave={() =>
                      applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                    }
                  >
                    {darkThemes.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <div className="text-xs text-[var(--sub)]">dark ({darkThemes.length})</div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {darkThemes.map(renderThemeCard)}
                        </div>
                      </div>
                    )}
                    {lightThemes.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <div className="text-xs text-[var(--sub)]">light ({lightThemes.length})</div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {lightThemes.map(renderThemeCard)}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
                  onMouseLeave={() =>
                    applyUserThemeToDom(prefs.theme, prefs.themeMode, prefs.customTheme, partnerThemeDefs)
                  }
                >
                  {filteredCore.map(renderThemeCard)}
                </div>
              );
            })()}
          </>
        )}
      </AccordionGroup>

      {/* 7. HIDE ELEMENTS */}
      <AccordionGroup
        id="hide"
        label="hide elements"
        open={Boolean(q) || openGroups.hide}
        onToggle={() => toggleGroup("hide")}
      >
        <SettingRow
          icon={<Keyboard size={13} />}
          title="show key tips"
          description="Display the tab + enter and esc keyboard shortcut hints in the footer."
          visible={match("show key tips", "key tips", "shortcuts", "footer", "hide")}
        >
          <SegmentedButtons<"hide" | "show">
            value={prefs.showKeyTips ? "show" : "hide"}
            onChange={(v) => updatePrefs({ showKeyTips: v === "show" })}
            options={[
              { id: "hide", label: "hide" },
              { id: "show", label: "show" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<EyeOff size={13} />}
          title="show out of focus warning"
          description="Blur the canvas and show the click-to-focus prompt when the typing area loses focus."
          visible={match("out of focus", "blur", "warning", "hide")}
        >
          <SegmentedButtons<"hide" | "show">
            value={prefs.showOutOfFocusWarning ? "show" : "hide"}
            onChange={(v) => updatePrefs({ showOutOfFocusWarning: v === "show" })}
            options={[
              { id: "hide", label: "hide" },
              { id: "show", label: "show" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Keyboard size={13} />}
          title="caps lock warning"
          description="Show a warning pill above the typing canvas while Caps Lock is enabled."
          visible={match("caps lock", "warning", "hide")}
        >
          <SegmentedButtons<"hide" | "show">
            value={prefs.capsLockWarning ? "show" : "hide"}
            onChange={(v) => updatePrefs({ capsLockWarning: v === "show" })}
            options={[
              { id: "hide", label: "hide" },
              { id: "show", label: "show" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Flame size={13} />}
          title="pb confetti"
          description="Play a subtle theme-matched confetti burst whenever you set a new personal best."
          visible={match("pb confetti", "confetti", "celebration", "personal best", "hide")}
        >
          <ToggleButtons
            value={prefs.pbConfetti}
            onChange={(pbConfetti) => updatePrefs({ pbConfetti })}
          />
        </SettingRow>

        <SettingRow
          icon={<Activity size={13} />}
          title="show syntax dna"
          description="Display the expandable slowest-sequences and symbol breakdown on the results screen."
          visible={match("syntax dna", "dna", "symbols", "sequences", "slowest", "results", "hide")}
        >
          <SegmentedButtons<"hide" | "show">
            value={prefs.showSyntaxDna !== false ? "show" : "hide"}
            onChange={(v) => updatePrefs({ showSyntaxDna: v === "show" })}
            options={[
              { id: "hide", label: "hide" },
              { id: "show", label: "show" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Gauge size={13} />}
          title="show average"
          description="Show your rolling 10 test average speed and accuracy above the typing area when idle."
          visible={match("show average", "avg", "last 10", "speed", "accuracy", "hide")}
        >
          <SegmentedButtons<ShowAverageMode>
            value={prefs.showAverage}
            onChange={(showAverage) => updatePrefs({ showAverage })}
            options={[
              { id: "off", label: "off" },
              { id: "speed", label: "speed" },
              { id: "acc", label: "acc" },
              { id: "both", label: "both" },
            ]}
          />
        </SettingRow>

        <SettingRow
          icon={<Eye size={13} />}
          title="seasonal effects"
          description="Show themed on-screen seasonal animations when a site event is active."
          visible={match("seasonal effects", "effects", "particles", "snow", "fireworks", "halloween", "hide")}
        >
          <ToggleButtons
            value={prefs.seasonalEffects !== false}
            onChange={(seasonalEffects) => updatePrefs({ seasonalEffects })}
          />
        </SettingRow>
      </AccordionGroup>

      {/* 8. ACCOUNT & DATA */}
      <AccordionGroup
        id="account"
        label="account"
        open={Boolean(q) || openGroups.account}
        onToggle={() => toggleGroup("account")}
      >
        <SettingRow
          icon={<Database size={13} />}
          title="shareable preset / config"
          description="Copy a compact preset code or raw JSON for your entire typer.codes settings, or paste one to apply instantly."
          visible={match("export", "import", "config", "preset", "code", "json", "account")}
        >
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportConfigCode}
                className="tc-mt-btn flex-1 py-2 text-xs"
              >
                <Copy size={13} strokeWidth={1.85} />
                <span>copy preset code</span>
              </button>
              <button
                type="button"
                onClick={handleExportConfig}
                className="tc-mt-btn py-2 px-3 text-xs"
              >
                json
              </button>
              <button
                type="button"
                onClick={handleImportConfig}
                className="tc-mt-btn flex-1 py-2 text-xs"
              >
                import
              </button>
            </div>
            {configStatus && <span className="text-xs text-[var(--main)]">{configStatus}</span>}
          </div>
        </SettingRow>

        {!user ? (
          <div className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm text-[var(--text)]">sign in to sync settings &amp; manage account</div>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                All typing settings above are saved automatically in this browser.
              </p>
            </div>
            <Link href="/login?next=/settings" className="tc-btn-primary text-xs py-2 shrink-0">
              sign in
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Public Profile */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-[var(--text)]">
                  <User size={14} className="text-[var(--main)]" />
                  <span>public profile</span>
                </div>
                <Link
                  href={`/u/${encodeURIComponent(user.username)}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--main)] hover:underline"
                >
                  view profile
                  <ExternalLink size={12} />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={user.username}
                  disabled
                  className="tc-input bg-[var(--bg)] opacity-60 cursor-not-allowed text-xs"
                />
                <input
                  type="text"
                  value={githubHandle}
                  onChange={(e) => setGithubHandle(e.target.value.replace(/^@/, ""))}
                  placeholder="github handle (without @)"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 220))}
                rows={2}
                placeholder="Short bio..."
                className="tc-input bg-[var(--bg)] text-xs resize-y"
              />
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`text-xs ${
                    profileStatus?.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {profileStatus?.text ?? ""}
                </span>
                <button type="submit" disabled={profileSaving} className="tc-btn-primary text-xs py-2">
                  {profileSaving ? "saving..." : "save profile"}
                </button>
              </div>
            </form>

            {/* Password */}
            <form
              onSubmit={handleUpdatePassword}
              className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3.5"
            >
              <div className="flex items-center gap-2 text-sm text-[var(--text)]">
                <Shield size={14} className="text-[var(--main)]" />
                <span>security</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="current password"
                  required
                  autoComplete="current-password"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="new password (min 8)"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="confirm new password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`text-xs ${
                    passwordStatus?.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {passwordStatus?.text ?? ""}
                </span>
                <button type="submit" disabled={passwordSaving} className="tc-btn-primary text-xs py-2">
                  {passwordSaving ? "updating..." : "update password"}
                </button>
              </div>
            </form>

            {/* Sessions & History Export */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm text-[var(--text)]">active sessions</div>
                  <p className="text-xs text-[var(--sub)] mt-0.5">
                    {activeSessions === null
                      ? "checking..."
                      : `${activeSessions} active session${activeSessions === 1 ? "" : "s"}`}
                  </p>
                  {sessionStatus && <p className="text-xs text-[var(--main)] mt-1">{sessionStatus}</p>}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "sign out other devices?",
                      description:
                        "Every other active session on your account will be revoked immediately. This device will stay signed in.",
                      confirmLabel: "sign out others",
                      danger: true,
                      onConfirm: handleRevokeOtherSessions,
                    })
                  }
                  className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2 w-fit"
                >
                  sign out other devices
                </button>
              </div>

              <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm text-[var(--text)]">export history</div>
                  <p className="text-xs text-[var(--sub)] mt-0.5">
                    Download your test results and Syntax DNA data.
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href="/api/account?export=json" className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2">
                    <Download size={13} />
                    <span>json</span>
                  </a>
                  <a href="/api/account?export=csv" className="tc-mt-btn bg-[var(--bg)] hover:bg-[var(--text)] hover:text-[var(--bg)] text-xs py-2">
                    <Download size={13} />
                    <span>csv</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </AccordionGroup>

      {/* 8. DANGER ZONE */}
      <AccordionGroup
        id="danger"
        label="danger zone"
        open={Boolean(q) || openGroups.danger}
        onToggle={() => toggleGroup("danger")}
      >
        <SettingRow
          icon={<RotateCcw size={13} />}
          title="reset settings"
          description="Restore all typing, caret, sound, and theme preferences to their defaults."
          visible={match("reset", "settings", "danger")}
        >
          <button
            type="button"
            onClick={() =>
              setConfirmState({
                title: "reset all settings?",
                description:
                  "This restores every typing, caret, sound, and theme preference back to default values.",
                confirmLabel: "reset settings",
                danger: true,
                onConfirm: () => {
                  resetPrefs();
                },
              })
            }
            className="tc-mt-btn w-full py-2 text-xs"
          >
            <RotateCcw size={13} />
            <span>reset settings</span>
          </button>
        </SettingRow>

        {user && (
          <SettingRow
            icon={<Trash2 size={13} />}
            title="clear test history"
            description="Permanently delete all saved typing results, streaks, and Syntax DNA history."
            visible={match("clear", "delete", "history", "danger")}
          >
            <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDataStatus(null);
                    setConfirmState({
                      title: "clear test history?",
                      description:
                        "Permanently delete all saved typing results, personal bests, streaks, and Syntax DNA history for your account.",
                      confirmLabel: "clear history",
                      danger: true,
                      onConfirm: handleClearHistory,
                    });
                  }}
                  className="tc-mt-btn w-full py-2 text-xs text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
                >
                  <Trash2 size={13} />
                  <span>clear test history</span>
                </button>
              {dataStatus && (
                <span
                  className={`text-xs ${
                    dataStatus.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {dataStatus.text}
                </span>
              )}
            </div>
          </SettingRow>
        )}
      </AccordionGroup>

      <ScrollToTop />

      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 tc-modal-backdrop"
          onMouseDown={() => setImportModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmImport}
            role="dialog"
            aria-modal="true"
            aria-label="Import settings JSON"
            className="w-full max-w-md rounded-xl bg-[var(--bg)] p-6 flex flex-col gap-4 tc-modal-panel"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-medium text-[var(--text)]">import settings preset</h3>
            <p className="text-xs text-[var(--sub)]">
              Paste a shareable typer.codes preset code (<code className="text-[var(--text)]">tc-cfg:...</code>) or exported settings JSON below.
            </p>
            <textarea
              rows={5}
              value={importDraft}
              onChange={(e) => setImportDraft(e.target.value)}
              placeholder='tc-cfg:... or {"theme": "typer-dark", ...}'
              className="tc-input bg-[var(--bg-alt)] text-xs font-mono-code resize-y"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="tc-btn-subtle text-xs py-2 px-4"
              >
                cancel
              </button>
              <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                import
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "confirm"}
        danger={confirmState?.danger}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading settings...</div>}
    >
      <SettingsContent />
    </Suspense>
  );
}
