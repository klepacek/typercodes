import type { BigramDnaEntry, SyntaxDnaEntry, TypingSpeedUnit } from "./types";

export const TRACKED_BIGRAMS = new Set([
  "=>", "->", "<=", ">=", "!=", "==", "::", "&&", "||", "??",
  "()", "{}", "[]", "({", "})", "([", "])", "){", "]:", "):",
  "</", "/>", ":=", '":', '",', "',", ");", "};", "//", "/*",
  "*/", "**", "+=", "-=", "<<", ">>", ".*", "?.", "..", ": ",
  ", ", "= ", "${", "}`", "`$", "``",
]);

export const TRACKED_SYMBOLS = new Set([
  "{", "}", "(", ")", "[", "]", "<", ">",
  ";", ":", "=", "+", "-", "*", "/", "%",
  ".", ",", "_", "!", "?", "&", "|", "^",
  "~", "`", "'", '"', "$", "#", "@", "\\",
]);

const SHIFT_JUMP_CHARS = new Set([
  "{", "}", "(", ")", "[", "]", "<", ">",
  ":", ";", '"', "'", "`", "!", "?", "&", "|",
  "+", "*", "=", "^", "$", "@", "#", "~", "_",
]);

const ALNUM_RE = /[A-Za-z0-9]/;

export function isTrackedSequence(prev: string, curr: string): boolean {
  if (!prev || !curr) return false;
  if (prev === "\n" || curr === "\n" || prev === "\r" || curr === "\r") return false;
  if (prev === " " && curr === " ") return false;
  if (TRACKED_BIGRAMS.has(prev + curr)) return true;
  if (TRACKED_SYMBOLS.has(prev) && TRACKED_SYMBOLS.has(curr)) return true;
  if (
    (SHIFT_JUMP_CHARS.has(prev) && ALNUM_RE.test(curr)) ||
    (SHIFT_JUMP_CHARS.has(curr) && ALNUM_RE.test(prev))
  ) {
    return true;
  }
  return false;
}

export interface SlowSequenceEntry {
  sequence: string;
  accuracy: number;
  attempts: number;
  errors: number;
  avgLatencyMs: number;
  kind: "cluster" | "shift";
}

export function getSlowestSequences(dna: BigramDnaEntry[], limit = 10): SlowSequenceEntry[] {
  return dna
    .filter((d) => d.attempts >= 1 && typeof d.bigram === "string" && d.bigram.length === 2)
    .map((d) => {
      const a = d.bigram[0]!;
      const b = d.bigram[1]!;
      const kind: "cluster" | "shift" =
        TRACKED_SYMBOLS.has(a) && TRACKED_SYMBOLS.has(b) ? "cluster" : "shift";
      const acc = d.attempts > 0 ? round1(((d.attempts - d.errors) / d.attempts) * 100) : 100;
      const avgLatencyMs = d.attempts > 0 ? Math.round(d.totalLatencyMs / d.attempts) : 0;
      const score = avgLatencyMs + (d.errors / d.attempts) * 280 + (kind === "cluster" ? 35 : 0);
      return {
        sequence: d.bigram,
        accuracy: Math.max(0, Math.min(100, acc)),
        attempts: d.attempts,
        errors: d.errors,
        avgLatencyMs,
        kind,
        score,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.errors !== a.errors) return b.errors - a.errors;
      return b.avgLatencyMs - a.avgLatencyMs;
    })
    .slice(0, limit)
    .map(({ score: _score, ...entry }) => entry);
}

export function calcWpm(correctChars: number, durationSec: number): number {
  if (durationSec <= 0) return 0;
  const minutes = durationSec / 60;
  return round1(correctChars / 5 / minutes);
}

export function calcRawWpm(totalTypedChars: number, durationSec: number): number {
  if (durationSec <= 0) return 0;
  const minutes = durationSec / 60;
  return round1(totalTypedChars / 5 / minutes);
}

export function calcCpm(correctChars: number, durationSec: number): number {
  if (durationSec <= 0) return 0;
  return Math.round(correctChars / (durationSec / 60));
}

export function calcAccuracy(correct: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  return round1(Math.max(0, Math.min(100, (correct / totalKeystrokes) * 100)));
}

export function calcConsistency(perSecondRaw: number[]): number {
  const samples = perSecondRaw.filter((v) => v > 0);
  if (samples.length < 2) return 100;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  if (mean <= 0) return 0;
  const variance =
    samples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / samples.length;
  const sd = Math.sqrt(variance);
  const cov = sd / mean;
  // Smooth mapping similar to Monkeytype's consistency curve
  const score = 100 * (1 - Math.tanh(cov * 1.15));
  return round1(Math.max(0, Math.min(100, score)));
}

export const STANDARD_TIME_SUBMODES = ["15", "30", "60", "120"] as const;
export const STANDARD_LINES_SUBMODES = ["6", "12", "24", "40"] as const;
export const STANDARD_SNIPPET_SUBMODES = ["short", "medium", "long"] as const;
export const MIN_LEADERBOARD_TIME_SEC = 600;
export type LeaderboardOverride = "auto" | "include" | "exclude";

export function normalizeLeaderboardOverride(value: unknown): LeaderboardOverride {
  if (value === "include" || value === "exclude") return value;
  return "auto";
}

export function isLeaderboardEligible(totalTimeSec: number): boolean {
  return Number.isFinite(totalTimeSec) && totalTimeSec >= MIN_LEADERBOARD_TIME_SEC;
}

export function resolveLeaderboardEligibility(
  totalTimeSec: number,
  override?: LeaderboardOverride | string | null
): boolean {
  const mode = normalizeLeaderboardOverride(override);
  if (mode === "include") return true;
  if (mode === "exclude") return false;
  return isLeaderboardEligible(totalTimeSec);
}

export function isStandardLeaderboardRun(
  mode: string,
  subMode: string,
  source?: string
): boolean {
  if (mode === "custom" || mode === "zen") return false;
  if (source === "custom") return false;
  if (mode === "github" && subMode === "custom") return false;
  if (mode === "time") {
    return (STANDARD_TIME_SUBMODES as readonly string[]).includes(String(subMode));
  }
  if (mode === "lines") {
    return (STANDARD_LINES_SUBMODES as readonly string[]).includes(String(subMode));
  }
  if (mode === "snippet") {
    return (STANDARD_SNIPPET_SUBMODES as readonly string[]).includes(String(subMode));
  }
  return true;
}

export function rankedResultsSql(alias = ""): string {
  const p = alias ? `${alias}.` : "";
  return `${p}is_flagged = 0 AND ${p}mode NOT IN ('custom', 'zen') AND ${p}source != 'custom' AND NOT (${p}mode = 'github' AND ${p}sub_mode = 'custom') AND (${p}mode != 'time' OR ${p}sub_mode IN ('15', '30', '60', '120')) AND (${p}mode != 'lines' OR ${p}sub_mode IN ('6', '12', '24', '40'))`;
}

export function detectRepetitiveText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < 30) return null;

  const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length >= 6) {
    const counts = new Map<string, number>();
    let maxCount = 0;
    for (const tok of tokens) {
      if (tok.length < 2) continue;
      const next = (counts.get(tok) ?? 0) + 1;
      counts.set(tok, next);
      if (next > maxCount) maxCount = next;
    }
    if (maxCount / tokens.length >= 0.45) {
      return "repetitive word spam";
    }
  }

  const collapsed = trimmed.toLowerCase().replace(/\s+/g, " ");
  if (collapsed.length >= 40) {
    const trigrams = new Set<string>();
    const total = collapsed.length - 2;
    for (let i = 0; i < total; i += 1) {
      trigrams.add(collapsed.slice(i, i + 3));
    }
    if (total > 0 && trigrams.size / total < 0.22) {
      return "repetitive low-entropy text";
    }
  }

  const compact = trimmed.replace(/\s+/g, "");
  if (compact.length >= 40) {
    const uniqueChars = new Set(compact);
    if (uniqueChars.size <= 6) {
      return "low character variety";
    }
  }

  return null;
}

export function computeCharStats(
  typedStr: string,
  targetStr: string,
  autoInsertedIndices?: ReadonlySet<number>
): { correct: number; incorrect: number; extra: number; missed: number } {
  let correct = 0;
  let incorrect = 0;
  const len = Math.min(typedStr.length, targetStr.length);
  for (let i = 0; i < len; i++) {
    if (autoInsertedIndices?.has(i)) continue;
    if (typedStr[i] === targetStr[i]) correct++;
    else incorrect++;
  }
  const extra = Math.max(0, typedStr.length - targetStr.length);
  const missed = Math.max(0, targetStr.length - typedStr.length);
  return { correct, incorrect, extra, missed };
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function convertSpeedFromWpm(wpm: number, unit: TypingSpeedUnit): number {
  switch (unit) {
    case "cpm":
      return wpm * 5;
    case "wps":
      return wpm / 60;
    case "cps":
      return (wpm * 5) / 60;
    default:
      return wpm;
  }
}

export function formatSpeed(
  wpm: number,
  unit: TypingSpeedUnit,
  alwaysShowDecimal: boolean
): string {
  const val = convertSpeedFromWpm(wpm, unit);
  if (alwaysShowDecimal || unit === "wps" || unit === "cps") {
    return val.toFixed(1);
  }
  return String(Math.round(val));
}

export function formatExactSpeed(wpm: number, unit: TypingSpeedUnit): string {
  return convertSpeedFromWpm(wpm, unit).toFixed(2);
}

export function formatMetric(val: number, alwaysShowDecimal: boolean): string {
  return alwaysShowDecimal ? val.toFixed(1) : String(Math.round(val));
}

export function mergeSyntaxDna(
  entries: SyntaxDnaEntry[],
  extra?: SyntaxDnaEntry[]
): SyntaxDnaEntry[] {
  const map = new Map<string, SyntaxDnaEntry>();
  for (const list of [entries, extra ?? []]) {
    for (const item of list) {
      if (!item || typeof item.symbol !== "string" || item.symbol.length > 4) continue;
      const existing = map.get(item.symbol) ?? {
        symbol: item.symbol,
        attempts: 0,
        errors: 0,
        totalLatencyMs: 0,
      };
      existing.attempts += Math.max(0, Math.floor(item.attempts || 0));
      existing.errors += Math.max(0, Math.floor(item.errors || 0));
      existing.totalLatencyMs += Math.max(0, Math.floor(item.totalLatencyMs || 0));
      map.set(item.symbol, existing);
    }
  }
  return Array.from(map.values());
}

export interface SymbolCategorySummary {
  label: string;
  avgLatencyMs: number;
  attempts: number;
  errors: number;
}

const BRACE_CHARS = new Set(["{", "}", "(", ")", "[", "]"]);
const ARROW_BIGRAMS = new Set(["=>", "->", "<-"]);
const QUOTE_CHARS = new Set(["`", '"', "'"]);

export function getSymbolCategoryStats(
  dna: SyntaxDnaEntry[],
  bigrams: BigramDnaEntry[]
): SymbolCategorySummary[] {
  const summarize = (
    label: string,
    items: Array<{ attempts: number; errors: number; totalLatencyMs: number }>
  ): SymbolCategorySummary | null => {
    let attempts = 0;
    let errors = 0;
    let totalLatencyMs = 0;
    for (const item of items) {
      attempts += item.attempts;
      errors += item.errors;
      totalLatencyMs += item.totalLatencyMs;
    }
    if (attempts < 1) return null;
    return {
      label,
      avgLatencyMs: Math.round(totalLatencyMs / attempts),
      attempts,
      errors,
    };
  };

  const results = [
    summarize("braces", dna.filter((d) => BRACE_CHARS.has(d.symbol))),
    summarize("arrows", bigrams.filter((b) => ARROW_BIGRAMS.has(b.bigram))),
    summarize("quotes & backticks", dna.filter((d) => QUOTE_CHARS.has(d.symbol))),
  ].filter((x): x is SymbolCategorySummary => x !== null);

  return results.sort((a, b) => b.avgLatencyMs - a.avgLatencyMs);
}

export function getWeakSymbols(dna: SyntaxDnaEntry[], limit = 6): Array<{
  symbol: string;
  accuracy: number;
  attempts: number;
  errors: number;
  avgLatencyMs: number;
}> {
  return dna
    .filter((d) => d.attempts >= 1)
    .map((d) => {
      const acc = d.attempts > 0 ? round1(((d.attempts - d.errors) / d.attempts) * 100) : 100;
      const avgLatencyMs = d.attempts > 0 ? Math.round(d.totalLatencyMs / d.attempts) : 0;
      return {
        symbol: d.symbol,
        accuracy: Math.max(0, Math.min(100, acc)),
        attempts: d.attempts,
        errors: d.errors,
        avgLatencyMs,
      };
    })
    .sort((a, b) => {
      if (a.errors > 0 !== b.errors > 0) return a.errors > 0 ? -1 : 1;
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.avgLatencyMs - a.avgLatencyMs;
    })
    .slice(0, limit);
}

export function mergeBigramDna(
  entries: BigramDnaEntry[],
  extra?: BigramDnaEntry[]
): BigramDnaEntry[] {
  const map = new Map<string, BigramDnaEntry>();
  for (const list of [entries, extra ?? []]) {
    for (const item of list) {
      if (!item || typeof item.bigram !== "string" || item.bigram.length !== 2) continue;
      const existing = map.get(item.bigram) ?? {
        bigram: item.bigram,
        attempts: 0,
        errors: 0,
        totalLatencyMs: 0,
      };
      existing.attempts += Math.max(0, Math.floor(item.attempts || 0));
      existing.errors += Math.max(0, Math.floor(item.errors || 0));
      existing.totalLatencyMs += Math.max(0, Math.floor(item.totalLatencyMs || 0));
      map.set(item.bigram, existing);
    }
  }
  return Array.from(map.values());
}

export function getWeakBigrams(dna: BigramDnaEntry[], limit = 6): Array<{
  bigram: string;
  accuracy: number;
  attempts: number;
  errors: number;
  avgLatencyMs: number;
}> {
  return dna
    .filter((d) => d.attempts >= 1)
    .map((d) => {
      const acc = d.attempts > 0 ? round1(((d.attempts - d.errors) / d.attempts) * 100) : 100;
      const avgLatencyMs = d.attempts > 0 ? Math.round(d.totalLatencyMs / d.attempts) : 0;
      return {
        bigram: d.bigram,
        accuracy: Math.max(0, Math.min(100, acc)),
        attempts: d.attempts,
        errors: d.errors,
        avgLatencyMs,
      };
    })
    .sort((a, b) => {
      if (a.errors > 0 !== b.errors > 0) return a.errors > 0 ? -1 : 1;
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.avgLatencyMs - a.avgLatencyMs;
    })
    .slice(0, limit);
}

export type FlagSeverity = "high" | "medium" | "low" | "manual";
export type AntiCheatOutcome = "invalid" | "exempt" | "clean" | "low" | "medium" | "high";
export type AntiCheatSignalCategory =
  | "speed_integrity"
  | "timing_cadence"
  | "replay_consistency"
  | "baseline_context";

export interface AntiCheatSignal {
  category: AntiCheatSignalCategory;
  points: number;
  label: string;
  hard?: boolean;
}

export interface AntiCheatTelemetry {
  untrustedEvents?: number;
  pasteAttempts?: number;
  maxBurstChars?: number;
  intervalSampleCount?: number;
  intervalMeanMs?: number;
  intervalStdDevMs?: number;
  intervalMinMs?: number;
  dwellMeanMs?: number;
  dwellStdDevMs?: number;
  imeComposed?: boolean;
  inputDevice?: "keyboard" | "touch" | "mixed";
}

export interface AntiCheatReplaySummary {
  eventCount: number;
  durationMs: number;
  computedCharsCorrect: number;
  backspaceCount: number;
  maxPasteJump: number;
  nonMonotonicTimestamps: number;
}

export interface AntiCheatInput {
  wpm: number;
  rawWpm: number;
  cpm?: number;
  accuracy: number;
  consistency?: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  durationSec: number;
  language?: string;
  mode?: string;
  subMode?: string;
  source?: string;
  practiceOnly?: boolean;
  targetCode?: string;
  timeline?: Array<{ sec: number; wpm: number; raw: number; errors: number }>;
  telemetry?: AntiCheatTelemetry;
  replaySummary?: AntiCheatReplaySummary | null;
  playerBaseline?: {
    cleanTests: number;
    avgWpm: number;
    bestWpm: number;
  } | null;
}

export interface AntiCheatReport {
  outcome: AntiCheatOutcome;
  isInvalid: boolean;
  isFlagged: boolean;
  severity: FlagSeverity | null;
  score: number;
  reasons: string[];
  signals: AntiCheatSignal[];
  flagReason: string | null;
}

export interface ParsedFlagReason {
  severity: FlagSeverity;
  score: number | null;
  reasons: string[];
  summary: string;
}

export function getIncompleteTestReason(input: {
  durationSec: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
}): string | null {
  const totalChars = input.charsCorrect + input.charsIncorrect + input.charsExtra;
  if (totalChars < 5) return "too few characters typed";
  if (input.durationSec < 2) return "test too short";
  return null;
}

export function evaluateAntiCheat(input: AntiCheatInput): AntiCheatReport {
  const signals: AntiCheatSignal[] = [];
  const totalChars = input.charsCorrect + input.charsIncorrect + input.charsExtra;
  const expectedWpm = input.durationSec > 0 ? calcWpm(input.charsCorrect, input.durationSec) : 0;

  const isNumericTamper =
    input.accuracy < 0 ||
    input.accuracy > 100 ||
    input.charsCorrect > totalChars ||
    (input.durationSec > 0 &&
      input.wpm >= 35 &&
      Math.abs(expectedWpm - input.wpm) > Math.max(12, expectedWpm * 0.35));

  // Auto-exclude obvious key-mash / invalid runs without polluting the review queue
  if (
    !isNumericTamper &&
    (input.accuracy < 50 ||
      input.charsCorrect < 10 ||
      (input.charsIncorrect > input.charsCorrect * 2 && input.accuracy < 55))
  ) {
    return {
      outcome: "invalid",
      isInvalid: true,
      isFlagged: false,
      severity: null,
      score: 0,
      reasons: ["invalid low-accuracy / key-spam run (auto-excluded)"],
      signals: [],
      flagReason: null,
    };
  }

  // Exempt practice/funbox/custom/zen modes from cheat flagging (except blatant numeric tampering)
  if (!isNumericTamper && (input.practiceOnly || input.mode === "zen" || input.source === "custom")) {
    return {
      outcome: "exempt",
      isInvalid: false,
      isFlagged: false,
      severity: null,
      score: 0,
      reasons: [],
      signals: [],
      flagReason: null,
    };
  }

  let score = 0;
  const reasons: string[] = [];
  let hardFail = false;

  const addSignal = (
    category: AntiCheatSignalCategory,
    pts: number,
    reason: string,
    isHard = false
  ) => {
    score += pts;
    reasons.push(reason);
    signals.push({ category, points: pts, label: reason, hard: isHard });
    if (isHard) hardFail = true;
  };

  const tel = input.telemetry;
  const isTouchOrIme = tel?.inputDevice === "touch" || Boolean(tel?.imeComposed);
  const netThreshold =
    input.language === "cli" || input.language === "text" || input.language === "bash" ? 270 : 250;

  // 1. Speed & Snippet Integrity (never trigger on rawWpm or low-accuracy runs)
  if (input.targetCode) {
    const repReason = detectRepetitiveText(input.targetCode);
    if (repReason) {
      addSignal("speed_integrity", 85, repReason, true);
    }
  }
  if (input.durationSec > 0 && input.durationSec < 5 && input.wpm >= 195 && input.mode !== "time") {
    addSignal("speed_integrity", 45, "very short high-speed burst");
  }
  if (input.wpm > netThreshold && input.accuracy >= 55 && input.charsCorrect >= 20) {
    addSignal("speed_integrity", 90, "net speed exceeds human threshold", true);
  }
  if (
    input.durationSec > 0 &&
    Math.abs(expectedWpm - input.wpm) > Math.max(10, expectedWpm * 0.3)
  ) {
    addSignal("speed_integrity", 85, "wpm mismatch with character count", true);
  }
  if (input.rawWpm + 18 < input.wpm && input.wpm >= 50) {
    addSignal("speed_integrity", 75, "raw wpm far below net wpm", true);
  }
  if (input.accuracy < 0 || input.accuracy > 100) {
    addSignal("speed_integrity", 80, "invalid accuracy range", true);
  }
  if (input.charsCorrect > totalChars) {
    addSignal("speed_integrity", 85, "character count inconsistency", true);
  }
  if (typeof input.cpm === "number" && input.cpm > 0 && input.durationSec >= 3) {
    const expectedCpm = (input.charsCorrect / input.durationSec) * 60;
    if (Math.abs(expectedCpm - input.cpm) > Math.max(45, expectedCpm * 0.32)) {
      addSignal("speed_integrity", 75, "cpm mismatch", true);
    }
  }
  if (input.mode === "time") {
    const subSec = Number(input.subMode);
    if (Number.isFinite(subSec) && subSec >= 15 && input.durationSec < subSec * 0.6 && input.wpm >= 60) {
      addSignal("speed_integrity", 70, "timed duration shorter than mode", true);
    }
  }

  // 2. Timing & Cadence Telemetry (code-ergonomic & mobile/IME guardrails)
  if (tel) {
    if ((tel.untrustedEvents ?? 0) >= 3) {
      addSignal(
        "timing_cadence",
        85,
        `untrusted synthetic keystrokes (${Math.round(tel.untrustedEvents!)})`,
        true
      );
    }
    const burstLimit = isTouchOrIme ? 22 : 14;
    if ((tel.maxBurstChars ?? 0) >= burstLimit) {
      addSignal("timing_cadence", 65, `multi-char paste/burst (${Math.round(tel.maxBurstChars!)} chars)`);
    }
    if ((tel.pasteAttempts ?? 0) >= 3 && input.wpm >= 95) {
      addSignal("timing_cadence", 35, `repeated paste attempts (${Math.round(tel.pasteAttempts!)})`);
    }
    const sampleCount = tel.intervalSampleCount ?? 0;
    if (
      !isTouchOrIme &&
      sampleCount >= 45 &&
      input.wpm >= 95 &&
      typeof tel.intervalStdDevMs === "number" &&
      tel.intervalStdDevMs < 6
    ) {
      addSignal("timing_cadence", 55, `robotic keystroke cadence (std ${round1(tel.intervalStdDevMs)}ms)`);
    }
    if (
      !isTouchOrIme &&
      sampleCount >= 45 &&
      typeof tel.intervalMeanMs === "number" &&
      tel.intervalMeanMs > 0 &&
      tel.intervalMeanMs < 26 &&
      input.wpm >= 145
    ) {
      addSignal("timing_cadence", 55, `impossible avg key interval (${Math.round(tel.intervalMeanMs)}ms)`);
    }
    if (
      !isTouchOrIme &&
      sampleCount >= 35 &&
      input.wpm >= 100 &&
      typeof tel.dwellMeanMs === "number" &&
      typeof tel.dwellStdDevMs === "number" &&
      tel.dwellMeanMs < 12 &&
      tel.dwellStdDevMs < 2.2
    ) {
      addSignal("timing_cadence", 45, `unnatural key dwell distribution (${round1(tel.dwellStdDevMs)}ms)`);
    }
  }

  // 3. Replay & Timeline Consistency
  if (
    typeof input.consistency === "number" &&
    input.consistency >= 98.5 &&
    input.durationSec >= 10 &&
    input.charsCorrect >= 80 &&
    input.wpm >= 115 &&
    !isTouchOrIme
  ) {
    addSignal("replay_consistency", 40, `robotic consistency (${round1(input.consistency)}%)`);
  }
  if (Array.isArray(input.timeline) && input.timeline.length > 0) {
    let maxPointWpm = 0;
    for (const p of input.timeline) {
      if (Number.isFinite(p?.wpm) && p.wpm > maxPointWpm) maxPointWpm = p.wpm;
    }
    if (maxPointWpm > 360) {
      addSignal("replay_consistency", 60, `impossible 1s speed spike (${Math.round(maxPointWpm)} wpm)`);
    }
    if (input.timeline.length >= 10 && input.wpm >= 115 && !isTouchOrIme) {
      const vals = input.timeline.map((p) => Number(p.wpm) || 0);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / vals.length;
      const std = Math.sqrt(variance);
      if (std < 1.4) {
        addSignal("replay_consistency", 45, "flatline timeline variance");
      }
    }
  }
  if (input.replaySummary) {
    const rs = input.replaySummary;
    if (rs.nonMonotonicTimestamps > 0) {
      addSignal("replay_consistency", 80, "non-monotonic replay timestamps", true);
    }
    if (!isTouchOrIme && rs.maxPasteJump >= 20) {
      addSignal("replay_consistency", 60, `replay paste jump (${rs.maxPasteJump} chars)`);
    }
    if (
      rs.eventCount >= 20 &&
      rs.computedCharsCorrect > 0 &&
      Math.abs(rs.computedCharsCorrect - input.charsCorrect) > Math.max(18, input.charsCorrect * 0.35)
    ) {
      addSignal("replay_consistency", 55, "replay char count mismatch");
    }
  }

  // 4. Account Baseline Context (cannot alone trigger high risk)
  const base = input.playerBaseline;
  if (
    base &&
    base.cleanTests >= 5 &&
    base.avgWpm > 0 &&
    input.wpm >= Math.max(125, base.avgWpm * 2.2) &&
    input.wpm - base.bestWpm >= 50
  ) {
    addSignal("baseline_context", 35, `outlier jump (${Math.round(input.wpm)} vs ${Math.round(base.avgWpm)} avg)`);
  }

  const distinctCategories = new Set(signals.map((s) => s.category)).size;
  const isFlagged = hardFail || score >= 45;
  if (!isFlagged) {
    return {
      outcome: "clean",
      isInvalid: false,
      isFlagged: false,
      severity: null,
      score: Math.min(100, score),
      reasons,
      signals,
      flagReason: null,
    };
  }

  // Require >= 2 independent categories or hard tamper proof for high risk
  const rawCapped = Math.min(100, score);
  const cappedScore = !hardFail && distinctCategories < 2 ? Math.min(58, rawCapped) : rawCapped;
  const severity: FlagSeverity =
    cappedScore >= 75 && (hardFail || distinctCategories >= 2)
      ? "high"
      : cappedScore >= 45
      ? "medium"
      : "low";
  const outcome: AntiCheatOutcome = severity;
  const flagReason = `[${severity} · ${cappedScore}] ${reasons.join("; ")}`.slice(0, 220);

  return {
    outcome,
    isInvalid: false,
    isFlagged: true,
    severity,
    score: cappedScore,
    reasons,
    signals,
    flagReason,
  };
}

export function parseFlagReason(raw: string | null | undefined): ParsedFlagReason {
  const clean = (raw || "").trim();
  if (!clean) {
    return {
      severity: "medium",
      score: null,
      reasons: ["flagged for review"],
      summary: "flagged for review",
    };
  }

  const tagged = clean.match(/^\[(high|medium|low|admin|manual)(?:\s*[·•-]\s*(\d+))?\]\s*(.*)$/i);
  if (tagged) {
    const rawSev = tagged[1]!.toLowerCase();
    const severity: FlagSeverity =
      rawSev === "admin" ? "manual" : (rawSev as FlagSeverity);
    const score = tagged[2] ? Number(tagged[2]) : null;
    const summary = tagged[3]?.trim() || "flagged by admin";
    const reasons = summary
      .split(/\s*;\s*/)
      .map((r) => r.trim())
      .filter(Boolean);
    return { severity, score, reasons: reasons.length > 0 ? reasons : [summary], summary };
  }

  const lower = clean.toLowerCase();
  const severity: FlagSeverity =
    lower.includes("flagged by admin") || lower.includes("manual")
      ? "manual"
      : lower.includes("speed exceeds") ||
        lower.includes("mismatch") ||
        lower.includes("inconsistency") ||
        lower.includes("untrusted") ||
        lower.includes("burst")
      ? "high"
      : lower.includes("duration too short") || lower.includes("insufficient")
      ? "low"
      : "medium";
  const reasons = clean
    .split(/\s*;\s*/)
    .map((r) => r.trim())
    .filter(Boolean);
  return { severity, score: null, reasons: reasons.length > 0 ? reasons : [clean], summary: clean };
}
