"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  Crosshair,
  Palette,
  Save,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { CustomColorPicker } from "./ui/CustomColorPicker";
import {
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

function detectElementToken(el: HTMLElement, colors: PartnerThemeColors): PartnerThemeTokenKey {
  const tagged = el.closest("[data-tc-token]") as HTMLElement | null;
  const tagVal = tagged?.getAttribute("data-tc-token") as PartnerThemeTokenKey | null;
  if (tagVal && THEME_COLOR_TOKEN_KEYS.has(tagVal)) {
    return tagVal;
  }

  const cs = window.getComputedStyle(el);
  const bgRgb = parseCssColorToRgb(cs.backgroundColor);
  const fgRgb = parseCssColorToRgb(cs.color);
  const borderWidth = parseFloat(cs.borderTopWidth) || 0;
  const borderRgb = borderWidth > 0 ? parseCssColorToRgb(cs.borderTopColor) : null;

  const isLeafText =
    el.children.length <= 1 &&
    Boolean(el.textContent && el.textContent.trim().length > 0);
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

  if (isLeafText && fgRgb && !bgRgb) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2200) return match.key;
  }

  const tag = el.tagName.toLowerCase();
  if ((tag === "button" || tag === "a" || tag === "input" || tag === "textarea") && bgRgb) {
    const match = closestTokenForRgb(bgRgb, colors, bgCandidates);
    if (match.dist < 2200) return match.key;
  }

  if (bgRgb) {
    const match = closestTokenForRgb(bgRgb, colors, bgCandidates);
    if (match.dist < 1800) return match.key;
  }

  if (fgRgb && isLeafText) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2600) return match.key;
  }

  if (borderRgb) {
    const match = closestTokenForRgb(borderRgb, colors, borderCandidates);
    if (match.dist < 2200) return match.key;
  }

  if (fgRgb) {
    const match = closestTokenForRgb(fgRgb, colors, fgCandidates);
    if (match.dist < 2800) return match.key;
  }

  return "bg";
}

function clampPopoverPos(clickX: number, clickY: number): { left: number; top: number } {
  const width = 296;
  const height = 430;
  const pad = 12;
  let left = clickX + 14;
  if (left + width > window.innerWidth - pad) {
    left = clickX - width - 14;
  }
  left = Math.max(pad, Math.min(left, window.innerWidth - width - pad));

  let top = clickY - 40;
  if (top + height > window.innerHeight - 76) {
    top = window.innerHeight - height - 76;
  }
  top = Math.max(pad, top);
  return { left, top };
}

export function PartnerThemeInspector() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    partnerLiveEditor,
    updatePartnerLiveColors,
    undoPartnerLiveColors,
    stopPartnerLiveEditor,
    refreshAuth,
  } = useApp();

  const isStudioRoute = pathname?.startsWith("/theme-studio") ?? false;
  const [inspectMode, setInspectMode] = useState(!isStudioRoute);
  const [hoverRect, setHoverRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    token: PartnerThemeTokenKey;
  } | null>(null);
  const [popover, setPopover] = useState<{
    token: PartnerThemeTokenKey;
    left: number;
    top: number;
  } | null>(null);
  const [hexDraft, setHexDraft] = useState("");
  const [moodMenuOpen, setMoodMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved" | "error">("idle");
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setInspectMode(!isStudioRoute);
    setHoverRect(null);
    setPopover(null);
    setMoodMenuOpen(false);
  }, [isStudioRoute, pathname]);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

  const hasAccess = Boolean(
    partnerLiveEditor?.active && user && (user.isPartner || user.role === "admin")
  );
  const colors = partnerLiveEditor?.colors ?? null;

  useEffect(() => {
    if (popover && colors) {
      setHexDraft(colors[popover.token]);
    }
  }, [popover?.token, colors, popover]);

  useEffect(() => {
    if (!hasAccess || !colors) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (moodMenuOpen) {
        e.preventDefault();
        e.stopPropagation();
        setMoodMenuOpen(false);
        return;
      }
      if (popover) {
        e.preventDefault();
        e.stopPropagation();
        setPopover(null);
        return;
      }
      if (inspectMode) {
        e.preventDefault();
        e.stopPropagation();
        setInspectMode(false);
        setHoverRect(null);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [colors, hasAccess, inspectMode, moodMenuOpen, popover]);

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
      const rect = target.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        setHoverRect(null);
        return;
      }
      const token = detectElementToken(target, colors);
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
      const pos = clampPopoverPos(e.clientX, e.clientY);
      setMoodMenuOpen(false);
      setPopover({ token, left: pos.left, top: pos.top });
      setHexDraft(colors[token]);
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
    () => (popover ? THEME_COLOR_TOKENS.find((t) => t.key === popover.token) ?? null : null),
    [popover]
  );

  const suggestions = useMemo(() => {
    if (!popover || !colors) return [];
    return suggestTokenColors(popover.token, colors);
  }, [colors, popover]);

  const activeContrast = useMemo(() => {
    if (!popover || !colors || SURFACE_TOKENS.has(popover.token)) return null;
    return Number(getContrastRatio(colors[popover.token], colors.bg).toFixed(1));
  }, [colors, popover]);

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

  const handleApplyMood = (moodId: PaletteMoodId) => {
    const next = suggestHarmoniousPalette(moodId);
    updatePartnerLiveColors(next, true);
    if (popover) setHexDraft(next[popover.token]);
    setMoodMenuOpen(false);
  };

  const handleSave = async () => {
    if (!partnerLiveEditor) return;
    if (!partnerLiveEditor.themeId) {
      router.push("/theme-studio");
      return;
    }
    setSaving(true);
    setSaveFeedback("idle");
    try {
      const res = await fetch(
        `/api/partner-themes/${encodeURIComponent(partnerLiveEditor.themeId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save",
            name: partnerLiveEditor.name.trim(),
            slug: normalizePartnerSlug(partnerLiveEditor.slug || partnerLiveEditor.name),
            creatorLabel: partnerLiveEditor.creatorLabel.trim(),
            creatorUrl: partnerLiveEditor.creatorUrl.trim(),
            description: partnerLiveEditor.description.trim(),
            colors: partnerLiveEditor.colors,
          }),
        }
      );
      const data = await safeJson<{ theme?: { status?: string } } | null>(res, null);
      if (!res.ok) {
        setSaveFeedback("error");
      } else {
        setSaveFeedback("saved");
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
      {/* Hover highlight overlay */}
      {inspectMode && hoverRect && (
        <div
          data-tc-inspector="true"
          className="pointer-events-none fixed z-[85] rounded-[4px] border-2 border-dashed border-[var(--main)]"
          style={{
            left: hoverRect.left,
            top: hoverRect.top,
            width: hoverRect.width,
            height: hoverRect.height,
          }}
        >
          {hoverMeta && (
            <span
              className="absolute left-0 px-1.5 py-0.5 rounded bg-[var(--main)] text-[var(--bg)] text-[10px] font-mono leading-none whitespace-nowrap"
              style={{
                top: hoverRect.top > 24 ? -20 : 2,
              }}
            >
              {hoverMeta.label} · {hoverMeta.key}
            </span>
          )}
        </div>
      )}

      {/* Floating element color popover */}
      {popover && activeTokenMeta && (
        <div
          data-tc-inspector="true"
          role="dialog"
          aria-label={`Edit ${activeTokenMeta.label} color`}
          className="fixed z-[95] w-[296px] rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70 p-3.5 flex flex-col gap-3 tc-popover-in"
          style={{ left: popover.left, top: popover.top }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[var(--text)]">
                  {activeTokenMeta.label}
                </span>
                <span className="text-[10px] font-mono text-[var(--sub)]">
                  {activeTokenMeta.key}
                </span>
                {activeContrast !== null && (
                  <span
                    className={`text-[10px] tabular-nums ${
                      activeContrast >= 4.5
                        ? "text-[var(--main)]"
                        : activeContrast >= 3
                        ? "text-[var(--sub)]"
                        : "text-[var(--error)]"
                    }`}
                  >
                    {activeContrast}:1
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[var(--sub)] leading-snug mt-0.5">
                {activeTokenMeta.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPopover(null)}
              aria-label="Close color editor"
              className="p-1 rounded text-[var(--sub)] hover:text-[var(--text)] cursor-pointer shrink-0"
            >
              <X size={13} />
            </button>
          </div>

          {/* Quick token switcher for reaching hidden tokens (caret, error, syntax) */}
          <div className="flex flex-wrap gap-1">
            {THEME_COLOR_TOKENS.map((tok) => {
              const active = tok.key === popover.token;
              return (
                <button
                  key={tok.key}
                  type="button"
                  onClick={() => {
                    setPopover((prev) => (prev ? { ...prev, token: tok.key } : prev));
                    setHexDraft(colors[tok.key]);
                  }}
                  title={tok.description}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer border transition-colors ${
                    active
                      ? "bg-[var(--bg-alt)] text-[var(--main)] border-[var(--main)]"
                      : "bg-[var(--bg-alt)]/60 text-[var(--sub)] border-transparent hover:text-[var(--text)]"
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0 border border-white/15"
                    style={{ backgroundColor: colors[tok.key] }}
                  />
                  <span>{tok.key}</span>
                </button>
              );
            })}
          </div>

          <CustomColorPicker
            label={activeTokenMeta.label}
            value={colors[popover.token]}
            draftValue={hexDraft}
            onChange={(val) => applyTokenColor(popover.token, val, false)}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] text-[var(--sub)]">Smart suggestions</span>
            <div className="grid grid-cols-2 gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  onClick={() => applyTokenColor(popover.token, s.hex, true)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-alt)] hover:bg-[var(--sub-alt)]/60 text-left cursor-pointer transition-colors"
                >
                  <span
                    className="w-4 h-4 rounded shrink-0 border border-white/15"
                    style={{ backgroundColor: s.hex }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] text-[var(--text)] truncate leading-tight">
                      {s.label}
                    </span>
                    <span className="block text-[9px] font-mono text-[var(--sub)] tabular-nums leading-tight">
                      {s.ratio !== undefined ? `${s.ratio}:1` : s.hex}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Compact bottom floating dock */}
      <div
        data-tc-inspector="true"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] max-w-[calc(100vw-24px)]"
      >
        {moodMenuOpen && (
          <div className="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 w-[256px] rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70 p-2 flex flex-col gap-1 tc-popover-in">
            <div className="px-2 py-1 text-[10px] text-[var(--sub)]">
              Suggest full palette
            </div>
            {PALETTE_MOODS.map((mood) => {
              const p = suggestHarmoniousPalette(mood.id);
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => handleApplyMood(mood.id)}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-alt)] text-left cursor-pointer transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-xs text-[var(--text)] leading-tight">
                      {mood.label}
                    </span>
                    <span className="block text-[10px] text-[var(--sub)] truncate leading-tight">
                      {mood.description}
                    </span>
                  </span>
                  <span className="flex items-center gap-0.5 shrink-0">
                    {[p.bg, p.main, p.text].map((hex, i) => (
                      <span
                        key={i}
                        className="w-3 h-3 rounded-sm border border-white/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)]/70">
          <div className="hidden md:flex items-center gap-1.5 px-2 pr-2.5 border-r border-[var(--sub-alt)]/60 text-xs text-[var(--text)] max-w-[140px]">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: colors.main }}
            />
            <span className="truncate">{partnerLiveEditor.name || "untitled"}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setInspectMode((v) => !v);
              setHoverRect(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap ${
              inspectMode
                ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                : "bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)]"
            }`}
          >
            <Crosshair size={13} />
            <span>{inspectMode ? "Picking" : "Pick element"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMoodMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)] text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sparkles size={13} />
            <span>Suggest palette</span>
          </button>

          <button
            type="button"
            disabled={partnerLiveEditor.history.length === 0}
            onClick={undoPartnerLiveColors}
            title="Undo color change"
            aria-label="Undo color change"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)] disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Undo2 size={13} />
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs cursor-pointer transition-colors whitespace-nowrap ${
              saveFeedback === "error"
                ? "bg-[var(--error)]/15 text-[var(--error)]"
                : saveFeedback === "saved"
                ? "bg-[var(--main)]/15 text-[var(--main)]"
                : "bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)]"
            }`}
          >
            {saveFeedback === "saved" ? <Check size={13} /> : <Save size={13} />}
            <span>
              {saving
                ? "Saving"
                : saveFeedback === "saved"
                ? "Saved"
                : saveFeedback === "error"
                ? "Failed"
                : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => router.push("/theme-studio")}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[var(--bg-alt)] text-[var(--text)] hover:text-[var(--main)] text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Palette size={13} />
            <span>Studio</span>
          </button>

          <button
            type="button"
            onClick={stopPartnerLiveEditor}
            title="Exit live editor"
            aria-label="Exit live editor"
            className="inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--error)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <X size={13} />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>
    </>
  );
}
