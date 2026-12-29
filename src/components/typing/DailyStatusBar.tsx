"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

// Epoch for daily challenge numbering (#1 = 2026-01-01 local calendar day)
const DAILY_EPOCH_UTC_MS = Date.UTC(2026, 0, 1);

export function getDailyNumber(date: Date = new Date()): number {
  const todayLocalMs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((todayLocalMs - DAILY_EPOCH_UTC_MS) / 86_400_000);
  return Math.max(1, diffDays + 1);
}

export function formatLocalCountdown(now: Date = new Date()): string {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const remainingSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(remainingSec / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  const secs = remainingSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function DailyStatusBar() {
  const [dailyNum, setDailyNum] = useState<number>(() => getDailyNumber());
  const [countdown, setCountdown] = useState<string>(() => formatLocalCountdown());

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setDailyNum(getDailyNumber(now));
      setCountdown(formatLocalCountdown(now));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="flex items-center gap-3 rounded-lg bg-[var(--bg-alt)] px-3 py-2 sm:px-4 sm:py-2.5 text-[0.76rem] text-[var(--sub)] tabular-nums whitespace-nowrap"
      title="Resets daily at midnight in your local time"
    >
      <span className="text-[var(--main)] font-medium">#{dailyNum}</span>
      <span className="inline-flex items-center gap-1.5">
        <Clock size={12} strokeWidth={2.2} className="opacity-80" />
        <span>next in {countdown}</span>
      </span>
    </div>
  );
}
