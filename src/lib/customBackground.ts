"use client";

export const LOCAL_BG_STORAGE_KEY = "typercodes:custom_bg_local";
export const CUSTOM_BG_CHANGE_EVENT = "typercodes:custom-bg-change";

export function sanitizeCustomBgUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /["'<>\\\n\r]/.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function getLocalBackgroundImage(): string {
  if (typeof window === "undefined") return "";
  try {
    const val = localStorage.getItem(LOCAL_BG_STORAGE_KEY) || "";
    return val.startsWith("data:image/") && !val.startsWith("data:image/svg+xml") ? val : "";
  } catch {
    return "";
  }
}

export function setLocalBackgroundImage(dataUrl: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (!dataUrl) {
      localStorage.removeItem(LOCAL_BG_STORAGE_KEY);
    } else {
      localStorage.setItem(LOCAL_BG_STORAGE_KEY, dataUrl);
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_BG_CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalBackgroundImage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LOCAL_BG_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(CUSTOM_BG_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

/** Downscale large images client-side so localStorage does not hit quota. */
export async function readImageFileAsDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  if (rawDataUrl.length <= 1_800_000) {
    return rawDataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2200;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || 1) * scale));
      const h = Math.max(1, Math.round((img.height || 1) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/webp", 0.86));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
