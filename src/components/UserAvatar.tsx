"use client";

import { useEffect, useState } from "react";

interface UserAvatarProps {
  src?: string | null;
  githubHandle?: string | null;
  username?: string | null;
  size?: number;
  className?: string;
  alt?: string;
}

function isSafeImageSrc(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith("/api/") || s.startsWith("/avatars/") || s.startsWith("/branding/")) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s)) return true;
  if (/^https:\/\/[^\s]+$/i.test(s)) return true;
  return false;
}

export function UserAvatar({
  src,
  githubHandle,
  username,
  size = 24,
  className = "",
  alt = "",
}: UserAvatarProps) {
  const raw = (src || "").trim();
  const handle = (githubHandle || "").replace(/^@/, "").trim();
  const candidates: string[] = [];
  if (raw && isSafeImageSrc(raw)) candidates.push(raw);
  if (handle && /^[a-zA-Z0-9-]{1,39}$/.test(handle)) {
    const gh = `https://github.com/${encodeURIComponent(handle)}.png?size=${Math.max(48, size * 2)}`;
    if (!candidates.includes(gh)) candidates.push(gh);
  }

  const [candidateIdx, setCandidateIdx] = useState(0);
  useEffect(() => {
    setCandidateIdx(0);
  }, [raw, handle]);

  const activeSrc = candidates[candidateIdx] || "";
  const initial = ((username || handle || "?").trim().charAt(0) || "?").toUpperCase();
  const dim = { width: `${size}px`, height: `${size}px` };

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        width={size}
        height={size}
        style={dim}
        loading="lazy"
        onError={() => setCandidateIdx((i) => i + 1)}
        className={`rounded-full object-cover bg-[var(--sub-alt)] shrink-0 ${className}`}
      />
    );
  }

  const fontSize = Math.max(10, Math.round(size * 0.44));
  return (
    <span
      aria-hidden={alt === ""}
      aria-label={alt || undefined}
      style={{ ...dim, fontSize: `${fontSize}px` }}
      className={`rounded-full bg-[var(--sub-alt)] text-[var(--text)] font-semibold leading-none inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initial}
    </span>
  );
}
