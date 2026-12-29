"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatLocalShortDate,
  formatLocalTimezoneLabel,
  localDayString,
} from "@/lib/timezone";

interface ActivityHeatmapProps {
  heatmap: Record<string, number>;
  accent: string;
  totalTests?: number;
}

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

function getLevel(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (maxCount <= 4) {
    return Math.min(4, count) as 1 | 2 | 3 | 4;
  }
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function ActivityHeatmap({ heatmap, accent, totalTests }: ActivityHeatmapProps) {
  const [tzLabel, setTzLabel] = useState<string>("");
  const [hoveredCell, setHoveredCell] = useState<{ date: string; count: number } | null>(null);

  useEffect(() => {
    setTzLabel(formatLocalTimezoneLabel());
  }, []);

  const { weeks, monthLabels, displayTotal, maxCount } = useMemo(() => {
    const now = new Date();
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayDayOfWeek = todayLocal.getDay(); // 0 = Sun ... 6 = Sat

    // 53 columns ending in the current local week (Sunday-aligned so row 1=mon, 3=wed, 5=fri)
    const numWeeks = 53;
    const startLocal = new Date(todayLocal.getFullYear(), todayLocal.getMonth(), todayLocal.getDate());
    startLocal.setDate(startLocal.getDate() - ((numWeeks - 1) * 7 + todayDayOfWeek));

    const yearAgoLocal = new Date(todayLocal.getFullYear(), todayLocal.getMonth(), todayLocal.getDate());
    yearAgoLocal.setDate(yearAgoLocal.getDate() - 364);
    const yearAgoIso = localDayString(yearAgoLocal);

    const gridWeeks: Array<Array<{ date: string; count: number; future: boolean }>> = [];
    let sumLastYear = 0;
    let maxVal = 0;

    for (let w = 0; w < numWeeks; w++) {
      const col: Array<{ date: string; count: number; future: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startLocal.getFullYear(), startLocal.getMonth(), startLocal.getDate());
        cellDate.setDate(cellDate.getDate() + w * 7 + d);
        const iso = localDayString(cellDate);
        const isFuture = cellDate.getTime() > todayLocal.getTime();
        const count = isFuture ? 0 : heatmap[iso] ?? 0;
        if (!isFuture) {
          if (count > maxVal) maxVal = count;
          if (iso >= yearAgoIso) sumLastYear += count;
        }
        col.push({ date: iso, count, future: isFuture });
      }
      gridWeeks.push(col);
    }

    // Place month labels at the first week column containing the 1st of that month
    // (skipping overlapping labels that are too close together).
    const labels: Array<{ weekIndex: number; label: string }> = [];
    for (let w = 0; w < numWeeks; w++) {
      const firstOfMonth = gridWeeks[w]!.find((cell) => cell.date.endsWith("-01"));
      if (firstOfMonth) {
        const mIdx = Number(firstOfMonth.date.slice(5, 7)) - 1;
        const label = MONTH_NAMES[mIdx] ?? "";
        if (labels.length === 0 || w - labels[labels.length - 1]!.weekIndex >= 3) {
          labels.push({ weekIndex: w, label });
        }
      }
    }

    return {
      weeks: gridWeeks,
      monthLabels: labels,
      displayTotal: typeof totalTests === "number" ? totalTests : sumLastYear,
      maxCount: maxVal,
    };
  }, [heatmap, totalTests]);

  const cellStyle = (level: 0 | 1 | 2 | 3 | 4) => {
    if (level === 0) {
      return { backgroundColor: "var(--bg)", opacity: 0.9 };
    }
    const op = level === 1 ? 0.34 : level === 2 ? 0.56 : level === 3 ? 0.78 : 1;
    return { backgroundColor: accent, opacity: op };
  };

  const monthByCol = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of monthLabels) {
      map.set(item.weekIndex, item.label);
    }
    return map;
  }, [monthLabels]);

  const numWeeks = weeks.length;

  return (
    <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-4 sm:p-6 flex flex-col gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sub)]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="tabular-nums">
            {displayTotal.toLocaleString()} {displayTotal === 1 ? "test" : "tests"} last 12 months
          </span>
          {hoveredCell && (
            <span className="hidden sm:inline text-[var(--text)] tabular-nums truncate">
              {formatLocalShortDate(hoveredCell.date)} — {hoveredCell.count}{" "}
              {hoveredCell.count === 1 ? "test" : "tests"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span>less</span>
          <div className="flex items-center gap-1">
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[2px] sm:rounded-[3px]"
                style={cellStyle(lvl)}
              />
            ))}
          </div>
          <span>more</span>
        </div>
      </div>

      {/* Fluid 53-week local-time calendar (never horizontally scrollable) */}
      <div
        className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 sm:gap-x-3 gap-y-1.5 w-full"
        onMouseLeave={() => setHoveredCell(null)}
      >
        {/* Weekday labels aligned to Sun=0..Sat=6 */}
        <div className="grid grid-rows-7 gap-[2px] sm:gap-[3px] lg:gap-[4px] text-[0.6rem] sm:text-[0.68rem] text-[var(--sub)] leading-none pr-0.5 sm:pr-1 select-none items-center">
          <span />
          <span className="flex items-center">
            <span className="sm:hidden">mon</span>
            <span className="hidden sm:inline">monday</span>
          </span>
          <span />
          <span className="flex items-center">
            <span className="sm:hidden">wed</span>
            <span className="hidden sm:inline">wednesday</span>
          </span>
          <span />
          <span className="flex items-center">
            <span className="sm:hidden">fri</span>
            <span className="hidden sm:inline">friday</span>
          </span>
          <span />
        </div>

        {/* 53 fluid week columns */}
        <div
          className="grid gap-[2px] sm:gap-[3px] lg:gap-[4px] w-full min-w-0"
          style={{ gridTemplateColumns: `repeat(${numWeeks}, minmax(0, 1fr))` }}
        >
          {weeks.map((col, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-[2px] sm:gap-[3px] lg:gap-[4px] min-w-0">
              {col.map((cell) => {
                if (cell.future) {
                  return <div key={cell.date} className="w-full aspect-square" />;
                }
                const lvl = getLevel(cell.count, maxCount);
                return (
                  <div
                    key={cell.date}
                    title={`${formatLocalShortDate(cell.date)}: ${cell.count} test${cell.count === 1 ? "" : "s"}`}
                    onMouseEnter={() => setHoveredCell({ date: cell.date, count: cell.count })}
                    className="w-full aspect-square rounded-[2px] sm:rounded-[3px] transition-opacity duration-150 hover:opacity-100 hover:ring-1 hover:ring-[var(--text)]/45"
                    style={cellStyle(lvl)}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Month footer spacer */}
        <div />

        {/* Month labels aligned to the 53-column grid */}
        <div
          className="grid gap-[2px] sm:gap-[3px] lg:gap-[4px] text-[0.6rem] sm:text-[0.7rem] text-[var(--sub)] leading-none pt-0.5 select-none min-w-0"
          style={{ gridTemplateColumns: `repeat(${numWeeks}, minmax(0, 1fr))` }}
        >
          {weeks.map((_, wIdx) => (
            <div key={wIdx} className="relative h-3.5 sm:h-4 overflow-visible min-w-0">
              {monthByCol.has(wIdx) && (
                <span
                  className={`absolute top-0 whitespace-nowrap ${
                    wIdx >= numWeeks - 3 ? "right-0" : "left-0"
                  }`}
                >
                  {monthByCol.get(wIdx)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Subtle local timezone caption */}
      <p className="text-center text-[0.68rem] text-[var(--sub)]/75" suppressHydrationWarning>
        {tzLabel ? `Local time (${tzLabel})` : "Local time"}
      </p>
    </div>
  );
}
