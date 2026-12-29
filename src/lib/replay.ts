import type { LanguageId, TestMode } from "./types";

/**
 * Compact keystroke replay frame:
 *   [dtMs, "text"] -> append text after dtMs since previous frame
 *   [dtMs, -n]     -> delete n trailing characters after dtMs since previous frame
 */
export type ReplayFrame = [dtMs: number, op: string | number];

export interface ReplayDataDTO {
  resultId: string;
  username: string;
  avatarUrl: string;
  githubHandle: string;
  language: LanguageId;
  mode: TestMode;
  subMode: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  isFlagged: boolean;
  createdAt: string;
  targetCode: string;
  frames: ReplayFrame[];
}

export interface ReplayStep {
  tMs: number;
  typed: string;
  charIndex: number;
  correctChars: number;
  errorChars: number;
  keystrokes: number;
  errors: number;
  backspaces: number;
  hadMistake: boolean;
}

export interface CompiledReplay {
  steps: ReplayStep[];
  totalDurationMs: number;
  mistakeTimestampsMs: number[];
}

export const MAX_REPLAY_FRAMES = 2500;
export const MAX_TARGET_CODE_CHARS = 6000;
export const MAX_APPEND_LEN = 32;
const MAX_DT_MS = 60_000;
const MAX_MISTAKE_MARKERS = 120;

export function sanitizeReplayPayload(
  rawTargetCode: unknown,
  rawFrames: unknown
): { targetCode: string; frames: ReplayFrame[] } | null {
  if (typeof rawTargetCode !== "string") return null;
  const targetCode = rawTargetCode.slice(0, MAX_TARGET_CODE_CHARS);
  if (targetCode.length === 0) return null;
  if (!Array.isArray(rawFrames)) return null;

  const frames: ReplayFrame[] = [];
  const cap = Math.min(rawFrames.length, MAX_REPLAY_FRAMES);
  for (let i = 0; i < cap; i++) {
    const entry = rawFrames[i];
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const rawDt = Number(entry[0]);
    if (!Number.isFinite(rawDt)) continue;
    const dt = Math.max(0, Math.min(MAX_DT_MS, Math.round(rawDt)));
    const op = entry[1];
    if (typeof op === "string") {
      if (op.length === 0 || op.length > MAX_APPEND_LEN) continue;
      frames.push([dt, op]);
    } else if (typeof op === "number" && Number.isFinite(op)) {
      const n = Math.trunc(op);
      if (n >= -32 && n <= -1) {
        frames.push([dt, n]);
      }
    }
  }

  if (frames.length < 3) return null;
  return { targetCode, frames };
}

export function compileReplayTimeline(
  targetCode: string,
  frames: ReplayFrame[]
): CompiledReplay {
  const steps: ReplayStep[] = [
    {
      tMs: 0,
      typed: "",
      charIndex: 0,
      correctChars: 0,
      errorChars: 0,
      keystrokes: 0,
      errors: 0,
      backspaces: 0,
      hadMistake: false,
    },
  ];
  const mistakeTimestampsMs: number[] = [];

  let tMs = 0;
  let typed = "";
  let keystrokes = 0;
  let errors = 0;
  let backspaces = 0;
  const autoInserted = new Set<number>();

  for (const frame of frames) {
    if (!Array.isArray(frame) || frame.length < 2) continue;
    const dt = Math.max(0, Math.min(MAX_DT_MS, Math.round(Number(frame[0]) || 0)));
    const op = frame[1];
    tMs += dt;
    let hadMistake = false;

    if (typeof op === "string") {
      if (op.length === 0) continue;
      const isAutoIndentAppend =
        op.length > 1 && op[0] === "\n" && /^ +$/.test(op.slice(1));
      for (let i = 0; i < op.length; i++) {
        const ch = op[i]!;
        const pos = typed.length;
        typed += ch;
        if (isAutoIndentAppend && i > 0) {
          autoInserted.add(pos);
          continue;
        }
        keystrokes += 1;
        if (pos < targetCode.length && ch !== targetCode[pos]) {
          errors += 1;
          hadMistake = true;
        }
      }
    } else if (typeof op === "number" && op < 0) {
      const del = Math.min(typed.length, Math.abs(Math.trunc(op)));
      if (del > 0) {
        typed = typed.slice(0, typed.length - del);
        for (const idx of autoInserted) {
          if (idx >= typed.length) autoInserted.delete(idx);
        }
        backspaces += 1;
        hadMistake = true;
      }
    }

    if (hadMistake && mistakeTimestampsMs.length < MAX_MISTAKE_MARKERS) {
      mistakeTimestampsMs.push(tMs);
    }

    let correctChars = 0;
    let errorChars = 0;
    const compareLen = Math.min(typed.length, targetCode.length);
    for (let i = 0; i < compareLen; i++) {
      if (autoInserted.has(i)) continue;
      if (typed[i] === targetCode[i]) correctChars += 1;
      else errorChars += 1;
    }
    if (typed.length > targetCode.length) {
      errorChars += typed.length - targetCode.length;
    }

    steps.push({
      tMs,
      typed,
      charIndex: Math.min(typed.length, targetCode.length),
      correctChars,
      errorChars,
      keystrokes,
      errors,
      backspaces,
      hadMistake,
    });
  }

  const totalDurationMs = Math.max(100, steps[steps.length - 1]!.tMs);
  return { steps, totalDurationMs, mistakeTimestampsMs };
}

export function getReplayStepAt(steps: ReplayStep[], elapsedMs: number): ReplayStep {
  if (steps.length === 0) {
    return {
      tMs: 0,
      typed: "",
      charIndex: 0,
      correctChars: 0,
      errorChars: 0,
      keystrokes: 0,
      errors: 0,
      backspaces: 0,
      hadMistake: false,
    };
  }
  if (elapsedMs <= 0) return steps[0]!;
  const last = steps[steps.length - 1]!;
  if (elapsedMs >= last.tMs) return last;

  let lo = 0;
  let hi = steps.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (steps[mid]!.tMs <= elapsedMs) lo = mid;
    else hi = mid - 1;
  }
  return steps[lo]!;
}
