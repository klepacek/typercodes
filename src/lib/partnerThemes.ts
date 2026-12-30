import type {
  PartnerThemeColors,
  PartnerThemeDTO,
  PartnerThemeStatus,
  PartnerThemeTokenKey,
  PublishedPartnerThemeDTO,
} from "./types";
import { isLightHex, sanitizeHexColor, type ThemeDefinition } from "./themes";

export const PARTNER_THEME_ID_PREFIX = "partner-";
export const MAX_THEMES_PER_PARTNER = 5;

export interface ThemeColorTokenMeta {
  key: PartnerThemeTokenKey;
  label: string;
  group: "surface" | "brand" | "text" | "syntax";
  description: string;
}

export const THEME_COLOR_TOKENS: ThemeColorTokenMeta[] = [
  { key: "bg", label: "background", group: "surface", description: "Primary page and editor canvas background" },
  { key: "bgAlt", label: "surface alt", group: "surface", description: "Cards, inputs, navbar panels, and modals" },
  { key: "subAlt", label: "subtle border", group: "surface", description: "Dividers, inactive tracks, and subtle fills" },
  { key: "main", label: "accent", group: "brand", description: "Primary brand highlight, active tabs, and buttons" },
  { key: "caret", label: "caret", group: "brand", description: "Typing cursor color inside the code arena" },
  { key: "error", label: "error", group: "brand", description: "Mistyped characters, destructive buttons, and alerts" },
  { key: "errorExtra", label: "error dim", group: "brand", description: "Extra mistyped character background / dim error" },
  { key: "text", label: "text", group: "text", description: "Typed correct code and primary readable copy" },
  { key: "sub", label: "muted text", group: "text", description: "Untyped code, secondary labels, and icons" },
  { key: "synKw", label: "keyword", group: "syntax", description: "Control flow, return, const, fn, import" },
  { key: "synType", label: "type", group: "syntax", description: "Interfaces, classes, generics, primitives" },
  { key: "synFn", label: "function", group: "syntax", description: "Function and method identifiers" },
  { key: "synStr", label: "string", group: "syntax", description: "Quoted literals and template strings" },
  { key: "synNum", label: "number", group: "syntax", description: "Numeric constants and booleans" },
  { key: "synCmt", label: "comment", group: "syntax", description: "Inline and block code comments" },
  { key: "synOp", label: "operator", group: "syntax", description: "Punctuation, brackets, arrows, operators" },
];

export const THEME_COLOR_TOKEN_KEYS = new Set<PartnerThemeTokenKey>(
  THEME_COLOR_TOKENS.map((t) => t.key)
);

export const PARTNER_THEME_DEFAULT_COLORS: PartnerThemeColors = {
  bg: "#2b2c2f",
  bgAlt: "#232427",
  main: "#e87a48",
  caret: "#e87a48",
  sub: "#7e8086",
  subAlt: "#383a3f",
  text: "#e2dfd7",
  error: "#e05a5a",
  errorExtra: "#7e2a33",
  synKw: "#e87a48",
  synType: "#78a9d6",
  synFn: "#e2dfd7",
  synStr: "#9ab87c",
  synNum: "#e0b060",
  synCmt: "#8b8d94",
  synOp: "#a8aab0",
};

export function normalizePartnerSlug(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/^partner-/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function isValidPartnerSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug) || /^[a-z0-9]{2,40}$/.test(slug);
}

export function sanitizePartnerUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 160);
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizePartnerColors(
  raw: unknown,
  fallback: PartnerThemeColors = PARTNER_THEME_DEFAULT_COLORS
): PartnerThemeColors {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  }

  const out = {} as PartnerThemeColors;
  for (const token of THEME_COLOR_TOKENS) {
    out[token.key] = sanitizeHexColor(obj[token.key], fallback[token.key]);
  }
  return out;
}

export function parseFlaggedTokens(raw: unknown): PartnerThemeTokenKey[] {
  let arr: unknown[] = [];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      return [];
    }
  } else if (Array.isArray(raw)) {
    arr = raw;
  }
  const seen = new Set<PartnerThemeTokenKey>();
  const out: PartnerThemeTokenKey[] = [];
  for (const item of arr) {
    if (typeof item === "string" && THEME_COLOR_TOKEN_KEYS.has(item as PartnerThemeTokenKey)) {
      const k = item as PartnerThemeTokenKey;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
  }
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = sanitizeHexColor(hex, "#000000").slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastCheck {
  id: string;
  label: string;
  fgKey: PartnerThemeTokenKey;
  bgKey: PartnerThemeTokenKey;
  fg: string;
  bg: string;
  ratio: number;
  minAA: number;
  minAAA: number;
  level: "AAA" | "AA" | "warn" | "fail";
}

export interface ThemeContrastAudit {
  checks: ContrastCheck[];
  fails: number;
  warns: number;
  passes: number;
  score: number;
}

export function auditThemeContrast(colors: PartnerThemeColors): ThemeContrastAudit {
  const specs: Array<{
    id: string;
    label: string;
    fgKey: PartnerThemeTokenKey;
    bgKey: PartnerThemeTokenKey;
    minAA: number;
    minAAA: number;
    required?: boolean;
  }> = [
    { id: "text-bg", label: "text on bg", fgKey: "text", bgKey: "bg", minAA: 4.5, minAAA: 7.0, required: true },
    { id: "text-alt", label: "text on surface", fgKey: "text", bgKey: "bgAlt", minAA: 4.5, minAAA: 7.0, required: true },
    { id: "main-bg", label: "accent on bg", fgKey: "main", bgKey: "bg", minAA: 3.0, minAAA: 4.5, required: true },
    { id: "caret-bg", label: "caret on bg", fgKey: "caret", bgKey: "bg", minAA: 3.0, minAAA: 4.5, required: true },
    { id: "error-bg", label: "error on bg", fgKey: "error", bgKey: "bg", minAA: 3.0, minAAA: 4.5, required: true },
    { id: "sub-bg", label: "muted on bg", fgKey: "sub", bgKey: "bg", minAA: 2.6, minAAA: 4.5 },
    { id: "synkw-bg", label: "keyword on bg", fgKey: "synKw", bgKey: "bg", minAA: 3.0, minAAA: 4.5 },
    { id: "synstr-bg", label: "string on bg", fgKey: "synStr", bgKey: "bg", minAA: 3.0, minAAA: 4.5 },
    { id: "syncmt-bg", label: "comment on bg", fgKey: "synCmt", bgKey: "bg", minAA: 2.8, minAAA: 4.5 },
  ];

  let fails = 0;
  let warns = 0;
  let passes = 0;

  const checks: ContrastCheck[] = specs.map((s) => {
    const fg = colors[s.fgKey];
    const bg = colors[s.bgKey];
    const ratio = Number(getContrastRatio(fg, bg).toFixed(2));
    let level: ContrastCheck["level"];
    if (ratio >= s.minAAA) {
      level = "AAA";
      passes += 1;
    } else if (ratio >= s.minAA) {
      level = "AA";
      passes += 1;
    } else if (s.required && ratio < s.minAA) {
      level = "fail";
      fails += 1;
    } else {
      level = "warn";
      warns += 1;
    }
    return {
      id: s.id,
      label: s.label,
      fgKey: s.fgKey,
      bgKey: s.bgKey,
      fg,
      bg,
      ratio,
      minAA: s.minAA,
      minAAA: s.minAAA,
      level,
    };
  });

  const score = Math.round(((passes + warns * 0.5) / checks.length) * 100);
  return { checks, fails, warns, passes, score };
}

function mixHex(a: string, b: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/**
 * Generates readable, cohesive syntax & errorExtra tokens from the core palette.
 */
export function deriveSyntaxFromCore(
  core: Pick<PartnerThemeColors, "bg" | "bgAlt" | "main" | "text" | "sub" | "error">
): Pick<PartnerThemeColors, "errorExtra" | "synKw" | "synType" | "synFn" | "synStr" | "synNum" | "synCmt" | "synOp"> {
  const light = isLightHex(core.bg);
  const [mr, mg, mb] = hexToRgb(core.main);
  const [mainHue, mainSat] = rgbToHsl(mr, mg, mb);
  const sat = Math.max(0.38, Math.min(0.75, mainSat));
  const synL = light ? 0.34 : 0.72;

  return {
    errorExtra: mixHex(core.error, core.bg, light ? 0.7 : 0.55),
    synKw: core.main,
    synType: hslToHex(mainHue + 150, sat, synL),
    synFn: mixHex(core.text, core.main, 0.22),
    synStr: hslToHex(mainHue + 88, Math.max(0.34, sat * 0.88), light ? 0.32 : 0.7),
    synNum: hslToHex(mainHue - 42, Math.max(0.4, sat * 0.9), light ? 0.36 : 0.72),
    synCmt: mixHex(core.sub, core.text, 0.35),
    synOp: mixHex(core.text, core.sub, 0.35),
  };
}

export function getPartnerThemeId(slug: string): string {
  const clean = normalizePartnerSlug(slug);
  return `${PARTNER_THEME_ID_PREFIX}${clean}`;
}

export function partnerThemeToDefinition(
  pt: Pick<PublishedPartnerThemeDTO | PartnerThemeDTO, "slug" | "name" | "creatorLabel" | "creatorUrl" | "description" | "isLight" | "colors">
): ThemeDefinition {
  const c = sanitizePartnerColors(pt.colors);
  return {
    id: getPartnerThemeId(pt.slug),
    name: pt.name.trim().toLowerCase(),
    isLight: Boolean(pt.isLight || isLightHex(c.bg)),
    partner: {
      slug: pt.slug,
      creatorLabel: pt.creatorLabel || "",
      creatorUrl: sanitizePartnerUrl(pt.creatorUrl),
      description: pt.description || "",
    },
    ...c,
  };
}

export function canPartnerEditStatus(status: PartnerThemeStatus): boolean {
  return status === "draft" || status === "changes_requested";
}

export function getPartnerThemeStatusLabel(status: PartnerThemeStatus): string {
  switch (status) {
    case "draft":
      return "draft";
    case "submitted":
      return "in review";
    case "changes_requested":
      return "changes requested";
    case "approved":
      return "approved";
    case "published":
      return "published";
    case "archived":
      return "archived";
    default:
      return status;
  }
}

export function serializeThemeExportJson(
  meta: { name: string; slug: string; creatorLabel?: string; creatorUrl?: string; description?: string },
  colors: PartnerThemeColors
): string {
  return JSON.stringify(
    {
      format: "typer.codes/partner-theme@1",
      name: meta.name,
      slug: normalizePartnerSlug(meta.slug),
      creatorLabel: meta.creatorLabel ?? "",
      creatorUrl: meta.creatorUrl ?? "",
      description: meta.description ?? "",
      colors: sanitizePartnerColors(colors),
    },
    null,
    2
  );
}
