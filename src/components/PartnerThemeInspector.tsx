"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  Code2,
  Crosshair,
  Maximize2,
  Minimize2,
  MousePointer,
  Palette,
  Save,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { CustomColorPicker } from "./ui/CustomColorPicker";
import {
  deriveSyntaxFromCore,
  ensureContrastHex,
  getContrastRatio,
  normalizePartnerSlug,
  PALETTE_MOODS,
  suggestHarmoniousPalette,
  suggestTokenColors,
  THEME_COLOR_TOKEN_KEYS,
  THEME_COLOR_TOKENS,
  type PaletteMoodId,
} from "@/lib/partnerThemes";
import { safeJson } from "@/lib/http";
import type { PartnerThemeColors, PartnerThemeTokenKey } from "@/lib/types";

const SURFACE_TOKENS = new Set<PartnerThemeTokenKey>(["bg", "bgAlt", "subAlt", "errorExtra"]);
const SVG_TAGS = new Set(["svg", "path", "circle", "rect", "line", "polyline", "polygon", "g", "ellipse"]);

const TOKEN_GROUPS: Array<{ id: "surface" | "brand" | "text" | "syntax"; label: string }> = [
  { id: "surface", label: "Surfaces" },
  { id: "brand", label: "Brand & Status" },
  { id: "text", label: "Text" },
  { id: "syntax", label: "Syntax" },
];

const QUICK_ROUTES = [
  { href: "/", label: "Test" },
  { href: "/leaderboard", label: "Board" },
  { href: "/profile", label: "Profile" },
  { href: "/settings", label: "Settings" },
  { href: "/about", label: "About" },
] as const;

function parseCssColorToRgb(raw: string): [number, number, number] | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "transparent" || trimmed === "none") return null;
  const hexMatch = /^#([0-9a-f]{6})$/.exec(trimmed);
  if (hexMatch) {
    const h = hexMatch[1]!;
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  const rgbMatch = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/.exec(trimmed);
  if (!rgbMatch) return null;
  const alpha = rgbMatch[4] !== undefined ? parseFloat(rgbMatch[4]) : 1;
  if (Number.isNaN(alpha) || alpha < 0.08) return null;
  return [
    Math.round(parseFloat(rgbMatch[1]!)),
    Math.round(parseFloat(rgbMatch[2]!)),
    Math.round(parseFloat(rgbMatch[3]!)),
  ];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [0, 0, 0];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function colorDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
}

function closestTokenForRgb(
  rgb: [number, number, number],
  colors: PartnerThemeColors,
  candidates: PartnerThemeTokenKey[]
): { key: PartnerThemeTokenKey; dist: number } {
  let bestKey: PartnerThemeTokenKey = candidates[0] ?? "bg";
  let bestDist = Infinity;
  for (const key of candidates) {
    const dist = colorDistSq(rgb, hexToRgb(colors[key]));
    if (dist < bestDist) {
      bestDist = dist;
      bestKey = key;
    }
  }
  return { key: bestKey, dist: bestDist };
}

function normalizePickTarget(raw: HTMLElement): HTMLElement {
  let el: HTMLElement | null = raw;
  while (el && SVG_TAGS.has(el.tagName.toLowerCase())) {
    el = el.parentElement;
  }
  return el ?? raw;
}

function detectElementToken(rawEl: HTMLElement, colors: PartnerThemeColors): PartnerThemeTokenKey {
  const el = normalizePickTarget(rawEl);

  const directTag = el.getAttribute("data-tc-token") as PartnerThemeTokenKey | null;
  if (directTag && THEME_COLOR_TOKEN_KEYS.has(directTag)) {
    return directTag;
  }

  const selfTag = el.getAttribute("data-tc-token-self") as PartnerThemeTokenKey | null;
  if (selfTag && THEME_COLOR_TOKEN_KEYS.has(selfTag)) {
    return selfTag;
  }

  const cs = window.getComputedStyle(el);
  const bgRgb = parseCssColorToRgb(cs.backgroundColor);
  const fgRgb = parseCssColorToRgb(cs.color);
  const borderWidth = parseFloat(cs.borderTopWidth) || 0;
  const borderRgb = borderWidth > 0 ? parseCssColorToRgb(cs.borderTopColor) : null;

  const isLeafText =
    el.children.length <= 1 &&
    Boolean(el.textContent && el.textContent.trim().length > 0);
  const tag = el.tagName.toLowerCase();
  const isInteractive = tag === "button" || tag === "a" || tag === "input" || tag === "textarea";

  const fgCandidates: PartnerThemeTokenKey[] = [
    "main",
    "text",
    "sub",
    "error",
    "caret",
    "synKw",
    "synType",
    "synFn",
    "synStr",
    "synNum",
    "synCmt",
    "synOp",
  ];
  const bgCandidates: PartnerThemeTokenKey[] = ["bg", "bgAlt", "subAlt", "main", "error", "errorExtra"];
  const borderCandidates: PartnerThemeTokenKey[] = ["subAlt", "main", "error", "bgAlt"];

  if (isInteractive && bgRgb) {
    const match = closestTokenForRgb(bgRgb, colors, bgCandidates);
    if (match.dist < 1400) return match.key;
  }

  if (isLeafText && fgRgb && !bgRgb) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2000) return match.key;
  }

  const ancestorTagged = el.closest("[data-tc-token]") as HTMLElement | null;
  const ancestorVal = ancestorTagged?.getAttribute("data-tc-token") as PartnerThemeTokenKey | null;
  if (ancestorVal && THEME_COLOR_TOKEN_KEYS.has(ancestorVal) && !bgRgb) {
    return ancestorVal;
  }

  if (bgRgb) {
    const match = closestTokenForRgb(bgRgb, colors, bgCandidates);
    if (match.dist < 1800) return match.key;
  }

  if (fgRgb && isLeafText) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2400) return match.key;
  }

  if (borderRgb) {
    const match = closestTokenForRgb(borderRgb, colors, borderCandidates);
    if (match.dist < 2000) return match.key;
  }

  if (ancestorVal && THEME_COLOR_TOKEN_KEYS.has(ancestorVal)) {
    return ancestorVal;
  }

  if (fgRgb) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2800) return match.key;
  }

  return "bg";
}

function getMinContrast(token: PartnerThemeTokenKey): number {
  if (token === "sub" || token === "synCmt") return 3.0;
  return 4.5;
}

export function PartnerThemeInspector() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    partnerLiveEditor,
    updatePartnerLiveColors,
    updatePartnerLiveMeta,
    undoPartnerLiveColors,
    stopPartnerLiveEditor,
    refreshAuth,
  } = useApp();

  const isStudioRoute = pathname?.startsWith("/theme-studio") ?? false;
  const isHomeRoute = pathname === "/";

  const [inspectMode, setInspectMode] = useState(!isStudioRoute);
  const [collapsed, setCollapsed] = useState(isStudioRoute);
  const [selectedToken, setSelectedToken] = useState<PartnerThemeTokenKey>("main");
  const [hexDraft, setHexDraft] = useState("");
  const [bottomTab, setBottomTab] = useState<"tokens" | "palettes">("tokens");
  const [hoverRect, setHoverRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    token: PartnerThemeTokenKey;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved" | "error">("idle");
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setInspectMode(!isStudioRoute);
    setCollapsed(isStudioRoute);
    setHoverRect(null);
  }, [isStudioRoute]);

  useEffect(() => {
    setHoverRect(null);
  }, [pathname]);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

  const hasAccess = Boolean(
    partnerLiveEditor?.active && user && (user.isPartner || user.role === "admin")
  );
  const colors = partnerLiveEditor?.colors ?? null;

  useEffect(() => {
    if (colors) {
      setHexDraft(colors[selectedToken]);
    }
  }, [colors, selectedToken]);

  useEffect(() => {
    if (!hasAccess || !colors) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (inspectMode) {
        e.preventDefault();
        e.stopPropagation();
        setInspectMode(false);
        setHoverRect(null);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [colors, hasAccess, inspectMode]);

  useEffect(() => {
    if (!hasAccess || !inspectMode || !colors) {
      setHoverRect(null);
      return;
    }

    const onMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest("[data-tc-inspector='true']")) {
        setHoverRect(null);
        return;
      }
      const normalized = normalizePickTarget(target);
      const rect = normalized.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        setHoverRect(null);
        return;
      }
      const token = detectElementToken(normalized, colors);
      setHoverRect({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        token,
      });
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest("[data-tc-inspector='true']")) return;
      e.preventDefault();
      e.stopPropagation();
      const token = detectElementToken(target, colors);
      setSelectedToken(token);
      setHexDraft(colors[token]);
      setCollapsed(false);
      setBottomTab("tokens");
    };

    const onScroll = () => setHoverRect(null);

    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [colors, hasAccess, inspectMode]);

  const activeTokenMeta = useMemo(
    () => THEME_COLOR_TOKENS.find((t) => t.key === selectedToken) ?? THEME_COLOR_TOKENS[0]!,
    [selectedToken]
  );

  const suggestions = useMemo(() => {
    if (!colors) return [];
    return suggestTokenColors(selectedToken, colors);
  }, [colors, selectedToken]);

  const activeContrast = useMemo(() => {
    if (!colors || SURFACE_TOKENS.has(selectedToken)) return null;
    return Number(getContrastRatio(colors[selectedToken], colors.bg).toFixed(1));
  }, [colors, selectedToken]);

  const minContrast = getMinContrast(selectedToken);
  const contrastNeedsFix = activeContrast !== null && activeContrast < minContrast;
  const contrastLabel =
    activeContrast === null
      ? null
      : activeContrast >= 7.0
      ? "AAA"
      : activeContrast >= minContrast
      ? "AA"
      : "Low";

  const pushUndoSnapshot = useCallback(() => {
    if (!colors) return;
    updatePartnerLiveColors(colors, true);
  }, [colors, updatePartnerLiveColors]);

  const applyTokenColor = useCallback(
    (token: PartnerThemeTokenKey, raw: string, pushHistory: boolean) => {
      if (!colors) return;
      setHexDraft(raw);
      if (/^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
        updatePartnerLiveColors({ ...colors, [token]: raw.trim().toLowerCase() }, pushHistory);
      }
    },
    [colors, updatePartnerLiveColors]
  );

  const handleFixContrast = () => {
    if (!colors || !contrastNeedsFix) return;
    const fixed = ensureContrastHex(colors[selectedToken], colors.bg, minContrast);
    updatePartnerLiveColors({ ...colors, [selectedToken]: fixed }, true);
    setHexDraft(fixed);
  };

  const handleApplyMood = (moodId: PaletteMoodId) => {
    const next = suggestHarmoniousPalette(moodId);
    updatePartnerLiveColors(next, true);
    setHexDraft(next[selectedToken]);
  };

  const handleAutoBalanceSyntax = () => {
    if (!colors) return;
    const derived = deriveSyntaxFromCore(colors);
    const next = { ...colors, ...derived };
    updatePartnerLiveColors(next, true);
    setHexDraft(next[selectedToken]);
  };

  const handleSave = async () => {
    if (!partnerLiveEditor) return;
    setSaving(true);
    setSaveFeedback("idle");
    const cleanName = partnerLiveEditor.name.trim() || "untitled theme";
    const cleanSlug = normalizePartnerSlug(partnerLiveEditor.slug || cleanName) || "partner-theme";
    try {
      const payload = {
        action: "save",
        name: cleanName,
        slug: cleanSlug,
        creatorLabel: (partnerLiveEditor.creatorLabel || user?.username || "").trim(),
        creatorUrl: partnerLiveEditor.creatorUrl.trim(),
        description: partnerLiveEditor.description.trim(),
        colors: partnerLiveEditor.colors,
      };
      const res = partnerLiveEditor.themeId
        ? await fetch(
            `/api/partner-themes/${encodeURIComponent(partnerLiveEditor.themeId)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }
          )
        : await fetch("/api/partner-themes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      const data = await safeJson<{
        theme?: { id?: string; slug?: string; name?: string; status?: string };
      } | null>(res, null);
      if (!res.ok) {
        setSaveFeedback("error");
      } else {
        setSaveFeedback("saved");
        if (data?.theme?.id) {
          updatePartnerLiveMeta({
            themeId: data.theme.id,
            slug: data.theme.slug || cleanSlug,
            name: data.theme.name || cleanName,
          });
        }
        if (data?.theme?.status === "published") void refreshAuth();
      }
    } catch {
      setSaveFeedback("error");
    } finally {
      setSaving(false);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => setSaveFeedback("idle"), 2400);
    }
  };

  if (!hasAccess || !partnerLiveEditor || !colors) return null;

  const hoverMeta = hoverRect
    ? THEME_COLOR_TOKENS.find((t) => t.key === hoverRect.token)
    : null;

  return (
    <>
      {/* High-visibility hover highlight overlay */}
      {inspectMode && hoverRect && (
        <div
          data-tc-inspector="true"
          className="pointer-events-none fixed z-[85] rounded-[4px]"
          style={{
            left: hoverRect.left,
            top: hoverRect.top,
            width: hoverRect.width,
            height: hoverRect.height,
            border: "2px dashed #ffffff",
            outline: "1px solid rgba(20, 21, 25, 0.9)",
          }}
        >
          {hoverMeta && (
            <span
              className="absolute left-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#141519] border border-[#2c2f38] text-[#f3f4f6] text-[10px] font-mono leading-none whitespace-nowrap"
              style={{
                top: hoverRect.top > 26 ? -22 : 2,
              }}
            >
              <span
                className="w-2 h-2 rounded-full border border-white/25 shrink-0"
                style={{ backgroundColor: colors[hoverMeta.key] }}
              />
              <span>{hoverMeta.label} · click to edit</span>
            </span>
          )}
        </div>
      )}

      {/* Collapsed corner pill */}
      {collapsed ? (
        <div
          data-tc-inspector="true"
          className="fixed bottom-4 right-4 z-[95] flex items-center gap-1.5 rounded-xl bg-[#141519] border border-[#2c2f38] px-2.5 py-2 text-[#f3f4f6]"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
            style={{ backgroundColor: colors.main }}
          />
          <span className="text-xs font-medium max-w-[120px] truncate">
            {partnerLiveEditor.name || "untitled"}
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg bg-[#1c1e24] hover:bg-[#262932] text-xs text-[#f3f4f6] cursor-pointer transition-colors"
          >
            <Maximize2 size={12} />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={stopPartnerLiveEditor}
            aria-label="Exit live theme editor"
            title="Exit live theme editor"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#9ca3af] hover:text-[#f87171] cursor-pointer transition-colors"
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        /* Fixed neutral dark right-hand Studio side panel */
        <aside
          data-tc-inspector="true"
          aria-label="Live partner theme creator"
          className="fixed top-4 right-4 bottom-4 z-[95] w-[316px] max-w-[calc(100vw-24px)] rounded-xl bg-[#141519] border border-[#2c2f38] text-[#f3f4f6] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="flex flex-col gap-2 px-3 pt-3 pb-2.5 border-b border-[#2c2f38]">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                style={{ backgroundColor: colors.main }}
              />
              <input
                type="text"
                value={partnerLiveEditor.name}
                onChange={(e) => {
                  const val = e.target.value.slice(0, 40);
                  updatePartnerLiveMeta({
                    name: val,
                    slug: partnerLiveEditor.themeId
                      ? partnerLiveEditor.slug
                      : normalizePartnerSlug(val) || "partner-theme",
                  });
                }}
                aria-label="Theme name"
                placeholder="Theme name"
                className="flex-1 min-w-0 bg-[#1c1e24] border border-[#2c2f38] focus:border-[#f3f4f6] rounded-md px-2 h-7 text-xs font-medium text-[#f3f4f6] outline-none no-focus-ring"
              />
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                title="Collapse panel"
                aria-label="Collapse panel"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#1c1e24] hover:bg-[#262932] text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer transition-colors shrink-0"
              >
                <Minimize2 size={12} />
              </button>
              <button
                type="button"
                onClick={stopPartnerLiveEditor}
                title="Exit live editor"
                aria-label="Exit live editor"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#9ca3af] hover:text-[#f87171] cursor-pointer transition-colors shrink-0"
              >
                <X size={13} />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={partnerLiveEditor.history.length === 0}
                onClick={undoPartnerLiveColors}
                title="Undo last color change"
                className="inline-flex items-center justify-center gap-1 px-2 h-7 rounded-md bg-[#1c1e24] hover:bg-[#262932] text-[11px] text-[#f3f4f6] disabled:opacity-35 cursor-pointer transition-colors"
              >
                <Undo2 size={12} />
                <span>Undo</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  saveFeedback === "error"
                    ? "bg-[#3f1d22] text-[#fca5a5] border border-[#7f1d1d]"
                    : saveFeedback === "saved"
                    ? "bg-[#1a3326] text-[#86efac] border border-[#166534]"
                    : "bg-[#f3f4f6] text-[#141519] hover:bg-white"
                }`}
              >
                {saveFeedback === "saved" ? <Check size={12} /> : <Save size={12} />}
                <span>
                  {saving
                    ? "Saving..."
                    : saveFeedback === "saved"
                    ? "Saved"
                    : saveFeedback === "error"
                    ? "Save failed"
                    : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/theme-studio")}
                className="inline-flex items-center justify-center gap-1 px-2 h-7 rounded-md bg-[#1c1e24] hover:bg-[#262932] text-[11px] text-[#f3f4f6] cursor-pointer transition-colors"
              >
                <Palette size={12} />
                <span>Studio</span>
              </button>
            </div>
          </div>

          {/* Mode & Route switcher */}
          <div className="flex flex-col gap-2 px-3 py-2.5 border-b border-[#2c2f38]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setInspectMode(true);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  inspectMode
                    ? "bg-[#f3f4f6] text-[#141519]"
                    : "bg-[#1c1e24] text-[#9ca3af] hover:text-[#f3f4f6]"
                }`}
              >
                <Crosshair size={12} />
                <span>Pick element</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInspectMode(false);
                  setHoverRect(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  !inspectMode
                    ? "bg-[#f3f4f6] text-[#141519]"
                    : "bg-[#1c1e24] text-[#9ca3af] hover:text-[#f3f4f6]"
                }`}
              >
                <MousePointer size={12} />
                <span>Browse / Type</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {QUICK_ROUTES.map((r) => {
                const active = pathname === r.href;
                return (
                  <button
                    key={r.href}
                    type="button"
                    onClick={() => router.push(r.href)}
                    className={`flex-1 h-6 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                      active
                        ? "bg-[#262932] text-[#f3f4f6] border border-[#3f4452]"
                        : "bg-[#1c1e24] text-[#9ca3af] hover:text-[#f3f4f6] border border-transparent"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            {isHomeRoute && (
              <button
                type="button"
                onClick={() =>
                  updatePartnerLiveMeta({ showSampleCode: !partnerLiveEditor.showSampleCode })
                }
                className={`inline-flex items-center justify-between px-2.5 h-7 rounded-md text-[11px] cursor-pointer transition-colors border ${
                  partnerLiveEditor.showSampleCode
                    ? "bg-[#1c1e24] text-[#f3f4f6] border-[#3f4452]"
                    : "bg-[#1c1e24]/60 text-[#9ca3af] border-transparent hover:text-[#f3f4f6]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Code2 size={12} />
                  <span>Sample code preview</span>
                </span>
                <span className="text-[10px] font-mono">
                  {partnerLiveEditor.showSampleCode ? "on" : "off"}
                </span>
              </button>
            )}
          </div>

          {/* Always-visible Active Token Color Picker */}
          <div className="flex flex-col gap-2.5 px-3 py-3 border-b border-[#2c2f38]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-xs font-medium text-[#f3f4f6] truncate">
                  {activeTokenMeta.label}
                </span>
                <span className="text-[10px] font-mono text-[#9ca3af]">
                  {activeTokenMeta.key}
                </span>
              </div>
              {activeContrast !== null && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      contrastNeedsFix
                        ? "bg-[#3f1d22] text-[#fca5a5]"
                        : "bg-[#1a3326] text-[#86efac]"
                    }`}
                  >
                    {activeContrast}:1 {contrastLabel}
                  </span>
                  {contrastNeedsFix && (
                    <button
                      type="button"
                      onClick={handleFixContrast}
                      className="px-1.5 py-0.5 rounded bg-[#f3f4f6] text-[#141519] text-[10px] font-medium cursor-pointer hover:bg-white"
                    >
                      Fix
                    </button>
                  )}
                </div>
              )}
            </div>

            <CustomColorPicker
              inline
              studioTone
              label={activeTokenMeta.label}
              value={colors[selectedToken]}
              draftValue={hexDraft}
              onDragStart={pushUndoSnapshot}
              onChange={(val) => applyTokenColor(selectedToken, val, false)}
            />

            <div className="grid grid-cols-3 gap-1">
              {suggestions.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  onClick={() => applyTokenColor(selectedToken, s.hex, true)}
                  title={`${s.label} (${s.note})`}
                  className="flex items-center gap-1.5 px-1.5 py-1 rounded-md bg-[#1c1e24] hover:bg-[#262932] border border-[#2c2f38] text-left cursor-pointer transition-colors"
                >
                  <span
                    className="w-3.5 h-3.5 rounded shrink-0 border border-white/15"
                    style={{ backgroundColor: s.hex }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[9px] text-[#f3f4f6] truncate leading-tight">
                      {s.label}
                    </span>
                    <span className="block text-[9px] font-mono text-[#9ca3af] tabular-nums leading-tight">
                      {s.ratio !== undefined ? `${s.ratio}:1` : s.hex}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Tabbed Section */}
          <div className="flex items-center gap-1 px-3 pt-2.5 pb-1.5">
            <button
              type="button"
              onClick={() => setBottomTab("tokens")}
              className={`flex-1 h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                bottomTab === "tokens"
                  ? "bg-[#262932] text-[#f3f4f6]"
                  : "text-[#9ca3af] hover:text-[#f3f4f6]"
              }`}
            >
              Colors (16)
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("palettes")}
              className={`flex-1 h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                bottomTab === "palettes"
                  ? "bg-[#262932] text-[#f3f4f6]"
                  : "text-[#9ca3af] hover:text-[#f3f4f6]"
              }`}
            >
              Palettes
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3 flex flex-col gap-3">
            {bottomTab === "tokens" ? (
              TOKEN_GROUPS.map((group) => {
                const items = THEME_COLOR_TOKENS.filter((t) => t.group === group.id);
                return (
                  <div key={group.id} className="flex flex-col gap-1">
                    <span className="text-[10px] font-medium text-[#9ca3af] px-1">
                      {group.label}
                    </span>
                    {items.map((tok) => {
                      const active = tok.key === selectedToken;
                      return (
                        <button
                          key={tok.key}
                          type="button"
                          onClick={() => {
                            setSelectedToken(tok.key);
                            setHexDraft(colors[tok.key]);
                          }}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-left cursor-pointer transition-colors border ${
                            active
                              ? "bg-[#262932] border-[#4b5563] text-[#f3f4f6]"
                              : "bg-[#1c1e24]/70 border-transparent text-[#d1d5db] hover:bg-[#1c1e24]"
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded shrink-0 border border-white/15"
                            style={{ backgroundColor: colors[tok.key] }}
                          />
                          <span className="flex-1 min-w-0 text-[11px] truncate">
                            {tok.label}
                          </span>
                          <span className="text-[10px] font-mono text-[#9ca3af] tabular-nums shrink-0">
                            {colors[tok.key]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleAutoBalanceSyntax}
                  className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md bg-[#1c1e24] hover:bg-[#262932] border border-[#2c2f38] text-[11px] font-medium text-[#f3f4f6] cursor-pointer transition-colors"
                >
                  <Sparkles size={12} />
                  <span>Auto-balance syntax</span>
                </button>
                {PALETTE_MOODS.map((mood) => {
                  const p = suggestHarmoniousPalette(mood.id);
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => handleApplyMood(mood.id)}
                      className="flex flex-col gap-1.5 p-2 rounded-lg bg-[#1c1e24] hover:bg-[#262932] border border-[#2c2f38] text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#f3f4f6]">
                          {mood.label}
                        </span>
                        <span className="flex items-center gap-0.5 shrink-0">
                          {[p.bg, p.bgAlt, p.main, p.synType, p.text].map((hex, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-sm border border-white/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#9ca3af] leading-snug">
                        {mood.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
