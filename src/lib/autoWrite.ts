export interface AdminAutoWriteConfig {
  enabled: boolean;
  wpm: number;
  humanizer: boolean;
  consistency: number;
  accuracy: number;
  autoCorrectMistakes: boolean;
  pauseOnSymbols: boolean;
  countForStats: boolean;
  hiddenCountdownSec: number;
  fakeAttempts: number;
  warmupRamp: boolean;
  burstVariance: boolean;
  stopAfterRuns: number;
}

export const DEFAULT_ADMIN_AUTO_WRITE: AdminAutoWriteConfig = {
  enabled: false,
  wpm: 115,
  humanizer: true,
  consistency: 84,
  accuracy: 97,
  autoCorrectMistakes: true,
  pauseOnSymbols: true,
  countForStats: false,
  hiddenCountdownSec: 0,
  fakeAttempts: 0,
  warmupRamp: true,
  burstVariance: true,
  stopAfterRuns: 0,
};

export interface AutoWritePreset {
  id: string;
  label: string;
  patch: Partial<AdminAutoWriteConfig>;
}

export const AUTO_WRITE_PRESETS: AutoWritePreset[] = [
  {
    id: "natural",
    label: "Natural 115.40",
    patch: {
      wpm: 115.4,
      humanizer: true,
      consistency: 84,
      accuracy: 97,
      autoCorrectMistakes: true,
      pauseOnSymbols: true,
    },
  },
  {
    id: "fast",
    label: "Fast 175.25",
    patch: {
      wpm: 175.25,
      humanizer: true,
      consistency: 90,
      accuracy: 98,
      autoCorrectMistakes: true,
      pauseOnSymbols: true,
    },
  },
  {
    id: "robot",
    label: "Robot 240.00",
    patch: {
      wpm: 240,
      humanizer: false,
      consistency: 100,
      accuracy: 100,
      autoCorrectMistakes: false,
      pauseOnSymbols: false,
    },
  },
];

const QWERTY_NEIGHBORS: Record<string, string> = {
  a: "qwsz",
  b: "vghn",
  c: "xdfv",
  d: "serfcx",
  e: "wsdr",
  f: "drtgvc",
  g: "ftyhbv",
  h: "gyujnb",
  i: "ujko",
  j: "huikmn",
  k: "jiolm",
  l: "kop",
  m: "njk",
  n: "bhjm",
  o: "iklp",
  p: "ol",
  q: "wa",
  r: "edft",
  s: "awedxz",
  t: "rfgy",
  u: "yhji",
  v: "cfgb",
  w: "qase",
  x: "zsdc",
  y: "tghu",
  z: "asx",
  "0": "9p",
  "1": "2q",
  "2": "13w",
  "3": "24e",
  "4": "35r",
  "5": "46t",
  "6": "57y",
  "7": "68u",
  "8": "79i",
  "9": "80o",
};

const SHIFTED_SYMBOLS = new Set([
  "{", "}", "(", ")", "[", "]", "<", ">",
  ":", ";", '"', "'", "`", "!", "?", "&", "|",
  "+", "*", "=", "^", "$", "@", "#", "~", "_", "\\",
]);

export function pickNearbyTypo(targetChar: string, rng: () => number = Math.random): string {
  const lower = targetChar.toLowerCase();
  const isUpper = targetChar !== lower && targetChar === targetChar.toUpperCase();
  const neighbors = QWERTY_NEIGHBORS[lower];
  if (neighbors && neighbors.length > 0) {
    const ch = neighbors[Math.floor(rng() * neighbors.length) % neighbors.length]!;
    return isUpper ? ch.toUpperCase() : ch;
  }
  const fallbackPool = "abcdefghijklmnopqrstuvwxyz";
  const pick = fallbackPool[Math.floor(rng() * fallbackPool.length) % fallbackPool.length]!;
  return pick === lower ? (lower === "x" ? "z" : "x") : pick;
}

export interface AutoWriteStepResult {
  delayMs: number;
  typoChar: string | null;
  correctionPauseMs: number;
  recoveryPauseMs: number;
}

export function computeAutoWriteStep(params: {
  targetChar: string;
  prevChar?: string;
  charIndex?: number;
  config: AdminAutoWriteConfig;
  wavePhase: number;
  rng?: () => number;
}): AutoWriteStepResult {
  const rng = params.rng ?? Math.random;
  const clampedWpm = Math.max(20, Math.min(450, Number(params.config.wpm) || 115));
  const clampedConsistency = Math.max(40, Math.min(100, Number(params.config.consistency) || 84));
  const clampedAccuracy = Math.max(85, Math.min(100, Number(params.config.accuracy) || 97));
  const baseMs = 60_000 / (clampedWpm * 5);

  if (!params.config.humanizer) {
    return {
      delayMs: Math.max(12, Math.round(baseMs)),
      typoChar: null,
      correctionPauseMs: 0,
      recoveryPauseMs: 0,
    };
  }

  const spread = (100 - clampedConsistency) / 100;
  // Smooth wave simulates natural bursts and dips in human typing speed
  const wave = Math.sin(params.wavePhase) * spread * 0.42;
  // Triangular jitter centered around 0
  const jitter = (rng() + rng() - 1) * spread * 0.85;
  let multiplier = Math.max(0.45, Math.min(2.4, 1 + wave + jitter));

  const ch = params.targetChar;
  const prev = params.prevChar ?? "";

  if (params.config.warmupRamp !== false && typeof params.charIndex === "number" && params.charIndex < 14) {
    const warmupProgress = Math.max(0, Math.min(1, params.charIndex / 14));
    multiplier *= 1.16 - warmupProgress * 0.16;
  }

  if (params.config.burstVariance !== false) {
    if (/[a-zA-Z]/.test(ch) && /[a-zA-Z]/.test(prev)) {
      multiplier *= 0.88 + rng() * 0.08;
    } else if (ch === " ") {
      multiplier *= 0.94 + rng() * 0.18;
    }
  }

  if (params.config.pauseOnSymbols) {
    if (ch === "\n") {
      multiplier *= 1.25 + rng() * 0.4;
    } else if (SHIFTED_SYMBOLS.has(ch)) {
      multiplier *= 1.18 + rng() * 0.27;
    } else if (prev === " " && /[a-zA-Z]/.test(ch) && rng() < 0.35) {
      multiplier *= 1.08 + rng() * 0.2;
    } else if (/[a-z]/.test(ch) && /[a-z]/.test(prev)) {
      multiplier *= 0.84 + rng() * 0.11;
    }
  }

  const delayMs = Math.max(18, Math.round(baseMs * multiplier));

  let typoChar: string | null = null;
  let correctionPauseMs = 0;
  let recoveryPauseMs = 0;
  if (clampedAccuracy < 100 && ch !== "\n" && ch !== " ") {
    const errorProb = (100 - clampedAccuracy) / 100;
    if (rng() < errorProb) {
      typoChar = pickNearbyTypo(ch, rng);
      correctionPauseMs = Math.round(140 + rng() * 140);
      recoveryPauseMs = Math.round(70 + rng() * 70);
    }
  }

  return {
    delayMs,
    typoChar,
    correctionPauseMs,
    recoveryPauseMs,
  };
}
