import type { FontFamilyId } from "./types";

export interface FontOption {
  id: FontFamilyId;
  label: string;
  cssStack: string;
  googleUrl: string | null;
}

export const CODE_FONTS: FontOption[] = [
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    cssStack:
      'var(--font-jetbrains-mono), "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: null,
  },
  {
    id: "fira-code",
    label: "Fira Code",
    cssStack: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&display=swap",
  },
  {
    id: "ibm-plex-mono",
    label: "IBM Plex Mono",
    cssStack: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "roboto-mono",
    label: "Roboto Mono",
    cssStack: '"Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "source-code-pro",
    label: "Source Code Pro",
    cssStack: '"Source Code Pro", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@400;500;600;700&display=swap",
  },
  {
    id: "inconsolata",
    label: "Inconsolata",
    cssStack: '"Inconsolata", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl:
      "https://fonts.googleapis.com/css2?family=Inconsolata:wght@400;500;600;700&display=swap",
  },
  {
    id: "space-mono",
    label: "Space Mono",
    cssStack: '"Space Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap",
  },
  {
    id: "ubuntu-mono",
    label: "Ubuntu Mono",
    cssStack: '"Ubuntu Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Ubuntu+Mono:wght@400;700&display=swap",
  },
  {
    id: "geist-mono",
    label: "Geist Mono",
    cssStack: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "fira-mono",
    label: "Fira Mono",
    cssStack: '"Fira Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Fira+Mono:wght@400;500;700&display=swap",
  },
  {
    id: "dm-mono",
    label: "DM Mono",
    cssStack: '"DM Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap",
  },
  {
    id: "red-hat-mono",
    label: "Red Hat Mono",
    cssStack: '"Red Hat Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Red+Hat+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "martian-mono",
    label: "Martian Mono",
    cssStack: '"Martian Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "overpass-mono",
    label: "Overpass Mono",
    cssStack: '"Overpass Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Overpass+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "chivo-mono",
    label: "Chivo Mono",
    cssStack: '"Chivo Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Chivo+Mono:wght@400;500;600;700&display=swap",
  },
  {
    id: "anonymous-pro",
    label: "Anonymous Pro",
    cssStack: '"Anonymous Pro", ui-monospace, SFMono-Regular, Menlo, monospace',
    googleUrl: "https://fonts.googleapis.com/css2?family=Anonymous+Pro:wght@400;700&display=swap",
  },
  {
    id: "system-mono",
    label: "System Mono",
    cssStack:
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    googleUrl: null,
  },
];

export const CODE_FONT_MAP: Record<FontFamilyId, FontOption> = Object.fromEntries(
  CODE_FONTS.map((f) => [f.id, f])
) as Record<FontFamilyId, FontOption>;

export function ensureFontLoaded(fontId: FontFamilyId): void {
  if (typeof document === "undefined") return;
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

export function applyFontFamilyToDom(fontId: FontFamilyId, ligatures: boolean): void {
  if (typeof document === "undefined") return;
  const font = CODE_FONT_MAP[fontId] ?? CODE_FONTS[0]!;
  ensureFontLoaded(font.id);
  const root = document.documentElement;
  root.style.setProperty("--font-mono", font.cssStack);
  root.classList.toggle("tc-ligatures", Boolean(ligatures));
}
