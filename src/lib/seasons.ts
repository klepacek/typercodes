import {
  DEFAULT_SEASONAL_SETTINGS,
  type ActiveSeasonId,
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

export function sanitizeSeasonalSettings(
  raw: unknown,
  fallback: SeasonalSettings = DEFAULT_SEASONAL_SETTINGS
): SeasonalSettings {
  if (!raw || typeof raw !== "object") {
    return { ...fallback };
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
