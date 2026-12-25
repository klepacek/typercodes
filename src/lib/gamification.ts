export type TypingTierId =
  | "novice"
  | "coder"
  | "builder"
  | "hacker"
  | "swift"
  | "architect"
  | "mythical"
  | "godlike";

export interface TypingTier {
  id: TypingTierId;
  label: string;
  minWpm: number;
  nextWpm: number | null;
  bg: string;
  text: string;
  border: string;
}

export const TYPING_TIERS: TypingTier[] = [
  {
    id: "novice",
    label: "Novice",
    minWpm: 0,
    nextWpm: 40,
    bg: "rgba(100, 102, 105, 0.22)",
    text: "#a1a1aa",
    border: "rgba(161, 161, 170, 0.35)",
  },
  {
    id: "coder",
    label: "Coder",
    minWpm: 40,
    nextWpm: 60,
    bg: "rgba(74, 222, 128, 0.14)",
    text: "#86efac",
    border: "rgba(74, 222, 128, 0.35)",
  },
  {
    id: "builder",
    label: "Builder",
    minWpm: 60,
    nextWpm: 80,
    bg: "rgba(45, 212, 191, 0.14)",
    text: "#5eead4",
    border: "rgba(45, 212, 191, 0.35)",
  },
  {
    id: "hacker",
    label: "Hacker",
    minWpm: 80,
    nextWpm: 100,
    bg: "rgba(96, 165, 250, 0.16)",
    text: "#93c5fd",
    border: "rgba(96, 165, 250, 0.38)",
  },
  {
    id: "swift",
    label: "Swift",
    minWpm: 100,
    nextWpm: 120,
    bg: "rgba(56, 189, 248, 0.18)",
    text: "#7dd3fc",
    border: "rgba(56, 189, 248, 0.42)",
  },
  {
    id: "architect",
    label: "Architect",
    minWpm: 120,
    nextWpm: 140,
    bg: "rgba(251, 146, 60, 0.16)",
    text: "#fdba74",
    border: "rgba(251, 146, 60, 0.4)",
  },
  {
    id: "mythical",
    label: "Mythical",
    minWpm: 140,
    nextWpm: 170,
    bg: "rgba(167, 139, 250, 0.2)",
    text: "#c4b5fd",
    border: "rgba(167, 139, 250, 0.45)",
  },
  {
    id: "godlike",
    label: "Godlike",
    minWpm: 170,
    nextWpm: null,
    bg: "rgba(226, 183, 20, 0.2)",
    text: "#e2b714",
    border: "rgba(226, 183, 20, 0.55)",
  },
];

export function getTypingTier(bestWpm: number): TypingTier {
  let matched = TYPING_TIERS[0]!;
  for (const t of TYPING_TIERS) {
    if (bestWpm >= t.minWpm) matched = t;
  }
  return matched;
}

export function isCreatorUsername(username: string): boolean {
  return username.trim().toLowerCase() === "vojtikk";
}

export type AchievementRarity = "common" | "rare" | "epic" | "legendary";

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  icon: "zap" | "target" | "trophy" | "flame" | "code" | "git" | "clock" | "crown" | "award" | "sparkles";
  rarity: AchievementRarity;
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface AchievementStatsInput {
  username: string;
  totalTests: number;
  bestWpm: number;
  maxAccuracy: number;
  totalTimeSec: number;
  distinctLanguages: number;
  githubTests: number;
}

export function computeAchievements(input: AchievementStatsInput): AchievementItem[] {
  const isCreator = isCreatorUsername(input.username);
  const mins = Math.floor(input.totalTimeSec / 60);

  const list: AchievementItem[] = [
    {
      id: "first_run",
      title: "Hello World",
      description: "Complete your first ranked code typing test.",
      icon: "code",
      rarity: "common",
      unlocked: input.totalTests >= 1,
      progress: Math.min(1, input.totalTests),
      target: 1,
    },
    {
      id: "ten_runs",
      title: "Warming Up",
      description: "Complete 10 typing tests.",
      icon: "flame",
      rarity: "common",
      unlocked: input.totalTests >= 10,
      progress: Math.min(10, input.totalTests),
      target: 10,
    },
    {
      id: "fifty_runs",
      title: "Keyboard Regular",
      description: "Complete 50 typing tests.",
      icon: "award",
      rarity: "rare",
      unlocked: input.totalTests >= 50,
      progress: Math.min(50, input.totalTests),
      target: 50,
    },
    {
      id: "hundred_runs",
      title: "Centurion",
      description: "Complete 100 typing tests.",
      icon: "trophy",
      rarity: "epic",
      unlocked: input.totalTests >= 100,
      progress: Math.min(100, input.totalTests),
      target: 100,
    },
    {
      id: "speed_60",
      title: "Builder Speed",
      description: "Reach 60 WPM on a ranked run.",
      icon: "zap",
      rarity: "common",
      unlocked: input.bestWpm >= 60,
      progress: Math.min(60, Math.round(input.bestWpm)),
      target: 60,
    },
    {
      id: "speed_100",
      title: "Triple Digits",
      description: "Break 100 WPM writing real code.",
      icon: "zap",
      rarity: "rare",
      unlocked: input.bestWpm >= 100,
      progress: Math.min(100, Math.round(input.bestWpm)),
      target: 100,
    },
    {
      id: "speed_130",
      title: "Overclocked",
      description: "Reach 130 WPM on a ranked run.",
      icon: "sparkles",
      rarity: "epic",
      unlocked: input.bestWpm >= 130,
      progress: Math.min(130, Math.round(input.bestWpm)),
      target: 130,
    },
    {
      id: "speed_160",
      title: "Mechanical God",
      description: "Reach 160 WPM writing code.",
      icon: "crown",
      rarity: "legendary",
      unlocked: input.bestWpm >= 160,
      progress: Math.min(160, Math.round(input.bestWpm)),
      target: 160,
    },
    {
      id: "acc_99",
      title: "Laser Focus",
      description: "Achieve 99%+ accuracy on a completed test.",
      icon: "target",
      rarity: "rare",
      unlocked: input.maxAccuracy >= 99,
      progress: Math.min(99, Math.floor(input.maxAccuracy)),
      target: 99,
    },
    {
      id: "acc_100",
      title: "Zero Bugs",
      description: "Finish a test with 100% accuracy.",
      icon: "target",
      rarity: "epic",
      unlocked: input.maxAccuracy >= 100,
      progress: input.maxAccuracy >= 100 ? 100 : Math.floor(input.maxAccuracy),
      target: 100,
    },
    {
      id: "polyglot_3",
      title: "Polyglot",
      description: "Record runs in 3 different languages.",
      icon: "code",
      rarity: "common",
      unlocked: input.distinctLanguages >= 3,
      progress: Math.min(3, input.distinctLanguages),
      target: 3,
    },
    {
      id: "polyglot_8",
      title: "Full-Stack Master",
      description: "Record runs in 8 different languages.",
      icon: "sparkles",
      rarity: "epic",
      unlocked: input.distinctLanguages >= 8,
      progress: Math.min(8, input.distinctLanguages),
      target: 8,
    },
    {
      id: "github_explorer",
      title: "Open Source",
      description: "Complete a run using live GitHub repo code.",
      icon: "git",
      rarity: "rare",
      unlocked: input.githubTests >= 1,
      progress: Math.min(1, input.githubTests),
      target: 1,
    },
    {
      id: "marathon_30",
      title: "Deep Work",
      description: "Spend 30 total minutes typing code.",
      icon: "clock",
      rarity: "rare",
      unlocked: mins >= 30,
      progress: Math.min(30, mins),
      target: 30,
    },
  ];

  if (isCreator) {
    list.unshift({
      id: "creator",
      title: "Creator",
      description: "Founder and architect of typer.codes.",
      icon: "crown",
      rarity: "legendary",
      unlocked: true,
      progress: 1,
      target: 1,
    });
  }

  return list;
}
