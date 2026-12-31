export type TypingTierId =
  | "novice"
  | "coder"
  | "builder"
  | "hacker"
  | "swift"
  | "architect"
  | "mythical"
  | "legend"
  | "immortal"
  | "godlike"
  | "transcendent"
  | "celestial"
  | "ethereal"
  | "quantum"
  | "singularity"
  | "apex"
  | "omniscient";

export type TierTone = "muted" | "text" | "accent";

export type TypingTierIconKind =
  | "sprout"
  | "code"
  | "wrench"
  | "terminal"
  | "zap"
  | "cpu"
  | "flame"
  | "crown"
  | "star"
  | "rocket"
  | "gem"
  | "sparkles"
  | "orbit"
  | "atom"
  | "infinity"
  | "trophy"
  | "swords";

export type UserTagIconKind =
  | TypingTierIconKind
  | "shield"
  | "award"
  | "bug"
  | "tag"
  | "heart";

export interface TypingTier {
  id: TypingTierId;
  label: string;
  minWpm: number;
  nextWpm: number | null;
  tone: TierTone;
  icon: TypingTierIconKind;
}

export const TYPING_TIERS: TypingTier[] = [
  { id: "novice", label: "Novice", minWpm: 0, nextWpm: 25, tone: "muted", icon: "sprout" },
  { id: "coder", label: "Coder", minWpm: 25, nextWpm: 40, tone: "muted", icon: "code" },
  { id: "builder", label: "Builder", minWpm: 40, nextWpm: 55, tone: "muted", icon: "wrench" },
  { id: "hacker", label: "Hacker", minWpm: 55, nextWpm: 70, tone: "text", icon: "terminal" },
  { id: "swift", label: "Swift", minWpm: 70, nextWpm: 85, tone: "text", icon: "zap" },
  { id: "architect", label: "Architect", minWpm: 85, nextWpm: 100, tone: "text", icon: "cpu" },
  { id: "mythical", label: "Mythical", minWpm: 100, nextWpm: 115, tone: "accent", icon: "flame" },
  { id: "legend", label: "Legend", minWpm: 115, nextWpm: 130, tone: "accent", icon: "star" },
  { id: "immortal", label: "Immortal", minWpm: 130, nextWpm: 150, tone: "accent", icon: "rocket" },
  { id: "godlike", label: "Godlike", minWpm: 150, nextWpm: 175, tone: "accent", icon: "crown" },
  { id: "transcendent", label: "Transcendent", minWpm: 175, nextWpm: 200, tone: "accent", icon: "gem" },
  { id: "celestial", label: "Celestial", minWpm: 200, nextWpm: 230, tone: "accent", icon: "sparkles" },
  { id: "ethereal", label: "Ethereal", minWpm: 230, nextWpm: 260, tone: "accent", icon: "orbit" },
  { id: "quantum", label: "Quantum", minWpm: 260, nextWpm: 300, tone: "accent", icon: "atom" },
  { id: "singularity", label: "Singularity", minWpm: 300, nextWpm: 350, tone: "accent", icon: "infinity" },
  { id: "apex", label: "Apex", minWpm: 350, nextWpm: 400, tone: "accent", icon: "trophy" },
  { id: "omniscient", label: "Omniscient", minWpm: 400, nextWpm: null, tone: "accent", icon: "swords" },
];

export function inferCustomTagIcon(tag: string): UserTagIconKind {
  const s = tag.trim().toLowerCase();
  if (/og|early|founder|alpha|beta|legacy/.test(s)) return "award";
  if (/year|streak|fire|flame|daily|365/.test(s)) return "flame";
  if (/admin|mod|staff|guard|sec/.test(s)) return "shield";
  if (/bug|hunter|fix/.test(s)) return "bug";
  if (/vip|pro|top|star|champ|mvp/.test(s)) return "star";
  if (/fast|speed|turbo|swift|flash/.test(s)) return "zap";
  if (/support|donor|sponsor|heart|patron/.test(s)) return "heart";
  if (/rocket|launch|boost/.test(s)) return "rocket";
  if (/dev|code|hacker|eng|rust|ts|py|go/.test(s)) return "code";
  return "tag";
}

export function describeUserTag(params: {
  label: string;
  rgb?: boolean;
  description?: string;
}): { heading: string; detail: string } {
  const label = params.label.trim();
  if (params.description && params.description.trim()) {
    return { heading: label, detail: params.description.trim() };
  }
  const lower = label.toLowerCase();

  if (lower === "creator") {
    return {
      heading: "Creator",
      detail: "Founder & creator of typer.codes",
    };
  }
  if (lower === "admin") {
    return {
      heading: "Admin",
      detail: "Platform moderator & administrator",
    };
  }
  if (lower === "og") {
    return {
      heading: "OG",
      detail: "Early community member (joined before Feb 1, 2027)",
    };
  }

  const tier = TYPING_TIERS.find(
    (t) => t.label.toLowerCase() === lower || t.id === lower
  );
  if (tier) {
    const range =
      tier.nextWpm !== null
        ? `${tier.minWpm}–${tier.nextWpm - 1} wpm`
        : `${tier.minWpm}+ wpm`;
    if (params.rgb) {
      return {
        heading: `#1 Overall · ${tier.label}`,
        detail: `Current #1 on the leaderboard · ${range} rank`,
      };
    }
    return {
      heading: `${tier.label} Rank`,
      detail: `Unlocked by reaching ${range} on a ranked run`,
    };
  }

  if (/support|donor|sponsor|patron/.test(lower)) {
    return {
      heading: label,
      detail: "Supporter who helped fund or playtest typer.codes",
    };
  }
  if (/og|early|founder|alpha|beta|legacy/.test(lower)) {
    return {
      heading: label,
      detail: "Early adopter & OG community member",
    };
  }
  if (/bug|hunter/.test(lower)) {
    return {
      heading: label,
      detail: "Reported bugs and helped improve typer.codes",
    };
  }
  if (/mod|staff/.test(lower)) {
    return {
      heading: label,
      detail: "Community moderator on typer.codes",
    };
  }

  return {
    heading: label,
    detail: "Special badge awarded by admin",
  };
}

export function tierBadgeClass(_tone?: TierTone): string {
  return "bg-[var(--main)] text-[var(--bg)] border-transparent font-medium";
}

export function getTypingTier(bestWpm: number): TypingTier {
  let matched = TYPING_TIERS[0]!;
  for (const t of TYPING_TIERS) {
    if (bestWpm >= t.minWpm) matched = t;
  }
  return matched;
}

export function resolveTypingTier(bestWpm: number, levelOverride?: string | null): TypingTier {
  const clean = (levelOverride || "").trim().toLowerCase();
  if (clean) {
    const found = TYPING_TIERS.find((t) => t.id === clean);
    if (found) return found;
  }
  return getTypingTier(bestWpm);
}

export function getNextTierId(currentId: TypingTierId): TypingTierId | null {
  const idx = TYPING_TIERS.findIndex((t) => t.id === currentId);
  if (idx === -1 || idx >= TYPING_TIERS.length - 1) return null;
  return TYPING_TIERS[idx + 1]!.id;
}

export function isValidTierId(val: string): val is TypingTierId {
  return TYPING_TIERS.some((t) => t.id === val);
}

const CREATOR_USERNAMES = new Set(["klepacek", "vojtikk", "kecap"]);

export function isCreatorUsername(username: string): boolean {
  return CREATOR_USERNAMES.has(username.trim().toLowerCase());
}

export const OG_AUTO_GRANT_UNTIL_ISO = "2027-02-01T00:00:00.000Z";

export function isWithinOgAutoGrantWindow(date: Date = new Date()): boolean {
  return date.getTime() < Date.parse(OG_AUTO_GRANT_UNTIL_ISO);
}

export type AchievementRarity = "common" | "rare" | "epic" | "legendary";
export type AchievementIconKind =
  | "zap"
  | "target"
  | "trophy"
  | "flame"
  | "code"
  | "git"
  | "clock"
  | "crown"
  | "award"
  | "terminal";

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: AchievementIconKind;
  rarity: AchievementRarity;
  target: number;
}

export const ALL_ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: "creator", title: "Creator", description: "Founder of typer.codes", icon: "crown", rarity: "legendary", target: 1 },
  { id: "first_run", title: "Hello World", description: "Complete your first ranked test", icon: "code", rarity: "common", target: 1 },
  { id: "ten_runs", title: "Warming Up", description: "Complete 5 typing tests", icon: "flame", rarity: "common", target: 5 },
  { id: "fifty_runs", title: "Regular", description: "Complete 25 typing tests", icon: "award", rarity: "rare", target: 25 },
  { id: "hundred_runs", title: "Veteran", description: "Complete 50 typing tests", icon: "trophy", rarity: "epic", target: 50 },
  { id: "runs_100", title: "Centurion", description: "Complete 100 ranked tests", icon: "trophy", rarity: "rare", target: 100 },
  { id: "runs_250", title: "Compiler", description: "Complete 250 ranked tests", icon: "trophy", rarity: "epic", target: 250 },
  { id: "runs_500", title: "Kernel Hacker", description: "Complete 500 ranked tests", icon: "terminal", rarity: "epic", target: 500 },
  { id: "runs_1000", title: "10x Engineer", description: "Complete 1000 ranked tests", icon: "crown", rarity: "legendary", target: 1000 },
  { id: "speed_60", title: "Builder Speed", description: "Reach 40 wpm on a ranked run", icon: "zap", rarity: "common", target: 40 },
  { id: "speed_100", title: "Flow State", description: "Reach 60 wpm writing code", icon: "zap", rarity: "rare", target: 60 },
  { id: "speed_130", title: "Overclocked", description: "Reach 80 wpm on a ranked run", icon: "terminal", rarity: "epic", target: 80 },
  { id: "speed_160", title: "Triple Digits", description: "Break 100 wpm writing code", icon: "crown", rarity: "legendary", target: 100 },
  { id: "speed_120", title: "Supersonic", description: "Reach 120 wpm on a ranked run", icon: "zap", rarity: "epic", target: 120 },
  { id: "speed_150", title: "Godspeed", description: "Reach 150 wpm on a ranked run", icon: "flame", rarity: "epic", target: 150 },
  { id: "speed_180", title: "Light Speed", description: "Reach 180 wpm on a ranked run", icon: "zap", rarity: "legendary", target: 180 },
  { id: "speed_220", title: "Beyond Human", description: "Reach 220 wpm on a ranked run", icon: "crown", rarity: "legendary", target: 220 },
  { id: "acc_99", title: "Steady Hands", description: "Reach 97% accuracy on a test", icon: "target", rarity: "rare", target: 97 },
  { id: "acc_100", title: "Zero Bugs", description: "Finish a test at 100% accuracy", icon: "target", rarity: "epic", target: 100 },
  { id: "perfect_5", title: "Perfectionist", description: "Complete 5 perfect runs (100% acc, 10s+)", icon: "target", rarity: "rare", target: 5 },
  { id: "perfect_25", title: "Surgical Precision", description: "Complete 25 perfect runs (100% acc, 10s+)", icon: "target", rarity: "epic", target: 25 },
  { id: "cons_90", title: "Metronome", description: "Reach 90% consistency on a 15s+ test", icon: "award", rarity: "rare", target: 90 },
  { id: "cons_95", title: "Clockwork", description: "Reach 95% consistency on a 15s+ test", icon: "award", rarity: "epic", target: 95 },
  { id: "polyglot_3", title: "Polyglot", description: "Type in 3 different languages", icon: "code", rarity: "common", target: 3 },
  { id: "polyglot_8", title: "Full-Stack", description: "Type in 5 different languages", icon: "terminal", rarity: "epic", target: 5 },
  { id: "polyglot_10", title: "Language Collector", description: "Type in 10 different languages", icon: "code", rarity: "rare", target: 10 },
  { id: "polyglot_20", title: "Syntax Master", description: "Type in 20 different languages", icon: "terminal", rarity: "epic", target: 20 },
  { id: "polyglot_40", title: "Polyglot God", description: "Type in all 40 languages", icon: "crown", rarity: "legendary", target: 40 },
  { id: "github_explorer", title: "Open Source", description: "Complete a live GitHub repo run", icon: "git", rarity: "rare", target: 1 },
  { id: "github_10", title: "Repo Diver", description: "Complete 10 live GitHub repo runs", icon: "git", rarity: "rare", target: 10 },
  { id: "github_50", title: "Maintainer", description: "Complete 50 live GitHub repo runs", icon: "git", rarity: "epic", target: 50 },
  { id: "marathon_30", title: "Deep Work", description: "Spend 15 minutes typing code", icon: "clock", rarity: "rare", target: 15 },
  { id: "marathon_60", title: "Hour of Code", description: "Spend 60 minutes typing code", icon: "clock", rarity: "rare", target: 60 },
  { id: "marathon_300", title: "Grindset", description: "Spend 5 hours typing code", icon: "clock", rarity: "epic", target: 300 },
  { id: "marathon_1440", title: "No Sleep", description: "Spend 24 hours typing code", icon: "clock", rarity: "legendary", target: 1440 },
  { id: "streak_3", title: "Three-Peat", description: "Reach a 3 day typing streak", icon: "flame", rarity: "common", target: 3 },
  { id: "streak_7", title: "Week Warrior", description: "Reach a 7 day typing streak", icon: "flame", rarity: "rare", target: 7 },
  { id: "streak_30", title: "Monthly Habit", description: "Reach a 30 day typing streak", icon: "flame", rarity: "epic", target: 30 },
  { id: "streak_100", title: "Unbreakable", description: "Reach a 100 day typing streak", icon: "crown", rarity: "legendary", target: 100 },
  { id: "daily_1", title: "Daily Grinder", description: "Complete a daily challenge", icon: "award", rarity: "common", target: 1 },
  { id: "daily_7", title: "Daily Devotee", description: "Complete 7 daily challenges", icon: "award", rarity: "rare", target: 7 },
  { id: "daily_30", title: "Calendar Master", description: "Complete 30 daily challenges", icon: "trophy", rarity: "epic", target: 30 },
];

export interface AchievementItem extends AchievementDef {
  unlocked: boolean;
  progress: number;
  source: "earned" | "granted" | "revoked" | "locked";
}

export interface AchievementStatsInput {
  username: string;
  totalTests: number;
  bestWpm: number;
  maxAccuracy: number;
  totalTimeSec: number;
  distinctLanguages: number;
  githubTests: number;
  perfectRuns?: number;
  maxConsistency?: number;
  longestStreak?: number;
  dailyTests?: number;
  grantedIds?: string[];
  revokedIds?: string[];
}

export function parseIdList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.filter((v): v is string => typeof v === "string" && v.length > 0)));
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(new Set(parsed.filter((v): v is string => typeof v === "string" && v.length > 0)));
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function computeAchievements(input: AchievementStatsInput): AchievementItem[] {
  const isCreator = isCreatorUsername(input.username);
  const mins = Math.floor(input.totalTimeSec / 60);
  const perfectRuns = Math.max(0, Math.floor(input.perfectRuns ?? 0));
  const maxConsistency = Math.max(0, Number(input.maxConsistency ?? 0));
  const longestStreak = Math.max(0, Math.floor(input.longestStreak ?? 0));
  const dailyTests = Math.max(0, Math.floor(input.dailyTests ?? 0));
  const grantedSet = new Set(input.grantedIds ?? []);
  const revokedSet = new Set(input.revokedIds ?? []);

  const progressMap: Record<string, { earned: boolean; progress: number }> = {
    creator: { earned: isCreator, progress: isCreator ? 1 : 0 },
    first_run: { earned: input.totalTests >= 1, progress: Math.min(1, input.totalTests) },
    ten_runs: { earned: input.totalTests >= 5, progress: Math.min(5, input.totalTests) },
    fifty_runs: { earned: input.totalTests >= 25, progress: Math.min(25, input.totalTests) },
    hundred_runs: { earned: input.totalTests >= 50, progress: Math.min(50, input.totalTests) },
    runs_100: { earned: input.totalTests >= 100, progress: Math.min(100, input.totalTests) },
    runs_250: { earned: input.totalTests >= 250, progress: Math.min(250, input.totalTests) },
    runs_500: { earned: input.totalTests >= 500, progress: Math.min(500, input.totalTests) },
    runs_1000: { earned: input.totalTests >= 1000, progress: Math.min(1000, input.totalTests) },
    speed_60: { earned: input.bestWpm >= 40, progress: Math.min(40, Math.round(input.bestWpm)) },
    speed_100: { earned: input.bestWpm >= 60, progress: Math.min(60, Math.round(input.bestWpm)) },
    speed_130: { earned: input.bestWpm >= 80, progress: Math.min(80, Math.round(input.bestWpm)) },
    speed_160: { earned: input.bestWpm >= 100, progress: Math.min(100, Math.round(input.bestWpm)) },
    speed_120: { earned: input.bestWpm >= 120, progress: Math.min(120, Math.round(input.bestWpm)) },
    speed_150: { earned: input.bestWpm >= 150, progress: Math.min(150, Math.round(input.bestWpm)) },
    speed_180: { earned: input.bestWpm >= 180, progress: Math.min(180, Math.round(input.bestWpm)) },
    speed_220: { earned: input.bestWpm >= 220, progress: Math.min(220, Math.round(input.bestWpm)) },
    acc_99: { earned: input.maxAccuracy >= 97, progress: Math.min(97, Math.floor(input.maxAccuracy)) },
    acc_100: { earned: input.maxAccuracy >= 100, progress: input.maxAccuracy >= 100 ? 100 : Math.floor(input.maxAccuracy) },
    perfect_5: { earned: perfectRuns >= 5, progress: Math.min(5, perfectRuns) },
    perfect_25: { earned: perfectRuns >= 25, progress: Math.min(25, perfectRuns) },
    cons_90: { earned: maxConsistency >= 90, progress: Math.min(90, Math.floor(maxConsistency)) },
    cons_95: { earned: maxConsistency >= 95, progress: Math.min(95, Math.floor(maxConsistency)) },
    polyglot_3: { earned: input.distinctLanguages >= 3, progress: Math.min(3, input.distinctLanguages) },
    polyglot_8: { earned: input.distinctLanguages >= 5, progress: Math.min(5, input.distinctLanguages) },
    polyglot_10: { earned: input.distinctLanguages >= 10, progress: Math.min(10, input.distinctLanguages) },
    polyglot_20: { earned: input.distinctLanguages >= 20, progress: Math.min(20, input.distinctLanguages) },
    polyglot_40: { earned: input.distinctLanguages >= 40, progress: Math.min(40, input.distinctLanguages) },
    github_explorer: { earned: input.githubTests >= 1, progress: Math.min(1, input.githubTests) },
    github_10: { earned: input.githubTests >= 10, progress: Math.min(10, input.githubTests) },
    github_50: { earned: input.githubTests >= 50, progress: Math.min(50, input.githubTests) },
    marathon_30: { earned: mins >= 15, progress: Math.min(15, mins) },
    marathon_60: { earned: mins >= 60, progress: Math.min(60, mins) },
    marathon_300: { earned: mins >= 300, progress: Math.min(300, mins) },
    marathon_1440: { earned: mins >= 1440, progress: Math.min(1440, mins) },
    streak_3: { earned: longestStreak >= 3, progress: Math.min(3, longestStreak) },
    streak_7: { earned: longestStreak >= 7, progress: Math.min(7, longestStreak) },
    streak_30: { earned: longestStreak >= 30, progress: Math.min(30, longestStreak) },
    streak_100: { earned: longestStreak >= 100, progress: Math.min(100, longestStreak) },
    daily_1: { earned: dailyTests >= 1, progress: Math.min(1, dailyTests) },
    daily_7: { earned: dailyTests >= 7, progress: Math.min(7, dailyTests) },
    daily_30: { earned: dailyTests >= 30, progress: Math.min(30, dailyTests) },
  };

  return ALL_ACHIEVEMENT_DEFS.filter((def) => def.id !== "creator" || isCreator || grantedSet.has("creator")).map(
    (def) => {
      const stat = progressMap[def.id] ?? { earned: false, progress: 0 };
      const isRevoked = revokedSet.has(def.id);
      const isGranted = grantedSet.has(def.id);

      let unlocked = stat.earned;
      let source: AchievementItem["source"] = stat.earned ? "earned" : "locked";
      if (isRevoked) {
        unlocked = false;
        source = "revoked";
      } else if (isGranted) {
        unlocked = true;
        source = "granted";
      }

      return {
        ...def,
        unlocked,
        progress: unlocked ? def.target : stat.progress,
        source,
      };
    }
  );
}
