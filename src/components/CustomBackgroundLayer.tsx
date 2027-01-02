"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppContext";
import { CUSTOM_BG_CHANGE_EVENT, getLocalBackgroundImage, sanitizeCustomBgUrl } from "@/lib/customBackground";

export function CustomBackgroundLayer() {
  const { prefs, partnerLiveEditor } = useApp();
  const [localDataUrl, setLocalDataUrl] = useState("");

  useEffect(() => {
    setLocalDataUrl(getLocalBackgroundImage());
    const onChange = () => setLocalDataUrl(getLocalBackgroundImage());
    window.addEventListener(CUSTOM_BG_CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(CUSTOM_BG_CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const remoteUrl = sanitizeCustomBgUrl(prefs.customBackground?.url || "");
  const activeSrc = localDataUrl || remoteUrl;
  const isCustomBgActive = Boolean(activeSrc && !partnerLiveEditor?.active);

  useEffect(() => {
    const root = document.documentElement;
    if (isCustomBgActive) {
      root.dataset.tcCustomBg = "true";
    } else {
      delete root.dataset.tcCustomBg;
    }
    return () => {
      delete root.dataset.tcCustomBg;
    };
  }, [isCustomBgActive]);

  if (!isCustomBgActive) return null;

  const fit = prefs.customBackground?.fit || "cover";
  const opacity = Math.min(1, Math.max(0.05, prefs.customBackground?.opacity ?? 0.25));
  const blur = Math.min(12, Math.max(0, prefs.customBackground?.blur ?? 0));

  const fitClass =
    fit === "contain"
      ? "object-contain"
      : fit === "max"
      ? "object-fill"
      : "object-cover";

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      <img
        src={activeSrc}
        alt=""
        className={`w-full h-full ${fitClass} transition-opacity duration-200`}
        style={{
          opacity,
          filter: blur > 0 ? `blur(${blur}px)` : undefined,
          transform: blur > 0 ? "scale(1.03)" : undefined,
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{
          background:
            "radial-gradient(ellipse at center, color-mix(in srgb, var(--bg) 38%, transparent) 0%, color-mix(in srgb, var(--bg) 68%, transparent) 100%)",
          opacity: Math.min(0.85, 0.25 + opacity * 0.55),
        }}
      />
    </div>
  );
}
