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
  bg: "#24272b",
  bgAlt: "#1c1f23",
  main: "#58c9a5",
  caret: "#58c9a5",
  sub: "#66707c",
  subAlt: "#31363c",
  text: "#e6eaef",
  error: "#e06370",
  errorExtra: "#7a2934",
  synKw: "#58c9a5",
  synType: "#7eb6e6",
  synFn: "#e6eaef",
  synStr: "#a7cf8c",
  synNum: "#d9b56c",
  synCmt: "#8b95a2",
  synOp: "#bcc5d0",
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

export interface ColorSuggestion {
  hex: string;
  label: string;
  note: string;
  ratio?: number;
}

export type PaletteMoodId =
  | "warm-dark"
  | "cool-dark"
  | "midnight"
  | "forest"
  | "rose-dark"
  | "warm-light"
  | "cool-light";

export const PALETTE_MOODS: Array<{ id: PaletteMoodId; label: string; description: string }> = [
  { id: "warm-dark", label: "Warm dark", description: "Graphite canvas with amber accent and soft cream text" },
  { id: "cool-dark", label: "Cool dark", description: "Slate charcoal with steel blue accent and crisp ink" },
  { id: "midnight", label: "Midnight", description: "Deep indigo night with icy cyan highlight" },
  { id: "forest", label: "Forest", description: "Muted pine dark with sage green accent" },
  { id: "rose-dark", label: "Rose dark", description: "Warm plum charcoal with dusty coral accent" },
  { id: "warm-light", label: "Warm light", description: "Paper cream canvas with burnt rust accent" },
  { id: "cool-light", label: "Cool light", description: "Crisp mist background with deep teal accent" },
];

export function ensureContrastHex(fg: string, bg: string, minRatio: number): string {
  const safeFg = sanitizeHexColor(fg, "#e2dfd7");
  const safeBg = sanitizeHexColor(bg, "#2b2c2f");
  if (getContrastRatio(safeFg, safeBg) >= minRatio) return safeFg;

  const lightBg = isLightHex(safeBg);
  const [r, g, b] = hexToRgb(safeFg);
  const [h, s, l0] = rgbToHsl(r, g, b);
  let best = safeFg;
  let bestRatio = getContrastRatio(safeFg, safeBg);

  for (let step = 1; step <= 45; step += 1) {
    const l = lightBg
      ? Math.max(0.06, l0 - step * 0.02)
      : Math.min(0.96, l0 + step * 0.02);
    const candidate = hslToHex(h, Math.min(s, 0.85), l);
    const ratio = getContrastRatio(candidate, safeBg);
    if (ratio > bestRatio) {
      best = candidate;
      bestRatio = ratio;
    }
    if (ratio >= minRatio) return candidate;
  }

  const extreme = lightBg ? "#111318" : "#f4f3ef";
  for (let w = 0.1; w <= 1; w += 0.1) {
    const candidate = mixHex(safeFg, extreme, w);
    if (getContrastRatio(candidate, safeBg) >= minRatio) return candidate;
  }
  return extreme;
}

export function suggestTokenColors(
  token: PartnerThemeTokenKey,
  current: PartnerThemeColors
): ColorSuggestion[] {
  const safe = sanitizePartnerColors(current);
  const light = isLightHex(safe.bg);
  const [mr, mg, mb] = hexToRgb(safe.main);
  const [mainHue, mainSat] = rgbToHsl(mr, mg, mb);
  const [br, bgG, bb] = hexToRgb(safe.bg);
  const [bgHue, bgSat, bgL] = rgbToHsl(br, bgG, bb);
  const accentSat = Math.max(0.45, Math.min(0.78, mainSat || 0.6));
  const baseL = light ? 0.34 : 0.68;

  const isBgToken = token === "bg" || token === "bgAlt" || token === "subAlt" || token === "errorExtra";

  let raw: Array<{ hex: string; label: string; note: string; minRatio?: number }> = [];

  switch (token) {
    case "bg":
      raw = light
        ? [
            { hex: "#f5f1e8", label: "Warm paper", note: "Low glare cream" },
            { hex: "#f1f4f7", label: "Cool mist", note: "Clean blue gray" },
            { hex: "#ebe8e1", label: "Stone", note: "Muted neutral" },
            { hex: hslToHex(mainHue, 0.16, 0.94), label: "Tinted", note: "Matches accent" },
            { hex: "#e8f0ec", label: "Soft sage", note: "Calm daylight" },
            { hex: "#26272b", label: "Switch dark", note: "Graphite canvas" },
          ]
        : [
            { hex: "#242529", label: "Graphite", note: "Soft dark base" },
            { hex: "#1b2028", label: "Slate navy", note: "Cool deep tone" },
            { hex: "#161b22", label: "Midnight", note: "High focus dark" },
            { hex: "#1c2421", label: "Pine", note: "Subtle green tint" },
            { hex: hslToHex(mainHue, 0.14, 0.14), label: "Tinted", note: "Matches accent" },
            { hex: "#2a2322", label: "Espresso", note: "Warm dark studio" },
          ];
      break;
    case "bgAlt":
      raw = [
        { hex: hslToHex(bgHue, Math.min(bgSat, 0.22), light ? Math.max(0.8, bgL - 0.05) : Math.max(0.06, bgL - 0.04)), label: "Recessed", note: "Slightly deeper" },
        { hex: hslToHex(bgHue, Math.min(bgSat, 0.22), light ? Math.min(0.99, bgL + 0.03) : Math.min(0.28, bgL + 0.04)), label: "Lifted", note: "Slightly brighter" },
        { hex: mixHex(safe.bg, safe.main, light ? 0.07 : 0.06), label: "Accent wash", note: "Tied to brand" },
        { hex: mixHex(safe.bg, safe.text, light ? 0.06 : 0.05), label: "Neutral", note: "Soft contrast" },
        { hex: mixHex(safe.bg, light ? "#000000" : "#0b0d10", light ? 0.08 : 0.28), label: "Deep card", note: "Clear separation" },
        { hex: mixHex(safe.bg, safe.sub, light ? 0.14 : 0.12), label: "Muted panel", note: "Subtle tone" },
      ];
      break;
    case "subAlt":
      raw = [
        { hex: mixHex(safe.bg, safe.text, 0.12), label: "Hairline", note: "Crisp subtle" },
        { hex: mixHex(safe.bg, safe.text, 0.18), label: "Clear", note: "Defined edges" },
        { hex: mixHex(safe.bg, safe.sub, 0.34), label: "Soft", note: "Blends gently" },
        { hex: mixHex(safe.bg, safe.main, 0.2), label: "Tinted", note: "Accent edge" },
        { hex: hslToHex(bgHue, Math.min(bgSat, 0.2), light ? Math.max(0.7, bgL - 0.12) : Math.min(0.32, bgL + 0.09)), label: "Balanced", note: "Matches canvas" },
        { hex: mixHex(safe.bgAlt, safe.text, 0.22), label: "Stronger", note: "Track contrast" },
      ];
      break;
    case "main":
      raw = [
        { hex: hslToHex(mainHue, accentSat, baseL), label: "Tuned", note: "Balanced current", minRatio: 4.5 },
        { hex: hslToHex(mainHue + 180, accentSat, baseL), label: "Complement", note: "Opposite hue", minRatio: 4.5 },
        { hex: hslToHex(mainHue + 36, accentSat, baseL), label: "Analogous+", note: "Nearby shift", minRatio: 4.5 },
        { hex: hslToHex(mainHue - 36, accentSat, baseL), label: "Analogous-", note: "Cooler/warmer", minRatio: 4.5 },
        { hex: hslToHex(mainHue + 120, Math.min(0.68, accentSat), baseL), label: "Triadic", note: "Distinct pop", minRatio: 4.5 },
        { hex: light ? "#b45309" : "#e8925a", label: "Warm amber", note: "Classic readable", minRatio: 4.5 },
      ];
      break;
    case "caret":
      raw = [
        { hex: safe.main, label: "Match accent", note: "Cohesive cursor", minRatio: 3.5 },
        { hex: safe.text, label: "Match text", note: "Minimalist look", minRatio: 4.5 },
        { hex: hslToHex(mainHue + 180, accentSat, baseL), label: "Complement", note: "Easy to spot", minRatio: 4.5 },
        { hex: light ? "#0f766e" : "#7fd4b8", label: "Mint", note: "High visibility", minRatio: 4.5 },
        { hex: light ? "#b45309" : "#f0b865", label: "Amber", note: "Warm beacon", minRatio: 4.5 },
        { hex: light ? "#1d4ed8" : "#7eb2ff", label: "Sky", note: "Crisp focus", minRatio: 4.5 },
      ];
      break;
    case "error":
      raw = [
        { hex: light ? "#b91c1c" : "#e06c75", label: "Coral red", note: "Clear warning", minRatio: 4.5 },
        { hex: light ? "#9f1239" : "#f07178", label: "Crimson", note: "Classic mistake", minRatio: 4.5 },
        { hex: light ? "#c2410c" : "#e68560", label: "Terracotta", note: "Warmer red", minRatio: 4.5 },
        { hex: light ? "#be123c" : "#eb7a96", label: "Rose", note: "Soft contrast", minRatio: 4.5 },
        { hex: light ? "#991b1b" : "#ef5f5f", label: "Signal red", note: "Sharp alert", minRatio: 4.5 },
        { hex: light ? "#a21caf" : "#e580d2", label: "Magenta", note: "Colorblind alt", minRatio: 4.5 },
      ];
      break;
    case "errorExtra":
      raw = [
        { hex: mixHex(safe.error, safe.bg, light ? 0.72 : 0.62), label: "Soft wash", note: "Gentle highlight" },
        { hex: mixHex(safe.error, safe.bg, light ? 0.58 : 0.48), label: "Medium", note: "Clear miss" },
        { hex: mixHex(safe.error, safe.bg, light ? 0.8 : 0.72), label: "Subtle", note: "Low distraction" },
        { hex: mixHex(safe.error, safe.bgAlt, light ? 0.65 : 0.55), label: "Card blend", note: "Tied to surface" },
        { hex: hslToHex(350, light ? 0.55 : 0.45, light ? 0.84 : 0.24), label: "Burgundy", note: "Classic extra" },
        { hex: hslToHex(12, light ? 0.6 : 0.46, light ? 0.85 : 0.25), label: "Rust wash", note: "Warm dim error" },
      ];
      break;
    case "text":
      raw = light
        ? [
            { hex: "#1f2328", label: "Ink", note: "Sharp readable", minRatio: 7.0 },
            { hex: "#2b2a27", label: "Warm ink", note: "Soft on paper", minRatio: 7.0 },
            { hex: "#1e293b", label: "Slate ink", note: "Cool crisp", minRatio: 7.0 },
            { hex: "#27272a", label: "Graphite", note: "Balanced neutral", minRatio: 7.0 },
            { hex: hslToHex(mainHue, 0.22, 0.16), label: "Tinted ink", note: "Matches accent", minRatio: 7.0 },
            { hex: "#141413", label: "Carbon", note: "Max contrast", minRatio: 7.0 },
          ]
        : [
            { hex: "#e5e1d8", label: "Warm chalk", note: "Easy on eyes", minRatio: 7.0 },
            { hex: "#e6edf3", label: "Crisp mist", note: "Clean cool white", minRatio: 7.0 },
            { hex: "#dcdde0", label: "Soft silver", note: "Reduced glare", minRatio: 7.0 },
            { hex: hslToHex(mainHue, 0.16, 0.88), label: "Tinted", note: "Matches accent", minRatio: 7.0 },
            { hex: "#f0ece1", label: "Cream", note: "High clarity", minRatio: 7.0 },
            { hex: "#d4e0dc", label: "Sage white", note: "Calm studio", minRatio: 7.0 },
          ];
      break;
    case "sub":
      raw = [
        { hex: mixHex(safe.bg, safe.text, 0.48), label: "Balanced", note: "Clean secondary", minRatio: 3.0 },
        { hex: mixHex(safe.bg, safe.text, 0.4), label: "Softer", note: "Quiet untyped", minRatio: 2.8 },
        { hex: mixHex(safe.bg, safe.text, 0.56), label: "Legible", note: "Higher contrast", minRatio: 3.5 },
        { hex: mixHex(mixHex(safe.bg, safe.text, 0.48), safe.main, 0.16), label: "Accent tint", note: "Harmonized gray", minRatio: 3.0 },
        { hex: hslToHex(bgHue, 0.1, light ? 0.42 : 0.54), label: "Cool slate", note: "Neutral muted", minRatio: 3.0 },
        { hex: hslToHex(32, 0.08, light ? 0.42 : 0.56), label: "Warm gray", note: "Soft stone", minRatio: 3.0 },
      ];
      break;
    case "synKw":
      raw = [
        { hex: safe.main, label: "Match accent", note: "Signature style", minRatio: 4.0 },
        { hex: hslToHex(mainHue + 28, accentSat, baseL), label: "Warm shift", note: "Cohesive flow", minRatio: 4.0 },
        { hex: hslToHex(mainHue - 32, accentSat, baseL), label: "Cool shift", note: "Refined tone", minRatio: 4.0 },
        { hex: hslToHex(280, 0.52, light ? 0.42 : 0.74), label: "Plum", note: "Classic keyword", minRatio: 4.0 },
        { hex: hslToHex(16, 0.68, light ? 0.4 : 0.7), label: "Amber", note: "Punchy control", minRatio: 4.0 },
        { hex: hslToHex(212, 0.64, light ? 0.38 : 0.72), label: "Steel blue", note: "Clean editor", minRatio: 4.0 },
      ];
      break;
    case "synType":
      raw = [
        { hex: hslToHex(mainHue + 150, accentSat * 0.85, baseL), label: "Split tone", note: "Distinct from kw", minRatio: 4.0 },
        { hex: hslToHex(205, 0.58, light ? 0.36 : 0.72), label: "Cerulean", note: "Crisp types", minRatio: 4.0 },
        { hex: hslToHex(184, 0.52, light ? 0.32 : 0.68), label: "Teal", note: "Calm structure", minRatio: 4.0 },
        { hex: hslToHex(235, 0.52, light ? 0.44 : 0.75), label: "Indigo", note: "Classic IDE", minRatio: 4.0 },
        { hex: hslToHex(42, 0.62, light ? 0.36 : 0.72), label: "Ochre", note: "Warm class tone", minRatio: 4.0 },
        { hex: hslToHex(158, 0.45, light ? 0.3 : 0.7), label: "Seafoam", note: "Soft readable", minRatio: 4.0 },
      ];
      break;
    case "synFn":
      raw = [
        { hex: mixHex(safe.text, safe.main, 0.25), label: "Subtle tint", note: "Clean hierarchy", minRatio: 4.2 },
        { hex: safe.text, label: "Neutral", note: "Matches text", minRatio: 4.5 },
        { hex: hslToHex(mainHue + 55, accentSat * 0.8, baseL + (light ? 0 : 0.04)), label: "Bright pair", note: "Lively methods", minRatio: 4.0 },
        { hex: hslToHex(208, 0.62, light ? 0.38 : 0.74), label: "Blue", note: "Classic fn", minRatio: 4.0 },
        { hex: hslToHex(38, 0.64, light ? 0.38 : 0.75), label: "Gold", note: "Warm readable", minRatio: 4.0 },
        { hex: hslToHex(168, 0.48, light ? 0.32 : 0.7), label: "Jade", note: "Fresh tone", minRatio: 4.0 },
      ];
      break;
    case "synStr":
      raw = [
        { hex: hslToHex(mainHue + 90, accentSat * 0.76, light ? 0.32 : 0.7), label: "Harmonious", note: "Balanced pair", minRatio: 4.0 },
        { hex: hslToHex(98, 0.38, light ? 0.31 : 0.68), label: "Sage", note: "Classic string", minRatio: 4.0 },
        { hex: hslToHex(142, 0.42, light ? 0.3 : 0.68), label: "Mint leaf", note: "Clean green", minRatio: 4.0 },
        { hex: hslToHex(72, 0.42, light ? 0.3 : 0.68), label: "Olive", note: "Warm earthy", minRatio: 4.0 },
        { hex: hslToHex(174, 0.44, light ? 0.3 : 0.68), label: "Lagoon", note: "Cool string", minRatio: 4.0 },
        { hex: hslToHex(34, 0.56, light ? 0.34 : 0.72), label: "Honey", note: "Soft amber", minRatio: 4.0 },
      ];
      break;
    case "synNum":
      raw = [
        { hex: hslToHex(mainHue - 42, accentSat * 0.82, light ? 0.36 : 0.72), label: "Harmonious", note: "Matched shift", minRatio: 4.0 },
        { hex: hslToHex(36, 0.68, light ? 0.37 : 0.72), label: "Amber", note: "Classic literal", minRatio: 4.0 },
        { hex: hslToHex(24, 0.66, light ? 0.38 : 0.7), label: "Peach", note: "Warm contrast", minRatio: 4.0 },
        { hex: hslToHex(302, 0.46, light ? 0.42 : 0.75), label: "Orchid", note: "Distinct value", minRatio: 4.0 },
        { hex: hslToHex(48, 0.64, light ? 0.34 : 0.72), label: "Brass", note: "Subtle gold", minRatio: 4.0 },
        { hex: hslToHex(196, 0.58, light ? 0.34 : 0.72), label: "Cyan", note: "Crisp cool", minRatio: 4.0 },
      ];
      break;
    case "synCmt":
      raw = [
        { hex: mixHex(safe.sub, safe.text, 0.35), label: "Balanced", note: "Readable muted", minRatio: 3.2 },
        { hex: mixHex(safe.sub, safe.text, 0.52), label: "Clearer", note: "Easy to skim", minRatio: 4.0 },
        { hex: safe.sub, label: "Quiet", note: "Match muted text", minRatio: 3.0 },
        { hex: mixHex(mixHex(safe.sub, safe.text, 0.35), safe.main, 0.14), label: "Warm note", note: "Tinted comment", minRatio: 3.2 },
        { hex: hslToHex(112, 0.16, light ? 0.38 : 0.6), label: "Moss", note: "Classic green", minRatio: 3.2 },
        { hex: hslToHex(212, 0.16, light ? 0.38 : 0.62), label: "Fog blue", note: "Cool note", minRatio: 3.2 },
      ];
      break;
    case "synOp":
      raw = [
        { hex: mixHex(safe.text, safe.sub, 0.35), label: "Balanced", note: "Light punctuation", minRatio: 4.0 },
        { hex: safe.text, label: "Match text", note: "Crisp symbols", minRatio: 4.5 },
        { hex: mixHex(safe.text, safe.main, 0.32), label: "Tinted", note: "Subtle accent", minRatio: 4.0 },
        { hex: safe.sub, label: "Quiet", note: "Recede symbols", minRatio: 3.0 },
        { hex: hslToHex(mainHue + 180, 0.34, light ? 0.36 : 0.72), label: "Soft split", note: "Clear brackets", minRatio: 4.0 },
        { hex: mixHex(safe.synKw, safe.text, 0.5), label: "Blend kw", note: "Unified flow", minRatio: 4.0 },
      ];
      break;
  }

  const seen = new Set<string>();
  const out: ColorSuggestion[] = [];

  for (const item of raw) {
    const hex = isBgToken
      ? sanitizeHexColor(item.hex, safe[token])
      : ensureContrastHex(item.hex, safe.bg, item.minRatio ?? 3.5);
    if (seen.has(hex)) continue;
    seen.add(hex);
    out.push({
      hex,
      label: item.label,
      note: item.note,
      ratio: isBgToken ? undefined : Number(getContrastRatio(hex, safe.bg).toFixed(1)),
    });
    if (out.length === 6) return out;
  }

  // Fallback padding guarantees 6 distinct suggestions even for extreme base colors
  for (let i = 0; i < 12 && out.length < 6; i += 1) {
    const rawHex = isBgToken
      ? hslToHex(mainHue + i * 30, 0.14, light ? 0.88 - (i % 3) * 0.04 : 0.14 + (i % 3) * 0.04)
      : ensureContrastHex(hslToHex(mainHue + i * 47, 0.55, baseL), safe.bg, 4.0);
    if (seen.has(rawHex)) continue;
    seen.add(rawHex);
    out.push({
      hex: rawHex,
      label: `Option ${out.length + 1}`,
      note: "Auto matched",
      ratio: isBgToken ? undefined : Number(getContrastRatio(rawHex, safe.bg).toFixed(1)),
    });
  }

  return out;
}

export function suggestHarmoniousPalette(mood: PaletteMoodId): PartnerThemeColors {
  switch (mood) {
    case "warm-dark":
      return {
        bg: "#262422",
        bgAlt: "#1e1c1a",
        subAlt: "#3a3632",
        main: "#e09145",
        caret: "#e09145",
        text: "#e6e0d4",
        sub: "#7f786e",
        error: "#e06464",
        errorExtra: "#632828",
        synKw: "#e09145",
        synType: "#7fb4ca",
        synFn: "#e6e0d4",
        synStr: "#98be7b",
        synNum: "#e6b86a",
        synCmt: "#a9a196",
        synOp: "#c9c2b5",
      };
    case "cool-dark":
      return {
        bg: "#21252b",
        bgAlt: "#1a1e24",
        subAlt: "#343b45",
        main: "#6aa9d9",
        caret: "#6aa9d9",
        text: "#dde3ea",
        sub: "#748090",
        error: "#e06c75",
        errorExtra: "#5c2730",
        synKw: "#6aa9d9",
        synType: "#7dc7be",
        synFn: "#dde3ea",
        synStr: "#98c379",
        synNum: "#e2b270",
        synCmt: "#9aa5b4",
        synOp: "#bcc5d1",
      };
    case "midnight":
      return {
        bg: "#161a26",
        bgAlt: "#11141e",
        subAlt: "#283044",
        main: "#74c7ec",
        caret: "#74c7ec",
        text: "#e0e7f5",
        sub: "#6e7a99",
        error: "#f3778f",
        errorExtra: "#5c2233",
        synKw: "#74c7ec",
        synType: "#94a6f5",
        synFn: "#e0e7f5",
        synStr: "#8ed6a8",
        synNum: "#f0c27d",
        synCmt: "#95a1bd",
        synOp: "#b8c3dc",
      };
    case "forest":
      return {
        bg: "#1e2421",
        bgAlt: "#171c19",
        subAlt: "#313b35",
        main: "#86b88e",
        caret: "#86b88e",
        text: "#dfe6df",
        sub: "#738277",
        error: "#e07068",
        errorExtra: "#592b28",
        synKw: "#86b88e",
        synType: "#7ab3bd",
        synFn: "#dfe6df",
        synStr: "#b9c478",
        synNum: "#e0b06e",
        synCmt: "#98a69b",
        synOp: "#b9c4ba",
      };
    case "rose-dark":
      return {
        bg: "#262024",
        bgAlt: "#1e191c",
        subAlt: "#3c3239",
        main: "#df889b",
        caret: "#df889b",
        text: "#eae0e3",
        sub: "#84737b",
        error: "#eb6767",
        errorExtra: "#5e2429",
        synKw: "#df889b",
        synType: "#9eb4db",
        synFn: "#eae0e3",
        synStr: "#a3c293",
        synNum: "#e5b57c",
        synCmt: "#ad9da5",
        synOp: "#cbbdc3",
      };
    case "warm-light":
      return {
        bg: "#f4efe6",
        bgAlt: "#e9e2d6",
        subAlt: "#d2c9b8",
        main: "#b5522a",
        caret: "#b5522a",
        text: "#292521",
        sub: "#6c645a",
        error: "#b42323",
        errorExtra: "#f0cccc",
        synKw: "#b5522a",
        synType: "#256384",
        synFn: "#292521",
        synStr: "#3d6b35",
        synNum: "#945a0c",
        synCmt: "#5f584e",
        synOp: "#4b453d",
      };
    case "cool-light":
      return {
        bg: "#f1f5f8",
        bgAlt: "#e4ebf0",
        subAlt: "#cbd5df",
        main: "#0f6e78",
        caret: "#0f6e78",
        text: "#1e2934",
        sub: "#5a6878",
        error: "#b9243a",
        errorExtra: "#f2cfd6",
        synKw: "#0f6e78",
        synType: "#2f579e",
        synFn: "#1e2934",
        synStr: "#2f6e49",
        synNum: "#965414",
        synCmt: "#526070",
        synOp: "#3d4c5c",
      };
  }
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
