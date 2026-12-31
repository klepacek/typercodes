"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  MessageSquare,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "./AppContext";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { FloatingToast } from "./ui/FloatingToast";
import { CustomColorPicker } from "./ui/CustomColorPicker";
import { CustomSelect } from "./ui/CustomSelect";
import { safeJson } from "@/lib/http";
import {
  auditThemeContrast,
  canPartnerEditStatus,
  deriveSyntaxFromCore,
  getContrastRatio,
  getPartnerThemeStatusLabel,
  MAX_THEMES_PER_PARTNER,
  normalizePartnerSlug,
  PALETTE_MOODS,
  PARTNER_THEME_DEFAULT_COLORS,
  partnerThemeToDefinition,
  sanitizePartnerColors,
  serializeThemeExportJson,
  suggestHarmoniousPalette,
  suggestTokenColors,
  THEME_COLOR_TOKENS,
  type PaletteMoodId,
} from "@/lib/partnerThemes";
import {
  CORE_THEMES,
  isLightHex,
} from "@/lib/themes";
import { LocalDate } from "./ui/LocalDate";
import type {
  PartnerThemeColors,
  PartnerThemeDTO,
  PartnerThemeReviewDTO,
  PartnerThemeTokenKey,
} from "@/lib/types";

const SANDBOX_LINE = "const pace = measure(stream, { strict: true });";

function TokenPreviewCard({
  colors,
  name,
  creatorLabel,
  tab,
  onTabChange,
  selectedToken,
  onPickToken,
}: {
  colors: PartnerThemeColors;
  name: string;
  creatorLabel: string;
  tab: "arena" | "results" | "type";
  onTabChange: (t: "arena" | "results" | "type") => void;
  selectedToken: PartnerThemeTokenKey;
  onPickToken: (token: PartnerThemeTokenKey) => void;
}) {
  const [typed, setTyped] = useState("const pace = meas");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const pick = (token: PartnerThemeTokenKey) => ({
    title: `Click to edit ${token}`,
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      onPickToken(token);
    },
    className:
      "cursor-pointer rounded-[3px] hover:outline hover:outline-1 hover:outline-dashed hover:outline-[var(--main)]",
    style:
      selectedToken === token
        ? {
            outline: `1px dashed ${colors.main}`,
            outlineOffset: 2,
          }
        : undefined,
  });

  const vars: React.CSSProperties = {
    ["--bg" as string]: colors.bg,
    ["--bg-alt" as string]: colors.bgAlt,
    ["--main" as string]: colors.main,
    ["--caret" as string]: colors.caret,
    ["--sub" as string]: colors.sub,
    ["--sub-alt" as string]: colors.subAlt,
    ["--text" as string]: colors.text,
    ["--error" as string]: colors.error,
    ["--error-extra" as string]: colors.errorExtra,
    ["--syn-kw" as string]: colors.synKw,
    ["--syn-type" as string]: colors.synType,
    ["--syn-fn" as string]: colors.synFn,
    ["--syn-str" as string]: colors.synStr,
    ["--syn-num" as string]: colors.synNum,
    ["--syn-cmt" as string]: colors.synCmt,
    ["--syn-op" as string]: colors.synOp,
  };

  return (
    <div
      style={vars}
      className="rounded-xl overflow-hidden border border-[var(--sub-alt)]/60 bg-[var(--bg)] text-[var(--text)]"
    >
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 border-b text-[0.7rem] cursor-pointer"
        style={{ backgroundColor: colors.bgAlt, borderColor: colors.subAlt }}
        title="Click to edit bgAlt"
        onClick={() => onPickToken("bgAlt")}
      >
        <div className="flex items-center gap-1">
          {(["arena", "results", "type"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTabChange(t);
              }}
              className="px-2 py-1 rounded-md cursor-pointer transition-colors"
              style={{
                backgroundColor: tab === t ? colors.bg : "transparent",
                color: tab === t ? colors.main : colors.sub,
              }}
            >
              {t === "arena" ? "Typing arena" : t === "results" ? "Results & card" : "Try typing"}
            </button>
          ))}
        </div>
        <span className="truncate opacity-80" style={{ color: colors.sub }}>
          {name || "untitled"}
        </span>
      </div>

      {tab === "arena" && (
        <div
          className="p-4 flex flex-col gap-4 cursor-pointer"
          style={{ backgroundColor: colors.bg }}
          title="Click to edit bg"
          onClick={() => onPickToken("bg")}
        >
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-medium" style={{ color: colors.text }}>
              <span
                {...pick("main")}
                className="inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[11px] cursor-pointer hover:outline hover:outline-1 hover:outline-dashed hover:outline-[var(--main)]"
                style={{
                  border: `1.5px solid ${colors.main}`,
                  color: colors.main,
                  ...(selectedToken === "main" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}),
                }}
              >
                {"{t.c}"}
              </span>
              <span {...pick("text")}>typer.codes</span>
            </div>
            <div className="flex items-center gap-3" style={{ color: colors.sub }}>
              <span {...pick("main")} style={{ color: colors.main, ...(selectedToken === "main" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                time 30
              </span>
              <span {...pick("sub")}>lines</span>
              <span {...pick("sub")}>github</span>
            </div>
          </div>

          <div className="font-mono text-[13px] leading-6 select-none">
            <div>
              <span {...pick("synCmt")} style={{ color: colors.synCmt, ...(selectedToken === "synCmt" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {"// click any word to pick its color"}
              </span>
            </div>
            <div>
              <span {...pick("synKw")} style={{ color: colors.synKw, ...(selectedToken === "synKw" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                export async function{" "}
              </span>
              <span {...pick("synFn")} style={{ color: colors.synFn, ...(selectedToken === "synFn" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                runTest
              </span>
              <span {...pick("synOp")} style={{ color: colors.synOp, ...(selectedToken === "synOp" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {"(lang: "}
              </span>
              <span {...pick("synType")} style={{ color: colors.synType, ...(selectedToken === "synType" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                Language
              </span>
              <span {...pick("synOp")} style={{ color: colors.synOp, ...(selectedToken === "synOp" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {") {"}
              </span>
            </div>
            <div>
              <span {...pick("text")} style={{ color: colors.text, ...(selectedToken === "text" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {"  const wpm = "}
              </span>
              <span {...pick("synNum")} style={{ color: colors.synNum, ...(selectedToken === "synNum" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                118
              </span>
              <span {...pick("synOp")} style={{ color: colors.synOp, ...(selectedToken === "synOp" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                ;
              </span>
            </div>
            <div>
              <span {...pick("text")} style={{ color: colors.text, ...(selectedToken === "text" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {"  const msg = "}
              </span>
              <span {...pick("synStr")} style={{ color: colors.synStr, ...(selectedToken === "synStr" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {`"ship clean"`}
              </span>
              <span
                {...pick("caret")}
                className="inline-block w-[3px] h-4 align-middle mx-[2px] cursor-pointer"
                style={{
                  backgroundColor: colors.caret,
                  ...(selectedToken === "caret" ? { outline: `1px dashed ${colors.text}`, outlineOffset: 2 } : {}),
                }}
              />
              <span
                {...pick("error")}
                style={{
                  color: colors.error,
                  textDecoration: "underline",
                  ...(selectedToken === "error" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}),
                }}
              >
                x
              </span>
              <span
                {...pick("errorExtra")}
                style={{
                  color: colors.text,
                  backgroundColor: colors.errorExtra,
                  padding: "0 2px",
                  borderRadius: 2,
                  ...(selectedToken === "errorExtra" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}),
                }}
              >
                q
              </span>
              <span {...pick("sub")} style={{ color: colors.sub, ...(selectedToken === "sub" ? { outline: `1px dashed ${colors.main}`, outlineOffset: 2 } : {}) }}>
                {"; return msg; }"}
              </span>
            </div>
          </div>

          <div
            className="flex items-center justify-between pt-2 border-t text-[11px] cursor-pointer"
            style={{ borderColor: colors.subAlt, color: colors.sub }}
            title="Click to edit subAlt"
            onClick={(e) => {
              e.stopPropagation();
              onPickToken("subAlt");
            }}
          >
            <span {...pick("sub")}>by {creatorLabel || "partner"}</span>
            <span {...pick("main")} style={{ color: colors.main }}>
              {isLightHex(colors.bg) ? "light" : "dark"}
            </span>
          </div>
        </div>
      )}

      {tab === "results" && (
        <div
          className="p-4 flex flex-col gap-3 cursor-pointer"
          style={{ backgroundColor: colors.bg }}
          title="Click to edit bg"
          onClick={() => onPickToken("bg")}
        >
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-baseline gap-6">
              <div>
                <div {...pick("sub")} className="text-[11px] cursor-pointer" style={{ color: colors.sub }}>wpm</div>
                <div {...pick("main")} className="text-3xl font-medium tabular-nums cursor-pointer" style={{ color: colors.main }}>118</div>
              </div>
              <div>
                <div {...pick("sub")} className="text-[11px] cursor-pointer" style={{ color: colors.sub }}>acc</div>
                <div {...pick("text")} className="text-3xl font-medium tabular-nums cursor-pointer" style={{ color: colors.text }}>97%</div>
              </div>
              <div>
                <div {...pick("sub")} className="text-[11px] cursor-pointer" style={{ color: colors.sub }}>raw</div>
                <div {...pick("sub")} className="text-xl tabular-nums cursor-pointer" style={{ color: colors.sub }}>124</div>
              </div>
            </div>
            <div
              {...pick("main")}
              className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer"
              style={{ backgroundColor: colors.main, color: colors.bg }}
            >
              new pb
            </div>
          </div>

          <div
            className="rounded-lg p-3 border flex items-center justify-between gap-3 cursor-pointer"
            style={{ backgroundColor: colors.bgAlt, borderColor: colors.subAlt }}
            title="Click to edit bgAlt"
            onClick={(e) => {
              e.stopPropagation();
              onPickToken("bgAlt");
            }}
          >
            <div className="min-w-0">
              <div {...pick("text")} className="text-xs font-medium truncate cursor-pointer" style={{ color: colors.text }}>
                {name || "untitled theme"}
              </div>
              <div {...pick("sub")} className="text-[11px] truncate cursor-pointer" style={{ color: colors.sub }}>
                by {creatorLabel || "partner"}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {(
                [
                  ["main", colors.main],
                  ["synType", colors.synType],
                  ["synStr", colors.synStr],
                  ["synNum", colors.synNum],
                  ["error", colors.error],
                ] as const
              ).map(([tok, c]) => (
                <button
                  key={tok}
                  type="button"
                  title={`Click to edit ${tok}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickToken(tok);
                  }}
                  className="w-3.5 h-3.5 rounded-full cursor-pointer border border-white/15"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "type" && (
        <div
          className="p-4 flex flex-col gap-3 cursor-text"
          style={{ backgroundColor: colors.bg }}
          onClick={() => inputRef.current?.focus()}
        >
          <div className="flex items-center justify-between text-[11px]" style={{ color: colors.sub }}>
            <span>click to type inside preview</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTyped("");
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:underline"
              style={{ color: colors.main }}
            >
              reset
            </button>
          </div>
          <div className="font-mono text-[13px] leading-7 min-h-[56px] relative break-all">
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value.slice(0, SANDBOX_LINE.length))}
              aria-label="Theme preview typing sandbox"
              className="absolute inset-0 opacity-0 cursor-text"
            />
            {SANDBOX_LINE.split("").map((ch, idx) => {
              const isTyped = idx < typed.length;
              const isWrong = isTyped && typed[idx] !== ch;
              const isCaret = idx === typed.length;
              return (
                <span
                  key={idx}
                  className="relative"
                  style={{
                    color: isWrong ? colors.error : isTyped ? colors.text : colors.sub,
                    backgroundColor: isWrong ? colors.errorExtra : "transparent",
                  }}
                >
                  {isCaret && (
                    <span
                      className="inline-block w-[2px] h-4 align-middle -ml-[1px] mr-[1px]"
                      style={{ backgroundColor: colors.caret }}
                    />
                  )}
                  {ch}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const TOKEN_GROUPS: Array<{ id: "surface" | "brand" | "text" | "syntax"; label: string }> = [
  { id: "surface", label: "Surfaces & borders" },
  { id: "brand", label: "Brand & status" },
  { id: "text", label: "Text" },
  { id: "syntax", label: "Syntax highlighting" },
];

export function ThemeStudio() {
  const router = useRouter();
  const {
    user,
    refreshAuth,
    partnerLiveEditor,
    startPartnerLiveEditor,
    updatePartnerLiveColors,
    stopPartnerLiveEditor,
  } = useApp();

  const [loading, setLoading] = useState(true);
  const [themes, setThemes] = useState<PartnerThemeDTO[]>([]);
  const [maxThemes, setMaxThemes] = useState(MAX_THEMES_PER_PARTNER);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<PartnerThemeReviewDTO[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [creatorLabel, setCreatorLabel] = useState("");
  const [creatorUrl, setCreatorUrl] = useState("");
  const [description, setDescription] = useState("");
  const [colors, setColors] = useState<PartnerThemeColors>(PARTNER_THEME_DEFAULT_COLORS);
  const [hexDrafts, setHexDrafts] = useState<PartnerThemeColors>(PARTNER_THEME_DEFAULT_COLORS);
  const [previewTab, setPreviewTab] = useState<"arena" | "results" | "type">("arena");
  const [submitNote, setSubmitNote] = useState("");
  const [commentText, setCommentText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const ms = notice.kind === "ok" ? 3000 : 4500;
    const t = window.setTimeout(() => setNotice(null), ms);
    return () => window.clearTimeout(t);
  }, [notice]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [focusedToken, setFocusedToken] = useState<PartnerThemeTokenKey | null>("main");
  const liveSyncedOnMountRef = useRef(false);

  const hasAccess = Boolean(user && (user.isPartner || user.role === "admin"));
  const selectedTheme = useMemo(
    () => themes.find((t) => t.id === selectedId) ?? null,
    [themes, selectedId]
  );

  // Keep Theme Studio inputs mirrored if live editor colors or metadata change externally
  useEffect(() => {
    if (!partnerLiveEditor?.active) return;
    setColors(partnerLiveEditor.colors);
    setHexDrafts(partnerLiveEditor.colors);
    if (partnerLiveEditor.name && partnerLiveEditor.name !== "untitled") {
      setName(partnerLiveEditor.name);
    }
    if (partnerLiveEditor.themeId && partnerLiveEditor.themeId !== selectedId) {
      setSelectedId(partnerLiveEditor.themeId);
      setIsCreating(false);
    }
  }, [partnerLiveEditor?.active, partnerLiveEditor?.colors, partnerLiveEditor?.name, partnerLiveEditor?.themeId, selectedId]);

  const loadThemeDraft = useCallback(
    (t: PartnerThemeDTO) => {
      setIsCreating(false);
      setSelectedId(t.id);
      setName(t.name);
      setSlug(t.slug);
      setCreatorLabel(t.creatorLabel);
      setCreatorUrl(t.creatorUrl);
      setDescription(t.description);
      setColors(t.colors);
      setHexDrafts(t.colors);
      setFocusedToken("main");
      if (partnerLiveEditor?.active) {
        startPartnerLiveEditor({
          themeId: t.id,
          name: t.name,
          slug: t.slug,
          creatorLabel: t.creatorLabel,
          creatorUrl: t.creatorUrl,
          description: t.description,
          colors: t.colors,
          showSampleCode: partnerLiveEditor.showSampleCode,
        });
      }
    },
    [partnerLiveEditor?.active, partnerLiveEditor?.showSampleCode, startPartnerLiveEditor]
  );

  const startNewTheme = useCallback(() => {
    setIsCreating(true);
    setSelectedId(null);
    setReviews([]);
    setName("");
    setSlug("");
    setCreatorLabel(user?.username || "");
    setCreatorUrl("");
    setDescription("");
    setColors(PARTNER_THEME_DEFAULT_COLORS);
    setHexDrafts(PARTNER_THEME_DEFAULT_COLORS);
    setNotice(null);
    setFocusedToken("main");
    if (partnerLiveEditor?.active) {
      startPartnerLiveEditor({
        themeId: null,
        name: "untitled",
        slug: "preview",
        creatorLabel: user?.username || "",
        creatorUrl: "",
        description: "",
        colors: PARTNER_THEME_DEFAULT_COLORS,
        showSampleCode: partnerLiveEditor.showSampleCode,
      });
    }
  }, [partnerLiveEditor?.active, partnerLiveEditor?.showSampleCode, startPartnerLiveEditor, user?.username]);

  const fetchList = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/partner-themes", { cache: "no-store" });
      const data = await safeJson<{
        themes?: PartnerThemeDTO[];
        maxThemes?: number;
      } | null>(res, null);
      if (data && Array.isArray(data.themes)) {
        setThemes(data.themes);
        if (typeof data.maxThemes === "number") setMaxThemes(data.maxThemes);
        if (partnerLiveEditor?.active && !liveSyncedOnMountRef.current) {
          liveSyncedOnMountRef.current = true;
          const matching = partnerLiveEditor.themeId
            ? data.themes.find((t) => t.id === partnerLiveEditor.themeId)
            : null;
          if (matching) {
            setIsCreating(false);
            setSelectedId(matching.id);
            setName(matching.name);
            setSlug(matching.slug);
            setCreatorLabel(matching.creatorLabel);
            setCreatorUrl(matching.creatorUrl);
            setDescription(matching.description);
          } else {
            setIsCreating(true);
            setSelectedId(null);
            setName(partnerLiveEditor.name);
            setSlug(partnerLiveEditor.slug);
            setCreatorLabel(partnerLiveEditor.creatorLabel);
            setCreatorUrl(partnerLiveEditor.creatorUrl);
            setDescription(partnerLiveEditor.description);
          }
          setColors(partnerLiveEditor.colors);
          setHexDrafts(partnerLiveEditor.colors);
        } else if (data.themes.length > 0 && !selectedId && !isCreating) {
          loadThemeDraft(data.themes[0]!);
        } else if (data.themes.length === 0) {
          startNewTheme();
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedId, isCreating, loadThemeDraft, startNewTheme]);

  useEffect(() => {
    if (hasAccess) {
      void fetchList();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAccess]);

  const fetchReviews = useCallback(async (id: string) => {
    const res = await fetch(`/api/partner-themes/${encodeURIComponent(id)}`, { cache: "no-store" });
    const data = await safeJson<{
      theme?: PartnerThemeDTO;
      reviews?: PartnerThemeReviewDTO[];
    } | null>(res, null);
    if (data?.reviews) setReviews(data.reviews);
    if (data?.theme) {
      setThemes((prev) => prev.map((t) => (t.id === data.theme!.id ? data.theme! : t)));
    }
  }, []);

  useEffect(() => {
    if (selectedId && !isCreating) {
      void fetchReviews(selectedId);
    }
  }, [selectedId, isCreating, fetchReviews]);

  const audit = useMemo(() => auditThemeContrast(colors), [colors]);
  const editable = isCreating || !selectedTheme || canPartnerEditStatus(selectedTheme.status) || user?.role === "admin";
  const flaggedSet = useMemo(
    () => new Set<PartnerThemeTokenKey>(selectedTheme?.requestedTokens ?? []),
    [selectedTheme?.requestedTokens]
  );

  const activeQuickToken: PartnerThemeTokenKey = focusedToken ?? "main";
  const activeQuickMeta = useMemo(
    () => THEME_COLOR_TOKENS.find((t) => t.key === activeQuickToken) ?? THEME_COLOR_TOKENS[0]!,
    [activeQuickToken]
  );
  const activeQuickSuggestions = useMemo(
    () => suggestTokenColors(activeQuickToken, colors),
    [activeQuickToken, colors]
  );
  const activeQuickIsSurface =
    activeQuickToken === "bg" ||
    activeQuickToken === "bgAlt" ||
    activeQuickToken === "subAlt" ||
    activeQuickToken === "errorExtra";
  const activeQuickRatio = useMemo(
    () =>
      activeQuickIsSurface
        ? null
        : Number(getContrastRatio(colors[activeQuickToken], colors.bg).toFixed(1)),
    [activeQuickIsSurface, activeQuickToken, colors]
  );

  const syncLiveColors = useCallback(
    (next: PartnerThemeColors) => {
      if (partnerLiveEditor?.active) {
        updatePartnerLiveColors(next, false);
      }
    },
    [partnerLiveEditor?.active, updatePartnerLiveColors]
  );

  const handleColorChange = (key: PartnerThemeTokenKey, raw: string) => {
    setHexDrafts((prev) => ({ ...prev, [key]: raw }));
    if (/^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
      const normalized = raw.trim().toLowerCase();
      setColors((prev) => {
        const next = { ...prev, [key]: normalized };
        syncLiveColors(next);
        return next;
      });
    }
  };

  const handlePickPreviewToken = (token: PartnerThemeTokenKey) => {
    setFocusedToken(token);
  };

  const handleSuggestPalette = (moodId: string) => {
    const mood = moodId as PaletteMoodId;
    const next = suggestHarmoniousPalette(mood);
    setColors(next);
    setHexDrafts(next);
    syncLiveColors(next);
    const meta = PALETTE_MOODS.find((m) => m.id === mood);
    setNotice({ kind: "ok", text: `Applied ${meta?.label || mood} palette` });
  };

  const handleEditOnLiveSite = () => {
    startPartnerLiveEditor({
      themeId: isCreating ? null : selectedTheme?.id ?? null,
      name: name.trim() || "untitled",
      slug: normalizePartnerSlug(slug || name || "preview"),
      creatorLabel: creatorLabel.trim() || user?.username || "",
      creatorUrl: creatorUrl.trim(),
      description: description.trim(),
      colors,
      showSampleCode: true,
    });
    router.push("/");
  };

  const handleToggleFullSitePreview = () => {
    if (partnerLiveEditor?.active) {
      stopPartnerLiveEditor();
    } else {
      startPartnerLiveEditor({
        themeId: isCreating ? null : selectedTheme?.id ?? null,
        name: name.trim() || "untitled",
        slug: normalizePartnerSlug(slug || name || "preview"),
        creatorLabel: creatorLabel.trim() || user?.username || "",
        creatorUrl: creatorUrl.trim(),
        description: description.trim(),
        colors,
        showSampleCode: true,
      });
    }
  };

  const handleClonePreset = (presetId: string) => {
    const preset = CORE_THEMES.find((t) => t.id === presetId);
    if (!preset) return;
    const next: PartnerThemeColors = {
      bg: preset.bg,
      bgAlt: preset.bgAlt,
      main: preset.main,
      caret: preset.caret,
      sub: preset.sub,
      subAlt: preset.subAlt,
      text: preset.text,
      error: preset.error,
      errorExtra: preset.errorExtra,
      synKw: preset.synKw,
      synType: preset.synType,
      synFn: preset.synFn,
      synStr: preset.synStr,
      synNum: preset.synNum,
      synCmt: preset.synCmt,
      synOp: preset.synOp,
    };
    setColors(next);
    setHexDrafts(next);
    syncLiveColors(next);
    setNotice({ kind: "ok", text: `Loaded colors from ${preset.name}` });
  };

  const handleAutoSyntax = () => {
    const derived = deriveSyntaxFromCore(colors);
    const next = { ...colors, ...derived };
    setColors(next);
    setHexDrafts(next);
    syncLiveColors(next);
    setNotice({ kind: "ok", text: "Balanced syntax tokens from your core palette" });
  };

  const handleSave = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        action: "save",
        name: name.trim(),
        slug: normalizePartnerSlug(slug || name),
        creatorLabel: creatorLabel.trim(),
        creatorUrl: creatorUrl.trim(),
        description: description.trim(),
        colors,
      };
      const res = isCreating || !selectedTheme
        ? await fetch("/api/partner-themes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/partner-themes/${encodeURIComponent(selectedTheme.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      const data = await safeJson<{
        theme?: PartnerThemeDTO;
        reviews?: PartnerThemeReviewDTO[];
        error?: string;
      } | null>(res, null);
      if (!res.ok || !data?.theme) {
        setNotice({ kind: "err", text: data?.error || "Could not save theme" });
        return;
      }
      setThemes((prev) => {
        const exists = prev.some((t) => t.id === data.theme!.id);
        return exists
          ? prev.map((t) => (t.id === data.theme!.id ? data.theme! : t))
          : [data.theme!, ...prev];
      });
      loadThemeDraft(data.theme);
      if (data.reviews) setReviews(data.reviews);
      else void fetchReviews(data.theme.id);
      if (data.theme.status === "published") void refreshAuth();
      setNotice({ kind: "ok", text: "Theme draft saved" });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (!selectedTheme) {
      setNotice({ kind: "err", text: "Save the draft first before submitting" });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/partner-themes/${encodeURIComponent(selectedTheme.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          name: name.trim(),
          slug: normalizePartnerSlug(slug || name),
          creatorLabel: creatorLabel.trim(),
          creatorUrl: creatorUrl.trim(),
          description: description.trim(),
          colors,
          message: submitNote.trim(),
        }),
      });
      const data = await safeJson<{
        theme?: PartnerThemeDTO;
        reviews?: PartnerThemeReviewDTO[];
        error?: string;
      } | null>(res, null);
      if (!res.ok || !data?.theme) {
        setNotice({ kind: "err", text: data?.error || "Could not submit theme" });
        return;
      }
      setThemes((prev) => prev.map((t) => (t.id === data.theme!.id ? data.theme! : t)));
      loadThemeDraft(data.theme);
      if (data.reviews) setReviews(data.reviews);
      setSubmitNote("");
      setNotice({ kind: "ok", text: "Submitted for admin review" });
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!selectedTheme) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/partner-themes/${encodeURIComponent(selectedTheme.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "withdraw" }),
      });
      const data = await safeJson<{
        theme?: PartnerThemeDTO;
        reviews?: PartnerThemeReviewDTO[];
        error?: string;
      } | null>(res, null);
      if (!res.ok || !data?.theme) {
        setNotice({ kind: "err", text: data?.error || "Could not withdraw theme" });
        return;
      }
      setThemes((prev) => prev.map((t) => (t.id === data.theme!.id ? data.theme! : t)));
      loadThemeDraft(data.theme);
      if (data.reviews) setReviews(data.reviews);
      setNotice({ kind: "ok", text: "Moved back to draft" });
    } finally {
      setBusy(false);
    }
  };

  const handleComment = async () => {
    if (!selectedTheme || !commentText.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/partner-themes/${encodeURIComponent(selectedTheme.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "comment", message: commentText.trim() }),
      });
      const data = await safeJson<{
        reviews?: PartnerThemeReviewDTO[];
        error?: string;
      } | null>(res, null);
      if (!res.ok) {
        setNotice({ kind: "err", text: data?.error || "Could not post reply" });
        return;
      }
      if (data?.reviews) setReviews(data.reviews);
      setCommentText("");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTheme) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/partner-themes/${encodeURIComponent(selectedTheme.id)}`, {
        method: "DELETE",
      });
      const data = await safeJson<{ error?: string } | null>(res, null);
      if (!res.ok) {
        setNotice({ kind: "err", text: data?.error || "Could not delete theme" });
        return;
      }
      const next = themes.filter((t) => t.id !== selectedTheme.id);
      setThemes(next);
      setConfirmDeleteOpen(false);
      if (next.length > 0) loadThemeDraft(next[0]!);
      else startNewTheme();
      setNotice({ kind: "ok", text: "Theme deleted" });
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const json = serializeThemeExportJson({ name, slug, creatorLabel, creatorUrl, description }, colors);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${normalizePartnerSlug(slug || name || "partner-theme")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importDraft) as Record<string, unknown>;
      if (parsed.colors && typeof parsed.colors === "object") {
        const next = sanitizePartnerColors(parsed.colors, colors);
        setColors(next);
        setHexDrafts(next);
        syncLiveColors(next);
      } else {
        const next = sanitizePartnerColors(parsed, colors);
        setColors(next);
        setHexDrafts(next);
        syncLiveColors(next);
      }
      if (typeof parsed.name === "string" && !name) setName(parsed.name.slice(0, 40));
      if (typeof parsed.slug === "string" && !slug) setSlug(normalizePartnerSlug(parsed.slug));
      if (typeof parsed.description === "string" && !description) {
        setDescription(parsed.description.slice(0, 160));
      }
      setImportOpen(false);
      setImportDraft("");
      setNotice({ kind: "ok", text: "Imported theme JSON" });
    } catch {
      setNotice({ kind: "err", text: "Invalid JSON format" });
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center flex flex-col items-center gap-4">
        <Palette size={28} className="text-[var(--sub)]" />
        <h1 className="text-xl font-medium text-[var(--text)]">Partner Theme Studio</h1>
        <p className="text-sm text-[var(--sub)]">
          Sign in with a partner account to design, preview, and submit custom themes for typer.codes.
        </p>
        <Link
          href="/login?next=/theme-studio"
          className="px-4 py-2 rounded-lg bg-[var(--main)] text-[var(--bg)] text-sm font-medium"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center flex flex-col items-center gap-4">
        <Palette size={28} className="text-[var(--sub)]" />
        <h1 className="text-xl font-medium text-[var(--text)]">Partner access required</h1>
        <p className="text-sm text-[var(--sub)]">
          Theme Studio is invite-only for partnered creators. Once granted, you can build custom themes, preview them across the site, and submit them for review here.
        </p>
        <Link
          href="/settings#theme"
          className="px-4 py-2 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] text-sm hover:text-[var(--main)] transition-colors"
        >
          Back to themes
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <Palette size={19} className="text-[var(--main)]" />
            <h1 className="text-xl font-medium text-[var(--text)]">Theme Studio</h1>
            {selectedTheme && !isCreating && (
              <span className="text-xs text-[var(--sub)] tabular-nums">
                v{selectedTheme.version} / {getPartnerThemeStatusLabel(selectedTheme.status)}
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--sub)]">
            Design all 16 theme tokens, verify contrast, and submit for review
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleEditOnLiveSite}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--main)] text-[var(--bg)] text-xs font-medium cursor-pointer transition-opacity hover:opacity-90"
          >
            <Crosshair size={13} />
            <span>Edit on live site</span>
          </button>
          <button
            type="button"
            onClick={handleToggleFullSitePreview}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs cursor-pointer transition-colors border ${
              partnerLiveEditor?.active
                ? "bg-[var(--bg-alt)] text-[var(--main)] border-[var(--main)] font-medium"
                : "bg-[var(--bg-alt)] text-[var(--text)] border-[var(--sub-alt)]/50 hover:text-[var(--main)]"
            }`}
          >
            <Eye size={13} />
            <span>{partnerLiveEditor?.active ? "Stop full-site preview" : "Preview full site"}</span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] text-xs cursor-pointer transition-colors"
          >
            <Upload size={13} />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)] text-xs cursor-pointer transition-colors"
          >
            <Download size={13} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Theme selector strip */}
      <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[var(--bg-alt)]">
        {loading && <span className="text-xs text-[var(--sub)]">Loading themes...</span>}
        {themes.map((t) => {
          const active = !isCreating && selectedId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => loadThemeDraft(t)}
              className={`flex items-center gap-2 px-3 h-9 rounded-lg text-xs cursor-pointer transition-colors border ${
                active
                  ? "bg-[var(--bg-alt)] text-[var(--text)] border-[var(--main)]"
                  : "bg-[var(--bg-alt)]/60 text-[var(--sub)] border-transparent hover:text-[var(--text)]"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.colors.main }} />
              <span className="truncate max-w-[140px]">{t.name}</span>
              <span className="text-[11px] opacity-70">{getPartnerThemeStatusLabel(t.status)}</span>
            </button>
          );
        })}
        {themes.length < maxThemes && (
          <button
            type="button"
            onClick={startNewTheme}
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs cursor-pointer transition-colors border ${
              isCreating
                ? "bg-[var(--bg-alt)] text-[var(--main)] border-[var(--main)]"
                : "bg-[var(--bg-alt)]/40 text-[var(--sub)] border-dashed border-[var(--sub-alt)] hover:text-[var(--text)]"
            }`}
          >
            <Plus size={13} />
            <span>New theme</span>
          </button>
        )}
      </div>

      {importOpen && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-4 flex flex-col gap-3">
          <div className="text-xs font-medium text-[var(--text)]">Import theme JSON</div>
          <textarea
            value={importDraft}
            onChange={(e) => setImportDraft(e.target.value)}
            rows={5}
            placeholder='{"colors":{"bg":"#1e2028",...}}'
            className="w-full rounded-lg bg-[var(--bg)] px-3 py-2 text-xs font-mono text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-3 h-8 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportJson}
              className="px-3 h-8 rounded-lg bg-[var(--main)] text-[var(--bg)] text-xs font-medium cursor-pointer"
            >
              Apply JSON
            </button>
          </div>
        </div>
      )}

      {/* Admin feedback banner when changes requested */}
      {selectedTheme && !isCreating && (selectedTheme.status === "changes_requested" || selectedTheme.requestedTokens.length > 0) && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--error)]/40 p-4 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--error)]">
            <AlertTriangle size={14} />
            <span>Changes requested by reviewer</span>
          </div>
          {selectedTheme.reviewNotes && (
            <p className="text-xs text-[var(--text)] leading-relaxed">{selectedTheme.reviewNotes}</p>
          )}
          {selectedTheme.requestedTokens.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[var(--sub)]">Flagged tokens:</span>
              {selectedTheme.requestedTokens.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => {
                    setFocusedToken(tok);
                    document.getElementById(`token-${tok}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="px-2 py-0.5 rounded bg-[var(--bg)] text-[11px] font-mono text-[var(--error)] cursor-pointer hover:underline"
                >
                  {tok}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main 2-column Studio workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_440px] gap-6 items-start">
        {/* Left: Metadata, actions, contrast audit, color tokens */}
        <div className="flex flex-col gap-6 min-w-0">
          {/* Identity & Workflow Card */}
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-[var(--sub)]">Theme name</span>
                <input
                  value={name}
                  disabled={!editable}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (isCreating) setSlug(normalizePartnerSlug(e.target.value));
                  }}
                  placeholder="Midnight Signal"
                  className="h-9 rounded-lg bg-[var(--bg)] px-3 text-sm text-[var(--text)] disabled:opacity-60 focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-[var(--sub)]">Slug (id: partner-{normalizePartnerSlug(slug || name || "slug")})</span>
                <input
                  value={slug}
                  disabled={!editable}
                  onChange={(e) => setSlug(normalizePartnerSlug(e.target.value))}
                  placeholder="midnight-signal"
                  className="h-9 rounded-lg bg-[var(--bg)] px-3 text-sm font-mono text-[var(--text)] disabled:opacity-60 focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-[var(--sub)]">Creator credit label</span>
                <input
                  value={creatorLabel}
                  disabled={!editable}
                  onChange={(e) => setCreatorLabel(e.target.value)}
                  placeholder="Your channel or handle"
                  className="h-9 rounded-lg bg-[var(--bg)] px-3 text-sm text-[var(--text)] disabled:opacity-60 focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-[var(--sub)]">Creator link (https:// optional)</span>
                <input
                  value={creatorUrl}
                  disabled={!editable}
                  onChange={(e) => setCreatorUrl(e.target.value)}
                  placeholder="https://youtube.com/@..."
                  className="h-9 rounded-lg bg-[var(--bg)] px-3 text-sm text-[var(--text)] disabled:opacity-60 focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-[var(--sub)]">Short description</span>
              <input
                value={description}
                disabled={!editable}
                onChange={(e) => setDescription(e.target.value.slice(0, 160))}
                placeholder="Low-glare slate with amber keywords"
                className="h-9 rounded-lg bg-[var(--bg)] px-3 text-sm text-[var(--text)] disabled:opacity-60 focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
              />
            </label>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--bg)]">
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-44">
                  <CustomSelect
                    value=""
                    placeholder="Suggest palette"
                    disabled={!editable}
                    onChange={handleSuggestPalette}
                    options={PALETTE_MOODS.map((m) => ({
                      value: m.id,
                      label: m.label,
                      hint: m.description,
                    }))}
                  />
                </div>
                <div className="w-44">
                  <CustomSelect
                    value=""
                    placeholder="Clone base preset"
                    disabled={!editable}
                    onChange={handleClonePreset}
                    options={CORE_THEMES.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <button
                  type="button"
                  disabled={!editable}
                  onClick={handleAutoSyntax}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[var(--bg)] text-xs text-[var(--text)] hover:text-[var(--main)] disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <Sparkles size={13} />
                  <span>Auto-balance syntax</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedTheme && !isCreating && selectedTheme.status !== "published" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs text-[var(--error)] hover:bg-[var(--error)]/10 cursor-pointer transition-colors"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                )}
                {editable && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[var(--bg)] text-xs font-medium text-[var(--text)] hover:text-[var(--main)] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Save size={13} />
                    <span>{isCreating ? "Create draft" : "Save draft"}</span>
                  </button>
                )}
                {selectedTheme && !isCreating && selectedTheme.status === "submitted" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleWithdraw()}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[var(--bg)] text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
                  >
                    <RotateCcw size={13} />
                    <span>Withdraw</span>
                  </button>
                )}
              </div>
            </div>

            {selectedTheme && !isCreating && canPartnerEditStatus(selectedTheme.status) && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--bg)]">
                <input
                  value={submitNote}
                  onChange={(e) => setSubmitNote(e.target.value)}
                  placeholder="Optional note for reviewer (what changed, inspiration)..."
                  className="flex-1 h-9 rounded-lg bg-[var(--bg)] px-3 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
                <button
                  type="button"
                  disabled={busy || audit.fails > 0}
                  onClick={() => void handleSubmitForReview()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-lg bg-[var(--main)] text-[var(--bg)] text-xs font-medium disabled:opacity-45 cursor-pointer transition-opacity shrink-0"
                >
                  <Send size={13} />
                  <span>
                    {selectedTheme.status === "changes_requested" ? "Resubmit changes" : "Submit for review"}
                  </span>
                </button>
              </div>
            )}
          </section>

          {/* Contrast Audit */}
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[var(--text)]">Readability & contrast check</h2>
              <span
                className={`text-xs tabular-nums ${
                  audit.fails > 0 ? "text-[var(--error)]" : "text-[var(--main)]"
                }`}
              >
                {audit.score}% score / {audit.passes} pass / {audit.warns} warn / {audit.fails} fail
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {audit.checks.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFocusedToken(c.fgKey)}
                  title={`Click to edit ${c.fgKey}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg)] hover:bg-[var(--sub-alt)]/40 text-xs text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded shrink-0 border border-white/10"
                      style={{ backgroundColor: c.fg, boxShadow: `inset 0 0 0 2px ${c.bg}` }}
                    />
                    <span className="truncate text-[var(--sub)]">{c.label}</span>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 font-medium ${
                      c.level === "fail"
                        ? "text-[var(--error)]"
                        : c.level === "warn"
                        ? "text-[var(--sub)]"
                        : "text-[var(--main)]"
                    }`}
                  >
                    {c.ratio.toFixed(1)} {c.level}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 16 Color Token Pickers */}
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-6">
            {TOKEN_GROUPS.map((group) => {
              const tokens = THEME_COLOR_TOKENS.filter((t) => t.group === group.id);
              return (
                <div key={group.id} className="flex flex-col gap-3">
                  <h3 className="text-xs font-medium text-[var(--sub)]">{group.label}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {tokens.map((tok) => {
                      const flagged = flaggedSet.has(tok.key);
                      const focused = focusedToken === tok.key;
                      return (
                        <div
                          key={tok.key}
                          id={`token-${tok.key}`}
                          className={`rounded-lg bg-[var(--bg)] p-2.5 flex flex-col gap-1.5 border transition-colors ${
                            flagged
                              ? "border-[var(--error)]/70"
                              : focused
                              ? "border-[var(--main)]"
                              : "border-transparent"
                          } ${!editable ? "opacity-75 pointer-events-none" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-[var(--sub)]">{tok.key}</span>
                            {flagged && (
                              <span className="text-[10px] text-[var(--error)] font-medium">needs change</span>
                            )}
                          </div>
                          <CustomColorPicker
                            label={tok.label}
                            value={colors[tok.key]}
                            draftValue={hexDrafts[tok.key]}
                            onChange={(val) => handleColorChange(tok.key, val)}
                          />
                          <p className="text-[10px] text-[var(--sub)] leading-snug">{tok.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        </div>

        {/* Right: Sticky Live Preview + Review Thread */}
        <div className="flex flex-col gap-5 xl:sticky xl:top-6">
          <TokenPreviewCard
            colors={colors}
            name={name}
            creatorLabel={creatorLabel || user.username}
            tab={previewTab}
            onTabChange={setPreviewTab}
            selectedToken={activeQuickToken}
            onPickToken={handlePickPreviewToken}
          />

          {/* Selected Element & Smart Suggestions */}
          <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[var(--text)]">
                    {activeQuickMeta.label}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--sub)]">
                    {activeQuickMeta.key}
                  </span>
                  {activeQuickRatio !== null && (
                    <span
                      className={`text-[11px] tabular-nums ${
                        activeQuickRatio >= 4.5
                          ? "text-[var(--main)]"
                          : activeQuickRatio >= 3
                          ? "text-[var(--sub)]"
                          : "text-[var(--error)]"
                      }`}
                    >
                      {activeQuickRatio}:1
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--sub)] mt-0.5 leading-snug">
                  {activeQuickMeta.description}
                </p>
              </div>
              <span className="text-[10px] text-[var(--sub)] shrink-0">
                click preview
              </span>
            </div>

            <div className={!editable ? "opacity-70 pointer-events-none" : ""}>
              <CustomColorPicker
                label={activeQuickMeta.label}
                value={colors[activeQuickToken]}
                draftValue={hexDrafts[activeQuickToken]}
                onChange={(val) => handleColorChange(activeQuickToken, val)}
              />
            </div>

            <div className={`flex flex-col gap-1.5 ${!editable ? "opacity-70 pointer-events-none" : ""}`}>
              <span className="text-[11px] text-[var(--sub)]">Suggested colors</span>
              <div className="grid grid-cols-2 gap-1.5">
                {activeQuickSuggestions.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => handleColorChange(activeQuickToken, s.hex)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] hover:bg-[var(--sub-alt)]/50 text-left cursor-pointer transition-colors"
                  >
                    <span
                      className="w-4 h-4 rounded shrink-0 border border-white/15"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] text-[var(--text)] truncate leading-tight">
                        {s.label}
                      </span>
                      <span className="block text-[10px] font-mono text-[var(--sub)] tabular-nums leading-tight">
                        {s.ratio !== undefined ? `${s.ratio}:1` : s.hex}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {selectedTheme?.status === "published" && (
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--main)]/35 p-4 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[var(--main)]">
                <Check size={14} />
                <span>Live in Settings & Command Palette</span>
              </div>
              <Link
                href="/settings#theme"
                className="inline-flex items-center gap-1 text-[var(--text)] hover:text-[var(--main)]"
              >
                <span>view</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          )}

          {selectedTheme && !isCreating && (
            <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text)]">
                <MessageSquare size={14} className="text-[var(--sub)]" />
                <span>Review history</span>
              </div>
              <div className="flex flex-col gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                {reviews.length === 0 && (
                  <p className="text-xs text-[var(--sub)]">No review messages yet.</p>
                )}
                {reviews.map((rv) => (
                  <div
                    key={rv.id}
                    className={`rounded-lg p-3 text-xs flex flex-col gap-1.5 ${
                      rv.authorRole === "admin"
                        ? "bg-[var(--bg)] border border-[var(--main)]/30"
                        : "bg-[var(--bg)]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sub)]">
                      <span>
                        <strong className="font-medium text-[var(--text)]">
                          {rv.authorUsername || rv.authorRole}
                        </strong>{" "}
                        {rv.action.replace(/_/g, " ")}
                      </span>
                      <LocalDate iso={rv.createdAt} format="datetime" />
                    </div>
                    {rv.message && <p className="text-[var(--text)] leading-relaxed">{rv.message}</p>}
                    {rv.flaggedTokens.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {rv.flaggedTokens.map((tok) => (
                          <span
                            key={tok}
                            className="px-1.5 py-0.5 rounded bg-[var(--bg-alt)] font-mono text-[10px] text-[var(--error)]"
                          >
                            {tok}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-2 border-t border-[var(--bg)]">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleComment();
                    }
                  }}
                  placeholder="Reply to reviewer..."
                  className="flex-1 h-8 rounded-lg bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                />
                <button
                  type="button"
                  disabled={busy || !commentText.trim()}
                  onClick={() => void handleComment()}
                  className="px-3 h-8 rounded-lg bg-[var(--bg)] text-xs text-[var(--text)] hover:text-[var(--main)] disabled:opacity-45 cursor-pointer"
                >
                  Send
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete theme draft?"
        description={`This permanently removes "${selectedTheme?.name || name}" and its review history.`}
        confirmLabel="Delete theme"
        danger
        loading={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
      <FloatingToast toast={notice} onDismiss={() => setNotice(null)} />
    </div>
  );
}
