import { dayStringForOffset } from "./timezone";

export interface EffectiveStreak {
  current: number;
  longest: number;
  lastDay: string;
  activeToday: boolean;
  atRisk: boolean;
}

export function utcDayString(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function previousUtcDay(day: string): string {
  const parsed = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return utcDayString(new Date(Date.now() - 86_400_000));
  parsed.setUTCDate(parsed.getUTCDate() - 1);
  return utcDayString(parsed);
}

export function resolveEffectiveStreak(
  current: number,
  longest: number,
  lastDay: string,
  now: Date = new Date(),
  tzOffsetMinutes = 0
): EffectiveStreak {
  const today = dayStringForOffset(now, tzOffsetMinutes);
  const yesterday = previousUtcDay(today);
  const safeCurrent = Math.max(0, Math.floor(Number(current) || 0));
  const safeLongest = Math.max(safeCurrent, Math.floor(Number(longest) || 0));
  const cleanLast = (lastDay || "").slice(0, 10);

  if (!cleanLast || safeCurrent <= 0) {
    return {
      current: 0,
      longest: safeLongest,
      lastDay: cleanLast,
      activeToday: false,
      atRisk: false,
    };
  }

  if (cleanLast === today || cleanLast > today) {
    return {
      current: safeCurrent,
      longest: safeLongest,
      lastDay: cleanLast,
      activeToday: true,
      atRisk: false,
    };
  }

  if (cleanLast === yesterday) {
    return {
      current: safeCurrent,
      longest: safeLongest,
      lastDay: cleanLast,
      activeToday: false,
      atRisk: true,
    };
  }

  // Older than yesterday — streak lapsed
  return {
    current: 0,
    longest: safeLongest,
    lastDay: cleanLast,
    activeToday: false,
    atRisk: false,
  };
}

export function computeStreaksFromDates(
  isoDates: string[],
  now: Date = new Date(),
  tzOffsetMinutes = 0
): EffectiveStreak {
  const daySet = new Set<string>();
  for (const iso of isoDates) {
    if (typeof iso !== "string" || iso.length < 10) continue;
    if (iso.length === 10) {
      daySet.add(iso);
    } else {
      const parsed = new Date(iso);
      if (!Number.isNaN(parsed.getTime())) {
        daySet.add(dayStringForOffset(parsed, tzOffsetMinutes));
      } else {
        daySet.add(iso.slice(0, 10));
      }
    }
  }
  if (daySet.size === 0) {
    return { current: 0, longest: 0, lastDay: "", activeToday: false, atRisk: false };
  }

  const sorted = Array.from(daySet).sort(); // ascending YYYY-MM-DD
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (previousUtcDay(sorted[i]!) === sorted[i - 1]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const lastDay = sorted[sorted.length - 1]!;
  return resolveEffectiveStreak(run, longest, lastDay, now, tzOffsetMinutes);
}

export function nextStreakState(
  current: number,
  longest: number,
  lastDay: string,
  now: Date = new Date(),
  tzOffsetMinutes = 0
): { current: number; longest: number; lastDay: string } {
  const today = dayStringForOffset(now, tzOffsetMinutes);
  const yesterday = previousUtcDay(today);
  const safeCurrent = Math.max(0, Math.floor(Number(current) || 0));
  const safeLongest = Math.max(safeCurrent, Math.floor(Number(longest) || 0));
  const cleanLast = (lastDay || "").slice(0, 10);

  if (cleanLast === today || (cleanLast && cleanLast > today)) {
    const nextCurrent = Math.max(1, safeCurrent);
    return {
      current: nextCurrent,
      longest: Math.max(safeLongest, nextCurrent),
      lastDay: cleanLast > today ? cleanLast : today,
    };
  }

  if (cleanLast === yesterday) {
    const nextCurrent = safeCurrent + 1;
    return {
      current: nextCurrent,
      longest: Math.max(safeLongest, nextCurrent),
      lastDay: today,
    };
  }

  return {
    current: 1,
    longest: Math.max(safeLongest, 1),
    lastDay: today,
  };
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

export function getNextStreakMilestone(
  current: number
): { target: number; remaining: number; progress: number } | null {
  const safe = Math.max(0, Math.floor(Number(current) || 0));
  for (const target of STREAK_MILESTONES) {
    if (safe < target) {
      return {
        target,
        remaining: target - safe,
        progress: Math.min(1, Math.max(0, safe / target)),
      };
    }
  }
  return null;
}

export function getMsUntilStreakReset(
  now: Date = new Date(),
  tzOffsetMinutes = 0
): number {
  const offsetMs = Math.max(-720, Math.min(840, Math.trunc(tzOffsetMinutes))) * 60_000;
  const shifted = new Date(now.getTime() + offsetMs);
  const nextMidnightMs =
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + 1) -
    offsetMs;
  return Math.max(0, nextMidnightMs - now.getTime());
}

export function isStreakUrgent(
  atRisk: boolean,
  now: Date = new Date(),
  tzOffsetMinutes = 0,
  urgentHours = 6
): boolean {
  return Boolean(atRisk) && getMsUntilStreakReset(now, tzOffsetMinutes) <= urgentHours * 3600_000;
}

export function getStreakResetCountdown(
  now: Date = new Date(),
  tzOffsetMinutes = 0
): string {
  const remainingSec = Math.floor(getMsUntilStreakReset(now, tzOffsetMinutes) / 1000);
  const hrs = Math.floor(remainingSec / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"] as const;

export function getRecentStreakDays(
  heatmap: Record<string, number>,
  now: Date = new Date(),
  count = 7,
  tzOffsetMinutes = 0
): Array<{ date: string; label: string; active: boolean; isToday: boolean }> {
  const days = Math.max(1, Math.min(14, Math.floor(count)));
  const offsetMs = Math.max(-720, Math.min(840, Math.trunc(tzOffsetMinutes))) * 60_000;
  const shiftedNow = new Date(now.getTime() + offsetMs);
  const todayShifted = new Date(
    Date.UTC(
      shiftedNow.getUTCFullYear(),
      shiftedNow.getUTCMonth(),
      shiftedNow.getUTCDate()
    )
  );
  const out: Array<{ date: string; label: string; active: boolean; isToday: boolean }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(todayShifted.getTime());
    d.setUTCDate(d.getUTCDate() - i);
    const iso = utcDayString(d);
    out.push({
      date: iso,
      label: WEEKDAY_INITIALS[d.getUTCDay()] ?? "?",
      active: (heatmap[iso] ?? 0) > 0,
      isToday: i === 0,
    });
  }
  return out;
}
