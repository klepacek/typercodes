export type LanguageId =
  | "typescript"
  | "javascript"
  | "python"
  | "rust"
  | "go"
  | "c"
  | "cpp"
  | "java"
  | "csharp"
  | "php"
  | "ruby"
  | "swift"
  | "kotlin"
  | "dart"
  | "elixir"
  | "zig"
  | "scala"
  | "lua"
  | "haskell"
  | "sql"
  | "bash"
  | "html"
  | "css"
  | "yaml"
  | "graphql"
  | "regex"
  | "cli"
  | "json"
  | "r"
  | "julia"
  | "ocaml"
  | "fsharp"
  | "clojure"
  | "perl"
  | "groovy"
  | "solidity"
  | "dockerfile"
  | "terraform"
  | "toml"
  | "powershell";

export type TestMode = "time" | "lines" | "snippet" | "github" | "daily" | "zen" | "custom";

export type CodeSource = "procedural" | "github" | "custom";

export type CaretStyle = "off" | "line" | "block" | "underline" | "outline";

export type HighlightMode = "typed" | "full" | "mono";

export type SoundPack =
  | "off"
  | "click"
  | "beep"
  | "pop"
  | "nk_creams"
  | "boba_u4t"
  | "holy_panda"
  | "tealios"
  | "akko_lavender"
  | "topre"
  | "cherry_black_abs"
  | "cherry_black"
  | "cherry_blue_abs"
  | "cherry_brown"
  | "cherry_blue"
  | "box_white"
  | "razer_green"
  | "trust_gxt"
  | "rubber_keys"
  | "fist_fight"
  | "typewriter"
  | "osu"
  | "hitmarker"
  | "pentatonic"
  | "wholetone"
  | "sine"
  | "sawtooth"
  | "square"
  | "triangle"
  | "mechanical"
  | "soft"
  | "thock"
  | "creamy"
  | "tactile";

export type DifficultyMode = "normal" | "expert" | "master";
export type QuickRestartMode = "off" | "tab" | "esc";
export type StopOnErrorMode = "off" | "letter" | "word";
export type DeleteOnErrorMode = "off" | "letter" | "word";
export type RepeatQuotesMode = "off" | "typing";
export type KeymapMode = "off" | "static" | "react" | "live" | "next";
export type KeymapKeys = "minimal" | "minimal_numrow" | "full";
export type KeymapStyle = "staggered" | "matrix" | "split";
export type KeymapLegendStyle = "lowercase" | "uppercase" | "blank" | "dynamic";
export type ShowAverageMode = "off" | "speed" | "acc" | "both";
export type ConfidenceMode = "off" | "on" | "max";
export type IndicateTyposMode = "off" | "below" | "replace";
export type TapeMode = "off" | "letter" | "word";
export type SmoothCaretSpeed = "off" | "slow" | "medium" | "fast";
export type LiveMetricStyle = "off" | "mini" | "text";
export type LiveProgressStyle = "off" | "bar" | "text" | "mini";
export type LiveProgressColor = "main" | "sub" | "text" | "black";
export type SoundOnErrorMode = "off" | "damage" | "beep" | "triangle" | "square" | "missed_punch";
export type FontFamilyId =
  | "jetbrains-mono"
  | "fira-code"
  | "ibm-plex-mono"
  | "roboto-mono"
  | "source-code-pro"
  | "inconsolata"
  | "space-mono"
  | "ubuntu-mono"
  | "geist-mono"
  | "fira-mono"
  | "dm-mono"
  | "red-hat-mono"
  | "martian-mono"
  | "overpass-mono"
  | "chivo-mono"
  | "anonymous-pro"
  | "victor-mono"
  | "azeret-mono"
  | "spline-sans-mono"
  | "sono"
  | "b612-mono"
  | "share-tech-mono"
  | "courier-prime"
  | "cousine"
  | "cutive-mono"
  | "nova-mono"
  | "oxygen-mono"
  | "pt-mono"
  | "syne-mono"
  | "major-mono-display"
  | "lexend-deca"
  | "inter"
  | "plus-jakarta-sans"
  | "space-grotesk"
  | "roboto-slab"
  | "atkinson-hyperlegible"
  | "vt323"
  | "silkscreen"
  | "press-start-2p"
  | "system-mono"
  | "custom";
export type FontWeightSetting = 400 | 500 | 600;
export type TypedEffectMode = "keep" | "fade" | "hide" | "dots";
export type TypingSpeedUnit = "wpm" | "cpm" | "wps" | "cps";
export type CanvasWidthMode = "compact" | "default" | "wide" | "full";
export type RandomThemeMode = "off" | "on" | "favorite" | "light" | "dark" | "custom" | "auto";
export type CustomBackgroundFit = "cover" | "contain" | "max";
export type TimeWarningSeconds = 0 | 1 | 3 | 5 | 10;

export interface CustomThemeColors {
  bg: string;
  bgAlt: string;
  main: string;
  caret: string;
  sub: string;
  subAlt: string;
  text: string;
  error: string;
  errorExtra?: string;
  colorfulError?: string;
  colorfulErrorExtra?: string;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  colors: CustomThemeColors;
}

export interface CustomBackgroundConfig {
  url: string;
  fit: CustomBackgroundFit;
  opacity: number;
  blur: number;
}

export interface CustomFontConfig {
  name: string;
  source: "none" | "system" | "url" | "local";
  url: string;
}

export const DEFAULT_CUSTOM_THEME: CustomThemeColors = {
  bg: "#22242a",
  bgAlt: "#191b20",
  main: "#a78bfa",
  caret: "#b794f4",
  sub: "#73798c",
  subAlt: "#303340",
  text: "#eceef5",
  error: "#f06575",
  errorExtra: "#7c2a36",
  colorfulError: "#f06575",
  colorfulErrorExtra: "#7c2a36",
};
export type FunboxMode =
  | "none"
  | "all_caps"
  | "random_case"
  | "snake_vs_camel"
  | "nospace"
  | "weakspot"
  | "crt"
  | "earthquake"
  | "nausea"
  | "mirror"
  | "read_ahead"
  | "read_ahead_hard"
  | "memory"
  | "backwards"
  | "upside_down"
  | "doubled"
  | "arrows"
  | "plus_zero"
  | "58008"
  | "ascii_chaos";

export interface ChaosSettings {
  runawayRestart: boolean;
  blurPulse: boolean;
  rainbowChaos: boolean;
  swapKeys: boolean;
}

export type AnnouncementPlacement = "banner" | "inbox" | "both";
export type AnnouncementVariant = "accent" | "info" | "warning" | "release";
export type AnnouncementCategory = "inbox" | "announcement" | "notification";

export interface ProfilePrivacy {
  isPrivate: boolean;
  showStats: boolean;
  showActivity: boolean;
  showAchievements: boolean;
  showGithub: boolean;
  showOnLeaderboard: boolean;
  showOgTag: boolean;
}

export const DEFAULT_PROFILE_PRIVACY: ProfilePrivacy = {
  isPrivate: false,
  showStats: true,
  showActivity: true,
  showAchievements: true,
  showGithub: true,
  showOnLeaderboard: true,
  showOgTag: true,
};

export interface TrollConfig {
  forceFunbox?: "" | "nausea" | "earthquake" | "mirror" | "crt" | "all_caps" | "nospace";
  forceTheme?: string;
  upsideDown?: boolean;
  comicFont?: boolean;
  tinyText?: boolean;
  giantText?: boolean;
  runawayRestart?: boolean;
  swapKeys?: boolean;
  flashbang?: boolean;
  dvdLogo?: boolean;
  blurPulse?: boolean;
  rainbowChaos?: boolean;
  fakeLag?: boolean;
  bannerText?: string;
  popupMessage?: string;
  popupNonce?: string;
  expiresAt?: string | null;
}

export type ProfileBannerPreset = "none" | "accent" | "dots" | "grid" | "horizon" | "code";
export type ProfileAvatarRing = "subtle" | "accent" | "double" | "none";

export interface ProfileCustomization {
  bannerPreset: ProfileBannerPreset;
  accentColor: string;
  avatarRing: ProfileAvatarRing;
  keyboard: string;
  website: string;
  twitterHandle: string;
  favoriteLang: LanguageId | "";
  featuredBadgeId: string;
  pinnedQuote: string;
}

export const DEFAULT_PROFILE_CUSTOMIZATION: ProfileCustomization = {
  bannerPreset: "none",
  accentColor: "",
  avatarRing: "subtle",
  keyboard: "",
  website: "",
  twitterHandle: "",
  favoriteLang: "",
  featuredBadgeId: "",
  pinnedQuote: "",
};

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  isOg?: boolean;
  isPartner?: boolean;
  bio: string;
  githubHandle: string;
  avatarUrl: string;
  customTag: string;
  preferences: UserPreferences;
  privacy: ProfilePrivacy;
  profileStyle: ProfileCustomization;
  troll?: TrollConfig | null;
  streakCurrent?: number;
  streakLongest?: number;
  streakLastDay?: string;
  streakReminders?: boolean;
  discordId?: string;
  discordUsername?: string;
  discordLinkedAt?: string;
  discordRolesSyncedAt?: string;
  totpEnabled?: boolean;
  xp?: number;
  createdAt: string;
}

export interface XpGainPayload {
  total: number;
  breakdown: Array<{ label: string; amount: number }>;
  prevXp: number;
  nextXp: number;
  prevLevel: number;
  nextLevel: number;
}

export interface UserPreferences {
  theme: string;
  language: LanguageId;
  mode: TestMode;
  timeSubMode: 15 | 30 | 60 | 120;
  linesSubMode: 6 | 12 | 24 | 40;
  snippetSubMode: "short" | "medium" | "long";
  includeComments: boolean;
  includeTypes: boolean;
  symbolBoost: boolean;
  fontSize: number; // rem * 10 or px; we'll use px e.g. 20
  lineNumbers: boolean;
  showWhitespaces: boolean;
  autoIndent: boolean;
  tabSize: 2 | 4;
  strictMode: boolean;
  stopOnError: boolean;
  highlightMode: HighlightMode;
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  paceCaret: "off" | "pb" | "custom";
  paceCaretWpm: number;
  autoClosePairs: boolean;
  soundPack: SoundPack;
  soundVolume: number;
  showLiveWpm: boolean;
  showLiveAcc: boolean;
  focusFade: boolean;
  cookieConsent: "all" | "essential" | null;
  // Extended Monkeytype-inspired settings
  difficulty: DifficultyMode;
  quickRestart: QuickRestartMode;
  blindMode: boolean;
  singleListCommandLine: "manual" | "on";
  minSpeedMode: "off" | "custom";
  minSpeedWpm: number;
  minAccMode: "off" | "custom";
  minAccPercent: number;
  funbox: FunboxMode;
  stopOnErrorMode: StopOnErrorMode;
  confidenceMode: ConfidenceMode;
  indicateTypos: IndicateTyposMode;
  smoothCaretSpeed: SmoothCaretSpeed;
  paceCaretStyle: CaretStyle;
  smoothLineScroll: boolean;
  soundOnError: SoundOnErrorMode;
  liveProgressStyle: LiveProgressStyle;
  liveSpeedStyle: LiveMetricStyle;
  liveAccStyle: LiveMetricStyle;
  liveProgressColor: LiveProgressColor;
  liveProgressOpacity: 0.25 | 0.5 | 0.75 | 1;
  flipTestColors: boolean;
  colorfulMode: boolean;
  highContrast: boolean;
  // v2.17 Monkeytype-inspired customization & hide elements
  fontFamily: FontFamilyId;
  codeLigatures: boolean;
  typedEffect: TypedEffectMode;
  showAllLines: boolean;
  maxLineWidth: CanvasWidthMode;
  typingSpeedUnit: TypingSpeedUnit;
  alwaysShowDecimal: boolean;
  startGraphsAtZero: boolean;
  playTimeWarning: TimeWarningSeconds;
  strictSpace: boolean;
  codeUnindentOnBackspace: boolean;
  themeMode: "preset" | "custom";
  customTheme: CustomThemeColors;
  randomTheme: RandomThemeMode;
  favoriteThemes: string[];
  showKeyTips: boolean;
  showOutOfFocusWarning: boolean;
  capsLockWarning: boolean;
  pbConfetti: boolean;
  showSyntaxDna: boolean;
  seasonalEffects: boolean;
  // v2.45 Monkeytype-inspired settings expansion
  deleteOnError: DeleteOnErrorMode;
  repeatQuotes: RepeatQuotesMode;
  repeatedPace: boolean;
  liveBurstStyle: LiveMetricStyle;
  keymapMode: KeymapMode;
  keymapKeys: KeymapKeys;
  keymapStyle: KeymapStyle;
  keymapLegendStyle: KeymapLegendStyle;
  keymapSize: number;
  showAverage: ShowAverageMode;
  autoSwitchTheme: boolean;
  autoSwitchDarkTheme: string;
  autoSwitchLightTheme: string;
  // v2.50 Theme, typography & custom background upgrades
  fontWeight: FontWeightSetting;
  customFont: CustomFontConfig;
  savedCustomThemes: SavedCustomTheme[];
  customBackground: CustomBackgroundConfig;
  // v2.60 Tape mode, multi-funbox rules, practice chaos & Monkeytype expansions
  tapeMode: TapeMode;
  tapeMargin: number;
  funboxes: Array<Exclude<FunboxMode, "none">>;
  chaosSettings: ChaosSettings;
  freedomMode: boolean;
  lazyMode: boolean;
  hideExtraLetters: boolean;
  autoSkipComments: boolean;
  highlightBracketPairs: boolean;
  symbolHints: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "typer-dark",
  language: "typescript",
  mode: "time",
  timeSubMode: 30,
  linesSubMode: 12,
  snippetSubMode: "medium",
  includeComments: true,
  includeTypes: true,
  symbolBoost: false,
  fontSize: 26,
  lineNumbers: false,
  showWhitespaces: false,
  autoIndent: true,
  tabSize: 2,
  strictMode: false,
  stopOnError: false,
  highlightMode: "typed",
  caretStyle: "line",
  smoothCaret: true,
  paceCaret: "off",
  paceCaretWpm: 80,
  autoClosePairs: false,
  soundPack: "off",
  soundVolume: 0.4,
  showLiveWpm: false,
  showLiveAcc: false,
  focusFade: true,
  cookieConsent: null,
  difficulty: "normal",
  quickRestart: "off",
  blindMode: false,
  singleListCommandLine: "manual",
  minSpeedMode: "off",
  minSpeedWpm: 60,
  minAccMode: "off",
  minAccPercent: 90,
  funbox: "none",
  stopOnErrorMode: "off",
  confidenceMode: "off",
  indicateTypos: "off",
  smoothCaretSpeed: "medium",
  paceCaretStyle: "line",
  smoothLineScroll: true,
  soundOnError: "off",
  liveProgressStyle: "mini",
  liveSpeedStyle: "off",
  liveAccStyle: "off",
  liveProgressColor: "main",
  liveProgressOpacity: 1,
  flipTestColors: false,
  colorfulMode: false,
  highContrast: false,
  fontFamily: "jetbrains-mono",
  codeLigatures: false,
  typedEffect: "keep",
  showAllLines: false,
  maxLineWidth: "wide",
  typingSpeedUnit: "wpm",
  alwaysShowDecimal: false,
  startGraphsAtZero: true,
  playTimeWarning: 0,
  strictSpace: false,
  codeUnindentOnBackspace: true,
  themeMode: "preset",
  customTheme: DEFAULT_CUSTOM_THEME,
  randomTheme: "off",
  favoriteThemes: [],
  showKeyTips: true,
  showOutOfFocusWarning: true,
  capsLockWarning: true,
  pbConfetti: true,
  showSyntaxDna: true,
  seasonalEffects: true,
  deleteOnError: "off",
  repeatQuotes: "off",
  repeatedPace: false,
  liveBurstStyle: "off",
  keymapMode: "off",
  keymapKeys: "minimal",
  keymapStyle: "staggered",
  keymapLegendStyle: "lowercase",
  keymapSize: 1.0,
  showAverage: "off",
  autoSwitchTheme: false,
  autoSwitchDarkTheme: "typer-dark",
  autoSwitchLightTheme: "paper-light",
  fontWeight: 400,
  customFont: { name: "", source: "none", url: "" },
  savedCustomThemes: [],
  customBackground: { url: "", fit: "cover", opacity: 0.25, blur: 0 },
  tapeMode: "off",
  tapeMargin: 50,
  funboxes: [],
  chaosSettings: {
    runawayRestart: false,
    blurPulse: false,
    rainbowChaos: false,
    swapKeys: false,
  },
  freedomMode: false,
  lazyMode: false,
  hideExtraLetters: false,
  autoSkipComments: false,
  highlightBracketPairs: true,
  symbolHints: false,
};

export interface AnnouncementDTO {
  id: string;
  title: string;
  message: string;
  linkText: string | null;
  linkUrl: string | null;
  placement: AnnouncementPlacement;
  variant: AnnouncementVariant;
  category: AnnouncementCategory;
  tag: string;
  isActive: boolean;
  dismissible: boolean;
  priority: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserNotificationDTO {
  id: string;
  category: "inbox" | "notification";
  tag: string;
  title: string;
  message: string;
  linkText: string | null;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface GithubSourceDTO {
  id: string;
  language: LanguageId;
  repo: string;
  branch: string;
  pathPrefix: string;
  isActive: boolean;
  lastFetchedAt: string | null;
  createdAt: string;
}

export interface SyntaxDnaEntry {
  symbol: string;
  attempts: number;
  errors: number;
  totalLatencyMs: number;
}

export interface BigramDnaEntry {
  bigram: string;
  attempts: number;
  errors: number;
  totalLatencyMs: number;
}

export interface TestResultRecord {
  id: string;
  userId: string | null;
  username?: string;
  language: LanguageId;
  mode: TestMode;
  subMode: string;
  source: CodeSource;
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  durationSec: number;
  syntaxDna: SyntaxDnaEntry[];
  isFlagged: boolean;
  flagReason: string | null;
  dailyDate: string | null;
  createdAt: string;
}

export interface SnippetResponse {
  code: string;
  language: LanguageId;
  meta: {
    source: CodeSource;
    seed?: number;
    dailyDate?: string;
    domain?: string;
    archetype?: string;
    repo?: string;
    filePath?: string;
    url?: string;
    cached?: boolean;
    isCustom?: boolean;
    fallbackReason?: string;
    weakSymbols?: string[];
    error?: string;
    status?: number;
  };
}

export type SeasonId =
  | "none"
  | "christmas"
  | "new-year"
  | "halloween"
  | "summer"
  | "spring"
  | "valentines";

export type ActiveSeasonId = Exclude<SeasonId, "none">;

export interface SeasonalScheduleWindow {
  enabled: boolean;
  start: string; // "MM-DD"
  end: string;   // "MM-DD"
}

export type SeasonalSchedule = Record<ActiveSeasonId, SeasonalScheduleWindow>;

export const DEFAULT_SEASONAL_SCHEDULE: SeasonalSchedule = {
  valentines: { enabled: true, start: "02-10", end: "02-16" },
  spring: { enabled: true, start: "04-01", end: "04-21" },
  summer: { enabled: true, start: "07-01", end: "07-21" },
  halloween: { enabled: true, start: "10-20", end: "11-01" },
  christmas: { enabled: true, start: "12-15", end: "12-29" },
  "new-year": { enabled: true, start: "12-30", end: "01-04" },
};

export interface SeasonalSettings {
  activeSeason: SeasonId;
  autoSchedule: boolean;
  schedule: SeasonalSchedule;
  limitedThemes: boolean;
  ambientEffects: boolean;
  festiveConfetti: boolean;
  headerBadge: boolean;
  seasonalSnippets: boolean;
  customLabel: string;
}

export const DEFAULT_SEASONAL_SETTINGS: SeasonalSettings = {
  activeSeason: "none",
  autoSchedule: false,
  schedule: {
    valentines: { ...DEFAULT_SEASONAL_SCHEDULE.valentines },
    spring: { ...DEFAULT_SEASONAL_SCHEDULE.spring },
    summer: { ...DEFAULT_SEASONAL_SCHEDULE.summer },
    halloween: { ...DEFAULT_SEASONAL_SCHEDULE.halloween },
    christmas: { ...DEFAULT_SEASONAL_SCHEDULE.christmas },
    "new-year": { ...DEFAULT_SEASONAL_SCHEDULE["new-year"] },
  },
  limitedThemes: true,
  ambientEffects: true,
  festiveConfetti: true,
  headerBadge: true,
  seasonalSnippets: false,
  customLabel: "",
};

export interface SiteSettingsDTO {
  siteName: string;
  tagline: string;
  maintenanceMode: boolean;
  registrationOpen: boolean;
  bannerEnabled: boolean;
  githubFetcherEnabled: boolean;
  defaultLanguage: LanguageId;
  defaultTheme: string;
  enabledLanguages: LanguageId[];
  supporters: string[];
  donationUrl: string;
  generatorDefaults: {
    includeComments: boolean;
    includeTypes: boolean;
    symbolBoost: boolean;
    defaultLines: number;
  };
  seasonal: SeasonalSettings;
}

export type PartnerThemeStatus =
  | "draft"
  | "submitted"
  | "changes_requested"
  | "approved"
  | "published"
  | "archived";

export type PartnerThemeReviewAction =
  | "created"
  | "submitted"
  | "comment"
  | "changes_requested"
  | "approved"
  | "published"
  | "unpublished"
  | "archived"
  | "withdrawn";

export type PartnerThemeTokenKey =
  | "bg"
  | "bgAlt"
  | "main"
  | "caret"
  | "sub"
  | "subAlt"
  | "text"
  | "error"
  | "errorExtra"
  | "synKw"
  | "synType"
  | "synFn"
  | "synStr"
  | "synNum"
  | "synCmt"
  | "synOp";

export type PartnerThemeColors = Record<PartnerThemeTokenKey, string>;

export interface PartnerThemeReviewDTO {
  id: string;
  themeId: string;
  authorId: string | null;
  authorUsername: string | null;
  authorRole: "partner" | "admin";
  action: PartnerThemeReviewAction;
  message: string;
  flaggedTokens: PartnerThemeTokenKey[];
  createdAt: string;
}

export interface PartnerThemeDTO {
  id: string;
  slug: string;
  name: string;
  creatorUserId: string;
  creatorUsername?: string;
  creatorLabel: string;
  creatorUrl: string;
  description: string;
  isLight: boolean;
  colors: PartnerThemeColors;
  status: PartnerThemeStatus;
  version: number;
  reviewNotes: string;
  requestedTokens: PartnerThemeTokenKey[];
  reviewedBy: string | null;
  reviewedByUsername?: string | null;
  reviewedAt: string | null;
  submittedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishedPartnerThemeDTO {
  id: string;
  slug: string;
  name: string;
  creatorLabel: string;
  creatorUrl: string;
  description: string;
  isLight: boolean;
  colors: PartnerThemeColors;
  publishedAt: string | null;
}
