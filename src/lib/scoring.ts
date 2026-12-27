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

export interface AntiCheatInput {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  durationSec: number;
}

export function evaluateAntiCheat(input: AntiCheatInput): {
  isFlagged: boolean;
  flagReason: string | null;
} {
  if (input.durationSec < 2) {
    return { isFlagged: true, flagReason: "duration too short" };
  }
  if (input.wpm > 260 || input.rawWpm > 320) {
    return { isFlagged: true, flagReason: "speed exceeds human threshold" };
  }
  const expectedWpm = calcWpm(input.charsCorrect, input.durationSec);
  if (Math.abs(expectedWpm - input.wpm) > Math.max(8, expectedWpm * 0.25)) {
    return { isFlagged: true, flagReason: "wpm mismatch with character count" };
  }
  if (input.accuracy < 0 || input.accuracy > 100) {
    return { isFlagged: true, flagReason: "invalid accuracy range" };
  }
  const totalChars = input.charsCorrect + input.charsIncorrect + input.charsExtra;
  if (totalChars < 5) {
    return { isFlagged: true, flagReason: "insufficient character sample" };
  }
  if (input.charsCorrect > totalChars) {
    return { isFlagged: true, flagReason: "character count inconsistency" };
  }
  return { isFlagged: false, flagReason: null };
}
