"use client";

const SESSION_KEY = "typercodes:sid";

let memorySessionId = "";
let lastPageViewPath = "";
let lastPageViewAt = 0;
let fallbackCounter = 0;

function generateId(): string {
  try {
    if (typeof crypto !== "undefined") {
      if (typeof crypto.randomUUID === "function") {
        return crypto.randomUUID().replace(/-/g, "").slice(0, 24);
      }
      if (typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(12);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      }
    }
  } catch {
    // fall through
  }
  fallbackCounter += 1;
  return `s${Date.now().toString(36)}${fallbackCounter.toString(36)}`.slice(0, 24);
}

export function getAnalyticsSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,48}$/.test(existing)) {
      return existing;
    }
    const created = generateId();
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    if (!memorySessionId) memorySessionId = generateId();
    return memorySessionId;
  }
}

export function trackAnalyticsEvent(payload: {
  eventType: "page_view" | "test_start" | "test_complete";
  path?: string;
  referrer?: string;
  language?: string;
  mode?: string;
  source?: string;
}): void {
  if (typeof window === "undefined") return;

  if (payload.eventType === "page_view") {
    const path = payload.path || "/";
    const now = Date.now();
    // Prevent duplicate page_view calls from React StrictMode double mounts
    if (lastPageViewPath === path && now - lastPageViewAt < 2000) {
      return;
    }
    lastPageViewPath = path;
    lastPageViewAt = now;
  }

  void fetch("/api/pulse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      sessionId: getAnalyticsSessionId(),
    }),
    keepalive: true,
  }).catch(() => undefined);
}
