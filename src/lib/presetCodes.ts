import {
  DEFAULT_CUSTOM_THEME,
  DEFAULT_PREFERENCES,
  type CustomThemeColors,
  type UserPreferences,
} from "./types";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function normalizeCustomThemeColors(
  raw: Partial<CustomThemeColors> | undefined | null
): CustomThemeColors {
  const err = sanitizeColor(raw?.error, DEFAULT_CUSTOM_THEME.error);
  const errExtra = sanitizeColor(
    raw?.errorExtra,
    DEFAULT_CUSTOM_THEME.errorExtra ?? "#7a2934"
  );
  return {
    bg: sanitizeColor(raw?.bg, DEFAULT_CUSTOM_THEME.bg),
    bgAlt: sanitizeColor(raw?.bgAlt, DEFAULT_CUSTOM_THEME.bgAlt),
    main: sanitizeColor(raw?.main, DEFAULT_CUSTOM_THEME.main),
    caret: sanitizeColor(raw?.caret, DEFAULT_CUSTOM_THEME.caret),
    sub: sanitizeColor(raw?.sub, DEFAULT_CUSTOM_THEME.sub),
    subAlt: sanitizeColor(raw?.subAlt, DEFAULT_CUSTOM_THEME.subAlt),
    text: sanitizeColor(raw?.text, DEFAULT_CUSTOM_THEME.text),
    error: err,
    errorExtra: errExtra,
    colorfulError: sanitizeColor(raw?.colorfulError, err),
    colorfulErrorExtra: sanitizeColor(raw?.colorfulErrorExtra, errExtra),
  };
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(code: string): string {
  const normalized = code.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export const THEME_PRESET_PREFIX = "tc-theme:";
export const SETTINGS_PRESET_PREFIX = "tc-cfg:";

export function encodeThemePresetCode(
  colors: Partial<CustomThemeColors>,
  name?: string
): string {
  const normalized = normalizeCustomThemeColors(colors);
  const payload: Record<string, unknown> = {
    v: 1,
    c: normalized,
  };
  if (name && name.trim()) {
    payload.n = name.trim().slice(0, 40);
  }
  return `${THEME_PRESET_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeThemePresetCode(
  raw: string
): { ok: true; colors: CustomThemeColors; name?: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste a theme preset code or JSON first." };
  }
  try {
    let parsed: unknown;
    if (trimmed.startsWith(THEME_PRESET_PREFIX)) {
      const encoded = trimmed.slice(THEME_PRESET_PREFIX.length).trim();
      if (!encoded) return { ok: false, error: "Empty theme code." };
      parsed = JSON.parse(fromBase64Url(encoded));
    } else if (trimmed.startsWith("{")) {
      parsed = JSON.parse(trimmed);
    } else {
      return { ok: false, error: "Expected a tc-theme: code or theme JSON." };
    }

    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid theme preset payload." };
    }
    const obj = parsed as Record<string, unknown>;
    const candidateColors = (
      obj.c && typeof obj.c === "object"
        ? obj.c
        : obj.customTheme && typeof obj.customTheme === "object"
        ? obj.customTheme
        : obj
    ) as Partial<CustomThemeColors>;

    const requiredHexKeys: Array<keyof CustomThemeColors> = ["bg", "main", "text"];
    for (const k of requiredHexKeys) {
      const val = candidateColors[k];
      if (typeof val !== "string" || !HEX_COLOR_RE.test(val.trim())) {
        return { ok: false, error: `Missing or invalid hex color for "${k}".` };
      }
    }

    const name = typeof obj.n === "string" ? obj.n.trim().slice(0, 40) : undefined;
    return {
      ok: true,
      colors: normalizeCustomThemeColors(candidateColors),
      ...(name ? { name } : {}),
    };
  } catch {
    return { ok: false, error: "Invalid or corrupted theme preset code." };
  }
}

const SKIP_CONFIG_KEYS = new Set<keyof UserPreferences>(["cookieConsent"]);

function isEqualValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a === "object") {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}

export function encodeSettingsPresetCode(prefs: UserPreferences): string {
  const diff: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_PREFERENCES) as Array<keyof UserPreferences>) {
    if (SKIP_CONFIG_KEYS.has(key)) continue;
    const val = prefs[key];
    const defVal = DEFAULT_PREFERENCES[key];
    if (!isEqualValue(val, defVal)) {
      diff[key] = val;
    }
  }
  return `${SETTINGS_PRESET_PREFIX}${toBase64Url(JSON.stringify({ v: 1, p: diff }))}`;
}

export function decodeSettingsPresetCode(
  raw: string
): { ok: true; prefs: Partial<UserPreferences> } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste a settings preset code or JSON first." };
  }
  try {
    let parsed: unknown;
    if (trimmed.startsWith(SETTINGS_PRESET_PREFIX)) {
      const encoded = trimmed.slice(SETTINGS_PRESET_PREFIX.length).trim();
      if (!encoded) return { ok: false, error: "Empty settings preset code." };
      parsed = JSON.parse(fromBase64Url(encoded));
    } else if (trimmed.startsWith("{")) {
      parsed = JSON.parse(trimmed);
    } else {
      return { ok: false, error: "Expected a tc-cfg: code or settings JSON." };
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Invalid settings preset payload." };
    }

    const obj = parsed as Record<string, unknown>;
    const source =
      obj.p && typeof obj.p === "object" && !Array.isArray(obj.p)
        ? (obj.p as Record<string, unknown>)
        : obj;

    const allowedKeys = new Set(Object.keys(DEFAULT_PREFERENCES));
    const next: Partial<UserPreferences> = {};

    for (const [k, v] of Object.entries(source)) {
      if (!allowedKeys.has(k) || SKIP_CONFIG_KEYS.has(k as keyof UserPreferences)) {
        continue;
      }
      if (k === "customTheme" && v && typeof v === "object") {
        next.customTheme = normalizeCustomThemeColors(v as Partial<CustomThemeColors>);
      } else if (k === "customBackground" && v && typeof v === "object") {
        const bg = v as Record<string, unknown>;
        const rawUrl = typeof bg.url === "string" ? bg.url.trim().slice(0, 500) : "";
        const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : "";
        const safeFit =
          bg.fit === "contain" || bg.fit === "max" || bg.fit === "cover"
            ? bg.fit
            : "cover";
        const safeOpacity =
          typeof bg.opacity === "number" && Number.isFinite(bg.opacity)
            ? Math.min(1, Math.max(0.05, bg.opacity))
            : 0.25;
        const safeBlur =
          typeof bg.blur === "number" && Number.isFinite(bg.blur)
            ? Math.min(12, Math.max(0, Math.round(bg.blur)))
            : 0;
        next.customBackground = {
          url: safeUrl,
          fit: safeFit,
          opacity: safeOpacity,
          blur: safeBlur,
        };
      } else if (k === "tapeMargin") {
        const n = Number(v);
        if (Number.isFinite(n)) {
          next.tapeMargin = Math.max(10, Math.min(90, Math.round(n)));
        }
      } else if (k === "funboxes" && Array.isArray(v)) {
        next.funboxes = v
          .filter((id): id is NonNullable<UserPreferences["funboxes"]>[number] => typeof id === "string" && id !== "none")
          .slice(0, 6);
      } else if (k === "chaosSettings" && v && typeof v === "object") {
        const cs = v as Record<string, unknown>;
        next.chaosSettings = {
          runawayRestart: Boolean(cs.runawayRestart),
          blurPulse: Boolean(cs.blurPulse),
          rainbowChaos: Boolean(cs.rainbowChaos),
          swapKeys: Boolean(cs.swapKeys),
        };
      } else {
        (next as Record<string, unknown>)[k] = v;
      }
    }

    if (Object.keys(next).length === 0 && !trimmed.startsWith(SETTINGS_PRESET_PREFIX)) {
      return { ok: false, error: "No valid settings found in pasted config." };
    }

    return { ok: true, prefs: next };
  } catch {
    return { ok: false, error: "Invalid or corrupted settings preset code." };
  }
}
