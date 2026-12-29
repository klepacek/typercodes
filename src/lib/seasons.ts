import {
  DEFAULT_SEASONAL_SCHEDULE,
  DEFAULT_SEASONAL_SETTINGS,
  type ActiveSeasonId,
  type SeasonalSchedule,
  type SeasonalSettings,
  type SeasonId,
} from "./types";

export interface SeasonDefinition {
  id: ActiveSeasonId;
  name: string;
  badgeLabel: string;
  description: string;
  accent: string;
  confettiColors: [string, string, string, string];
  ambientLabel: string;
}

export const SEASONS: SeasonDefinition[] = [
  {
    id: "christmas",
    name: "christmas",
    badgeLabel: "christmas",
    description: "pine, frost & fireside palettes with soft drifting snow",
    accent: "#d9534f",
    confettiColors: ["#d9534f", "#3f9c6b", "#f0c869", "#eef4f8"],
    ambientLabel: "crystalline snowflakes",
  },
  {
    id: "new-year",
    name: "new year's",
    badgeLabel: "new year",
    description: "champagne, firework neon & aurora themes with gentle stardust",
    accent: "#f3cf7a",
    confettiColors: ["#f3cf7a", "#7ee8fa", "#e879f9", "#ffffff"],
    ambientLabel: "mini fireworks",
  },
  {
    id: "halloween",
    name: "halloween",
    badgeLabel: "halloween",
    description: "jack-o'-lantern, witching hour & crimson crypt with rising embers",
    accent: "#ff8c24",
    confettiColors: ["#ff8c24", "#a855f7", "#e11d48", "#f7f1e3"],
    ambientLabel: "drifting ghosts & bats",
  },
  {
    id: "summer",
    name: "summer",
    badgeLabel: "summer",
    description: "palm sunset, lagoon & citrus light with warm firefly bokeh",
    accent: "#ff9e5e",
    confettiColors: ["#ff9e5e", "#2dd4bf", "#fde047", "#fff7ed"],
    ambientLabel: "suns & coastal waves",
  },
  {
    id: "spring",
    name: "spring",
    badgeLabel: "spring",
    description: "sakura dusk & matcha blossom with tumbling petals",
    accent: "#f4a7b9",
    confettiColors: ["#f4a7b9", "#a7f3d0", "#fde68a", "#fff1f2"],
    ambientLabel: "sakura flowers & petals",
  },
  {
    id: "valentines",
    name: "valentine's",
    badgeLabel: "valentine's",
    description: "velvet rose & rose quartz with subtle floating hearts",
    accent: "#fb7185",
    confettiColors: ["#fb7185", "#f9a8d4", "#fecdd3", "#ffe4e6"],
    ambientLabel: "floating hearts",
  },
];

export const SEASON_MAP: Record<ActiveSeasonId, SeasonDefinition> = Object.fromEntries(
  SEASONS.map((s) => [s.id, s])
) as Record<ActiveSeasonId, SeasonDefinition>;

export const VALID_SEASON_IDS = new Set<SeasonId>([
  "none",
  ...SEASONS.map((s) => s.id),
]);

export function isValidSeasonId(value: unknown): value is SeasonId {
  return typeof value === "string" && VALID_SEASON_IDS.has(value as SeasonId);
}

const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const SCHEDULE_PRIORITY: ActiveSeasonId[] = [
  "new-year",
  "christmas",
  "halloween",
  "valentines",
  "spring",
  "summer",
];

export function isValidMonthDay(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = value.trim().match(/^(\d{2})-(\d{2})$/);
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= MONTH_DAYS[month - 1]!;
}

export function isMonthDayInRange(mmdd: string, start: string, end: string): boolean {
  if (start <= end) {
    return mmdd >= start && mmdd <= end;
  }
  // Wraps across year boundary (e.g. 12-30 -> 01-04)
  return mmdd >= start || mmdd <= end;
}

export function getUtcMonthDay(now: Date = new Date()): string {
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return `${mm}-${dd}`;
}

export function getLocalMonthDay(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${mm}-${dd}`;
}

export function formatMonthDay(mmdd: string): string {
  if (!isValidMonthDay(mmdd)) return mmdd;
  const [mStr, dStr] = mmdd.split("-");
  const month = Number(mStr);
  const day = Number(dStr);
  return `${MONTH_NAMES[month - 1]} ${day}`;
}

export function getScheduledSeason(
  schedule: SeasonalSchedule,
  now: Date = new Date()
): SeasonId {
  const today = getLocalMonthDay(now);
  for (const id of SCHEDULE_PRIORITY) {
    const win = schedule[id];
    if (win?.enabled && isValidMonthDay(win.start) && isValidMonthDay(win.end)) {
      if (isMonthDayInRange(today, win.start, win.end)) {
        return id;
      }
    }
  }
  return "none";
}

export function resolveEffectiveSeason(
  seasonal?: SeasonalSettings | null,
  now: Date = new Date()
): SeasonId {
  if (!seasonal) return "none";
  if (seasonal.autoSchedule) {
    return getScheduledSeason(seasonal.schedule ?? DEFAULT_SEASONAL_SCHEDULE, now);
  }
  return seasonal.activeSeason;
}

function sanitizeSchedule(
  raw: unknown,
  fallback: SeasonalSchedule
): SeasonalSchedule {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result = {} as SeasonalSchedule;
  for (const s of SEASONS) {
    const id = s.id;
    const fb = fallback[id] ?? DEFAULT_SEASONAL_SCHEDULE[id];
    const entry =
      src[id] && typeof src[id] === "object"
        ? (src[id] as Record<string, unknown>)
        : {};
    result[id] = {
      enabled: typeof entry.enabled === "boolean" ? entry.enabled : fb.enabled,
      start: isValidMonthDay(entry.start) ? entry.start.trim() : fb.start,
      end: isValidMonthDay(entry.end) ? entry.end.trim() : fb.end,
    };
  }
  return result;
}

export function sanitizeSeasonalSettings(
  raw: unknown,
  fallback: SeasonalSettings = DEFAULT_SEASONAL_SETTINGS
): SeasonalSettings {
  if (!raw || typeof raw !== "object") {
    return {
      ...fallback,
      schedule: sanitizeSchedule(fallback.schedule, DEFAULT_SEASONAL_SCHEDULE),
    };
  }
  const obj = raw as Record<string, unknown>;
  const activeSeason = isValidSeasonId(obj.activeSeason)
    ? obj.activeSeason
    : fallback.activeSeason;
  const customLabel =
    typeof obj.customLabel === "string"
      ? obj.customLabel.trim().slice(0, 28)
      : fallback.customLabel;
  return {
    activeSeason,
    autoSchedule:
      typeof obj.autoSchedule === "boolean" ? obj.autoSchedule : fallback.autoSchedule,
    schedule: sanitizeSchedule(obj.schedule, fallback.schedule ?? DEFAULT_SEASONAL_SCHEDULE),
    limitedThemes:
      typeof obj.limitedThemes === "boolean" ? obj.limitedThemes : fallback.limitedThemes,
    ambientEffects:
      typeof obj.ambientEffects === "boolean" ? obj.ambientEffects : fallback.ambientEffects,
    festiveConfetti:
      typeof obj.festiveConfetti === "boolean" ? obj.festiveConfetti : fallback.festiveConfetti,
    headerBadge:
      typeof obj.headerBadge === "boolean" ? obj.headerBadge : fallback.headerBadge,
    seasonalSnippets:
      typeof obj.seasonalSnippets === "boolean"
        ? obj.seasonalSnippets
        : fallback.seasonalSnippets,
    customLabel,
  };
}
