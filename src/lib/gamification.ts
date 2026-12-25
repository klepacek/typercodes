export type TypingTierId =
  | "novice"
  | "coder"
  | "builder"
  | "hacker"
  | "swift"
  | "architect"
  | "mythical"
  | "godlike";

export type TierTone = "muted" | "text" | "accent";

export type TypingTierIconKind =
  | "sprout"
  | "code"
  | "wrench"
  | "terminal"
  | "zap"
  | "cpu"
  | "flame"
  | "crown";

export type UserTagIconKind =
  | TypingTierIconKind
  | "shield"
  | "award"
  | "star"
  | "bug"
  | "tag"
  | "heart"
  | "rocket";

export interface TypingTier {
  id: TypingTierId;
  label: string;
  minWpm: number;
  nextWpm: number | null;
  tone: TierTone;
  icon: TypingTierIconKind;
}

export const TYPING_TIERS: TypingTier[] = [
  { id: "novice", label: "Novice", minWpm: 0, nextWpm: 40, tone: "muted", icon: "sprout" },
  { id: "coder", label: "Coder", minWpm: 40, nextWpm: 60, tone: "muted", icon: "code" },
  { id: "builder", label: "Builder", minWpm: 60, nextWpm: 80, tone: "muted", icon: "wrench" },
  { id: "hacker", label: "Hacker", minWpm: 80, nextWpm: 100, tone: "text", icon: "terminal" },
  { id: "swift", label: "Swift", minWpm: 100, nextWpm: 120, tone: "text", icon: "zap" },
  { id: "architect", label: "Architect", minWpm: 120, nextWpm: 140, tone: "text", icon: "cpu" },
  { id: "mythical", label: "Mythical", minWpm: 140, nextWpm: 170, tone: "accent", icon: "flame" },
  { id: "godlike", label: "Godlike", minWpm: 170, nextWpm: null, tone: "accent", icon: "crown" },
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

const CREATOR_USERNAMES = new Set(["klepacek", "vojtikk"]);

export function isCreatorUsername(username: string): boolean {
  return CREATOR_USERNAMES.has(username.trim().toLowerCase());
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
  { id: "ten_runs", title: "Warming Up", description: "Complete 10 typing tests", icon: "flame", rarity: "common", target: 10 },
  { id: "fifty_runs", title: "Regular", description: "Complete 50 typing tests", icon: "award", rarity: "rare", target: 50 },
  { id: "hundred_runs", title: "Centurion", description: "Complete 100 typing tests", icon: "trophy", rarity: "epic", target: 100 },
  { id: "speed_60", title: "Builder Speed", description: "Reach 60 wpm on a ranked run", icon: "zap", rarity: "common", target: 60 },
  { id: "speed_100", title: "Triple Digits", description: "Break 100 wpm writing code", icon: "zap", rarity: "rare", target: 100 },
  { id: "speed_130", title: "Overclocked", description: "Reach 130 wpm on a ranked run", icon: "terminal", rarity: "epic", target: 130 },
  { id: "speed_160", title: "Top Speed", description: "Reach 160 wpm writing code", icon: "crown", rarity: "legendary", target: 160 },
  { id: "acc_99", title: "Steady Hands", description: "Reach 99% accuracy on a test", icon: "target", rarity: "rare", target: 99 },
  { id: "acc_100", title: "Zero Bugs", description: "Finish a test at 100% accuracy", icon: "target", rarity: "epic", target: 100 },
  { id: "polyglot_3", title: "Polyglot", description: "Type in 3 different languages", icon: "code", rarity: "common", target: 3 },
  { id: "polyglot_8", title: "Full-Stack", description: "Type in 8 different languages", icon: "terminal", rarity: "epic", target: 8 },
  { id: "github_explorer", title: "Open Source", description: "Complete a live GitHub repo run", icon: "git", rarity: "rare", target: 1 },
  { id: "marathon_30", title: "Deep Work", description: "Spend 30 minutes typing code", icon: "clock", rarity: "rare", target: 30 },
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
  const grantedSet = new Set(input.grantedIds ?? []);
  const revokedSet = new Set(input.revokedIds ?? []);

  const progressMap: Record<string, { earned: boolean; progress: number }> = {
    creator: { earned: isCreator, progress: isCreator ? 1 : 0 },
    first_run: { earned: input.totalTests >= 1, progress: Math.min(1, input.totalTests) },
    ten_runs: { earned: input.totalTests >= 10, progress: Math.min(10, input.totalTests) },
    fifty_runs: { earned: input.totalTests >= 50, progress: Math.min(50, input.totalTests) },
    hundred_runs: { earned: input.totalTests >= 100, progress: Math.min(100, input.totalTests) },
    speed_60: { earned: input.bestWpm >= 60, progress: Math.min(60, Math.round(input.bestWpm)) },
    speed_100: { earned: input.bestWpm >= 100, progress: Math.min(100, Math.round(input.bestWpm)) },
    speed_130: { earned: input.bestWpm >= 130, progress: Math.min(130, Math.round(input.bestWpm)) },
    speed_160: { earned: input.bestWpm >= 160, progress: Math.min(160, Math.round(input.bestWpm)) },
    acc_99: { earned: input.maxAccuracy >= 99, progress: Math.min(99, Math.floor(input.maxAccuracy)) },
    acc_100: { earned: input.maxAccuracy >= 100, progress: input.maxAccuracy >= 100 ? 100 : Math.floor(input.maxAccuracy) },
    polyglot_3: { earned: input.distinctLanguages >= 3, progress: Math.min(3, input.distinctLanguages) },
    polyglot_8: { earned: input.distinctLanguages >= 8, progress: Math.min(8, input.distinctLanguages) },
    github_explorer: { earned: input.githubTests >= 1, progress: Math.min(1, input.githubTests) },
    marathon_30: { earned: mins >= 30, progress: Math.min(30, mins) },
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
