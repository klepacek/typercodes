import type { CustomFontConfig, FontFamilyId, FontWeightSetting } from "./types";

export type FontCategory = "monospace" | "ligatures" | "sans" | "slab" | "retro";

export interface FontOption {
  id: Exclude<FontFamilyId, "custom">;
  label: string;
  category: FontCategory;
  cssStack: string;
  googleUrl: string | null;
}

export const CUSTOM_FONT_LOCAL_KEY = "typercodes:custom_font_local";
export const CUSTOM_FONT_CHANGE_EVENT = "typercodes:custom-font-change";
const CUSTOM_FONT_FAMILY = "TypercodesCustomFont";

export interface StoredLocalFont {
  name: string;
  dataUrl: string;
}

export const CODE_FONTS: FontOption[] = [
  {
    id: "roboto-mono",
    label: "Roboto Mono",
    category: "monospace",
    cssStack:
      'var(--font-roboto-mono), "Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: null,
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    category: "ligatures",
    cssStack:
      'var(--font-jetbrains-mono), "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: null,
  },
  {
    id: "fira-code",
    label: "Fira Code",
    category: "ligatures",
    cssStack: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&display=swap",
  },
  {
    id: "ibm-plex-mono",
    label: "IBM Plex Mono",
    category: "monospace",
    cssStack: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "source-code-pro",
    label: "Source Code Pro",
    category: "monospace",
    cssStack: '"Source Code Pro", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@400;500;600;700&display=swap",
  },
  {
    id: "geist-mono",
    label: "Geist Mono",
    category: "ligatures",
    cssStack: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "victor-mono",
    label: "Victor Mono",
    category: "ligatures",
    cssStack: '"Victor Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Victor+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "inconsolata",
    label: "Inconsolata",
    category: "monospace",
    cssStack: '"Inconsolata", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Inconsolata:wght@400;500;600;700&display=swap",
  },
  {
    id: "space-mono",
    label: "Space Mono",
    category: "monospace",
    cssStack: '"Space Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap",
  },
  {
    id: "ubuntu-mono",
    label: "Ubuntu Mono",
    category: "monospace",
    cssStack: '"Ubuntu Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Ubuntu+Mono:wght@400;700&display=swap",
  },
  {
    id: "fira-mono",
    label: "Fira Mono",
    category: "monospace",
    cssStack: '"Fira Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Fira+Mono:wght@400;500;700&display=swap",
  },
  {
    id: "dm-mono",
    label: "DM Mono",
    category: "monospace",
    cssStack: '"DM Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap",
  },
  {
    id: "red-hat-mono",
    label: "Red Hat Mono",
    category: "monospace",
    cssStack: '"Red Hat Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Red+Hat+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "martian-mono",
    label: "Martian Mono",
    category: "monospace",
    cssStack: '"Martian Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "overpass-mono",
    label: "Overpass Mono",
    category: "monospace",
    cssStack: '"Overpass Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Overpass+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "chivo-mono",
    label: "Chivo Mono",
    category: "monospace",
    cssStack: '"Chivo Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Chivo+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "anonymous-pro",
    label: "Anonymous Pro",
    category: "monospace",
    cssStack: '"Anonymous Pro", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Anonymous+Pro:wght@400;700&display=swap",
  },
  {
    id: "azeret-mono",
    label: "Azeret Mono",
    category: "monospace",
    cssStack: '"Azeret Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Azeret+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "spline-sans-mono",
    label: "Spline Sans Mono",
    category: "monospace",
    cssStack: '"Spline Sans Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Spline+Sans+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "sono",
    label: "Sono",
    category: "monospace",
    cssStack: '"Sono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Sono:wght@400;500;600;700&display=swap",
  },
  {
    id: "b612-mono",
    label: "B612 Mono",
    category: "monospace",
    cssStack: '"B612 Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=B612+Mono:wght@400;700&display=swap",
  },
  {
    id: "share-tech-mono",
    label: "Share Tech Mono",
    category: "retro",
    cssStack: '"Share Tech Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap",
  },
  {
    id: "courier-prime",
    label: "Courier Prime",
    category: "slab",
    cssStack: '"Courier Prime", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap",
  },
  {
    id: "cousine",
    label: "Cousine",
    category: "monospace",
    cssStack: '"Cousine", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Cousine:wght@400;700&display=swap",
  },
  {
    id: "cutive-mono",
    label: "Cutive Mono",
    category: "slab",
    cssStack: '"Cutive Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Cutive+Mono&display=swap",
  },
  {
    id: "nova-mono",
    label: "Nova Mono",
    category: "retro",
    cssStack: '"Nova Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Nova+Mono&display=swap",
  },
  {
    id: "oxygen-mono",
    label: "Oxygen Mono",
    category: "monospace",
    cssStack: '"Oxygen Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Oxygen+Mono&display=swap",
  },
  {
    id: "pt-mono",
    label: "PT Mono",
    category: "monospace",
    cssStack: '"PT Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=PT+Mono&display=swap",
  },
  {
    id: "syne-mono",
    label: "Syne Mono",
    category: "retro",
    cssStack: '"Syne Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Syne+Mono&display=swap",
  },
  {
    id: "major-mono-display",
    label: "Major Mono Display",
    category: "retro",
    cssStack: '"Major Mono Display", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Major+Mono+Display&display=swap",
  },
  {
    id: "roboto-slab",
    label: "Roboto Slab",
    category: "slab",
    cssStack: '"Roboto Slab", ui-serif, Georgia, serif',
    googleUrl: "https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@400;500;600;700&display=swap",
  },
  {
    id: "lexend-deca",
    label: "Lexend Deca",
    category: "sans",
    cssStack: 'var(--font-lexend-deca), "Lexend Deca", ui-sans-serif, system-ui, sans-serif',
    googleUrl: null,
  },
  {
    id: "inter",
    label: "Inter",
    category: "sans",
    cssStack: '"Inter", ui-sans-serif, system-ui, sans-serif',
    googleUrl: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
  },
  {
    id: "plus-jakarta-sans",
    label: "Plus Jakarta Sans",
    category: "sans",
    cssStack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
  },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    category: "sans",
    cssStack: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap",
  },
  {
    id: "atkinson-hyperlegible",
    label: "Atkinson Hyperlegible",
    category: "sans",
    cssStack: '"Atkinson Hyperlegible", ui-sans-serif, system-ui, sans-serif',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap",
  },
  {
    id: "vt323",
    label: "VT323",
    category: "retro",
    cssStack: '"VT323", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=VT323&display=swap",
  },
  {
    id: "silkscreen",
    label: "Silkscreen",
    category: "retro",
    cssStack: '"Silkscreen", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap",
  },
  {
    id: "press-start-2p",
    label: "Press Start 2P",
    category: "retro",
    cssStack: '"Press Start 2P", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap",
  },
  {
    id: "system-mono",
    label: "System Mono",
    category: "monospace",
    cssStack:
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    googleUrl: null,
  },
];

export const CODE_FONT_MAP: Record<Exclude<FontFamilyId, "custom">, FontOption> = Object.fromEntries(
  CODE_FONTS.map((f) => [f.id, f])
) as Record<Exclude<FontFamilyId, "custom">, FontOption>;

export function loadLocalCustomFont(): StoredLocalFont | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CUSTOM_FONT_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalFont>;
    if (
      typeof parsed.name === "string" &&
      typeof parsed.dataUrl === "string" &&
      /^data:(font\/|application\/(font|x-font|vnd\.ms-fontobject|octet-stream))/i.test(
        parsed.dataUrl
      )
    ) {
      return { name: parsed.name, dataUrl: parsed.dataUrl };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalCustomFont(name: string, dataUrl: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(CUSTOM_FONT_LOCAL_KEY, JSON.stringify({ name, dataUrl }));
    window.dispatchEvent(new CustomEvent(CUSTOM_FONT_CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalCustomFont(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CUSTOM_FONT_LOCAL_KEY);
    window.dispatchEvent(new CustomEvent(CUSTOM_FONT_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

export function ensureFontLoaded(fontId: FontFamilyId): void {
  if (typeof document === "undefined" || fontId === "custom") return;
  const font = CODE_FONT_MAP[fontId];
  if (!font || !font.googleUrl) return;
  const selector = `link[data-tc-font="${font.id}"]`;
  if (document.head.querySelector(selector)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = font.googleUrl;
  link.dataset.tcFont = font.id;
  document.head.appendChild(link);
}

let activeLocalFontKey = "";

async function ensureLocalFontFace(dataUrl: string): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") return;
  if (activeLocalFontKey === dataUrl) return;
  activeLocalFontKey = dataUrl;
  try {
    const face = new FontFace(CUSTOM_FONT_FAMILY, `url(${dataUrl})`, {
      weight: "100 900",
      display: "swap",
    });
    const loaded = await face.load();
    for (const existing of Array.from(document.fonts)) {
      if (existing.family === CUSTOM_FONT_FAMILY) {
        document.fonts.delete(existing);
      }
    }
    document.fonts.add(loaded);
  } catch {
    // ignore corrupt/unsupported font binary
  }
}

function sanitizeFontStylesheetUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function ensureCustomFontStylesheet(url: string): void {
  const safeUrl = sanitizeFontStylesheetUrl(url);
  if (typeof document === "undefined" || !safeUrl) return;
  const existing = document.head.querySelector('link[data-tc-font="custom-url"]') as HTMLLinkElement | null;
  if (existing) {
    if (existing.href !== safeUrl) existing.href = safeUrl;
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = safeUrl;
  link.dataset.tcFont = "custom-url";
  document.head.appendChild(link);
}

export function getCustomFontCssStack(customFont?: CustomFontConfig | null): string {
  const local = loadLocalCustomFont();
  if (customFont?.source === "local" && local) {
    return `"${CUSTOM_FONT_FAMILY}", ui-monospace, SFMono-Regular, Menlo, monospace`;
  }
  const safeName = (customFont?.name || "").replace(/["'<>\\;{}]/g, "").trim();
  if (safeName) {
    return `"${safeName}", ui-monospace, SFMono-Regular, Menlo, monospace`;
  }
  if (local) {
    return `"${CUSTOM_FONT_FAMILY}", ui-monospace, SFMono-Regular, Menlo, monospace`;
  }
  return CODE_FONTS[0]!.cssStack;
}

export function applyFontWeightToDom(weight: FontWeightSetting | undefined): void {
  if (typeof document === "undefined") return;
  const validWeight = weight === 400 || weight === 500 || weight === 600 ? weight : 500;
  document.documentElement.style.setProperty("--font-weight", String(validWeight));
}

export function applyFontFamilyToDom(
  fontId: FontFamilyId,
  ligatures: boolean,
  customFont?: CustomFontConfig | null,
  fontWeight?: FontWeightSetting
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  applyFontWeightToDom(fontWeight);

  if (fontId === "custom") {
    const local = loadLocalCustomFont();
    if (customFont?.source === "url" && customFont.url) {
      ensureCustomFontStylesheet(customFont.url);
    } else if ((customFont?.source === "local" || !customFont?.name) && local) {
      void ensureLocalFontFace(local.dataUrl);
    }
    root.style.setProperty("--font-mono", getCustomFontCssStack(customFont));
    root.classList.toggle("tc-ligatures", Boolean(ligatures));
    return;
  }

  const font = CODE_FONT_MAP[fontId] ?? CODE_FONTS[0]!;
  ensureFontLoaded(font.id);
  root.style.setProperty("--font-mono", font.cssStack);
  root.classList.toggle("tc-ligatures", Boolean(ligatures));
}
