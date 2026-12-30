export interface XpBreakdownItem {
  label: string;
  amount: number;
}

export interface XpLevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progressRatio: number;
  totalXp: number;
}

export interface XpGainResult {
  total: number;
  breakdown: XpBreakdownItem[];
}

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 49;
}

export function getLevelProgress(rawTotalXp: number): XpLevelProgress {
  const totalXp = Math.max(0, Math.floor(Number.isFinite(rawTotalXp) ? rawTotalXp : 0));
  let level = 1;
  let remaining = totalXp;
  let needed = xpForNextLevel(level);

  while (remaining >= needed && level < 9999) {
    remaining -= needed;
    level += 1;
    needed = xpForNextLevel(level);
  }

  return {
    level,
    xpIntoLevel: remaining,
    xpForNext: needed,
    progressRatio: needed > 0 ? Math.min(1, Math.max(0, remaining / needed)) : 1,
    totalXp,
  };
}

export function calculateTestXp(input: {
  durationSec: number;
  accuracy: number;
  isDaily?: boolean;
  isNewPb?: boolean;
  streakCurrent?: number;
  isFirstToday?: boolean;
}): XpGainResult {
  const durationSec = Math.max(0, Number.isFinite(input.durationSec) ? input.durationSec : 0);
  const accuracy = Math.max(0, Math.min(100, Number.isFinite(input.accuracy) ? input.accuracy : 0));

  const breakdown: XpBreakdownItem[] = [];
  const baseTyping = Math.max(10, Math.round(durationSec * 2));
  breakdown.push({ label: "time typing", amount: baseTyping });

  const penalty = accuracy < 100 ? Math.round((100 - accuracy) * 2.2) : 0;
  if (penalty > 0) {
    breakdown.push({ label: "accuracy penalty", amount: -penalty });
  }

  if (accuracy >= 99.95 && durationSec >= 10) {
    breakdown.push({ label: "perfect accuracy", amount: 25 });
  }

  if (input.isDaily) {
    breakdown.push({ label: "daily challenge", amount: 50 });
  }

  if (input.isNewPb) {
    breakdown.push({ label: "new pb", amount: 35 });
  }

  const streak = Math.max(0, Math.floor(input.streakCurrent ?? 0));
  if (streak >= 2 && input.isFirstToday) {
    breakdown.push({ label: "streak bonus", amount: Math.min(100, streak * 10) });
  }

  const sum = breakdown.reduce((acc, item) => acc + item.amount, 0);
  return {
    total: Math.max(5, sum),
    breakdown,
  };
}

export function formatClockDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(Number.isFinite(totalSec) ? totalSec : 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatOrdinalRank(rank: number): string {
  const n = Math.max(1, Math.floor(rank));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}
