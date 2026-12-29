const MIN_TZ_OFFSET_MINUTES = -720; // UTC-12:00
const MAX_TZ_OFFSET_MINUTES = 840; // UTC+14:00

/**
 * Returns the browser's current timezone offset in east-positive minutes
 * (e.g. +60 for CET / UTC+1, -300 for EST / UTC-5). Returns 0 on the server.
 */
export function getBrowserTzOffsetMinutes(now: Date = new Date()): number {
  if (typeof window === "undefined") return 0;
  return parseTzOffsetMinutes(-now.getTimezoneOffset());
}

/**
 * Parses an offset value (integer minutes east of UTC), clamped to [-720, 840].
 * Returns 0 on invalid or missing input.
 */
export function parseTzOffsetMinutes(raw: unknown): number {
  if (raw === null || raw === undefined || raw === "") return 0;
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.trunc(num);
  return Math.max(MIN_TZ_OFFSET_MINUTES, Math.min(MAX_TZ_OFFSET_MINUTES, rounded));
}

/**
 * Returns a strictly formatted SQLite datetime() modifier string
 * derived from a clamped integer offset, e.g. "+60 minutes" or "-300 minutes".
 */
export function toSqliteOffsetModifier(tzOffsetMinutes: number): string {
  const safe = parseTzOffsetMinutes(tzOffsetMinutes);
  return safe >= 0 ? `+${safe} minutes` : `${safe} minutes`;
}

/**
 * Returns YYYY-MM-DD in the fixed east-positive offset timezone.
 */
export function dayStringForOffset(
  d: Date = new Date(),
  tzOffsetMinutes = 0
): string {
  const safe = parseTzOffsetMinutes(tzOffsetMinutes);
  const shifted = new Date(d.getTime() + safe * 60_000);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Formats a Date as YYYY-MM-DD in the viewer's local timezone (DST-aware
 * for historical dates in the browser). Falls back to UTC on the server.
 */
export function localDayString(d: Date = new Date()): string {
  if (typeof window === "undefined") {
    return d.toISOString().slice(0, 10);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Validates a client-supplied YYYY-MM-DD local date string.
 * Accepts dates within [-1, +1] calendar days of server UTC `now`
 * (covering UTC-12 through UTC+14). Falls back to server UTC YYYY-MM-DD.
 */
export function resolveValidatedLocalDate(
  rawDate: unknown,
  now: Date = new Date()
): string {
  const serverTodayUtc = now.toISOString().slice(0, 10);
  if (typeof rawDate !== "string") return serverTodayUtc;
  const trimmed = rawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return serverTodayUtc;

  const parsedMs = Date.parse(`${trimmed}T00:00:00.000Z`);
  if (!Number.isFinite(parsedMs)) return serverTodayUtc;

  // Reject impossible dates like 2026-02-31
  const roundTrip = new Date(parsedMs).toISOString().slice(0, 10);
  if (roundTrip !== trimmed) return serverTodayUtc;

  const serverMidnightMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.round((parsedMs - serverMidnightMs) / 86_400_000);
  if (diffDays < -1 || diffDays > 1) return serverTodayUtc;
  return trimmed;
}

/**
 * Returns a concise label for the browser's current timezone (e.g. "CET", "GMT+1").
 */
export function formatLocalTimezoneLabel(now: Date = new Date()): string {
  if (typeof window === "undefined") return "UTC";
  try {
    const parts = new Intl.DateTimeFormat(undefined, {
      timeZoneName: "short",
    }).formatToParts(now);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value?.trim();
    if (tzPart) return tzPart;
  } catch {
    // Fall through to numeric offset formatting
  }
  const offset = getBrowserTzOffsetMinutes(now);
  if (offset === 0) return "UTC";
  const sign = offset > 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
}

/**
 * Formats a YYYY-MM-DD day key or full ISO timestamp into a short local date.
 */
export function formatLocalShortDate(isoOrDay: string): string {
  if (!isoOrDay) return "—";
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDay);
  const d = isDateOnly
    ? new Date(
        Number(isoOrDay.slice(0, 4)),
        Number(isoOrDay.slice(5, 7)) - 1,
        Number(isoOrDay.slice(8, 10))
      )
    : new Date(isoOrDay);
  if (Number.isNaN(d.getTime())) return isoOrDay;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
