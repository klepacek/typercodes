"use client";

import { useMemo } from "react";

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
  const { weeks, monthLabels, displayTotal, maxCount } = useMemo(() => {
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayDayOfWeek = todayUtc.getUTCDay(); // 0 = Sun ... 6 = Sat

    // 53 columns ending in the current UTC week (Sunday-aligned so row 1=mon, 3=wed, 5=fri)
    const numWeeks = 53;
    const startUtc = new Date(todayUtc.getTime());
    startUtc.setUTCDate(startUtc.getUTCDate() - ((numWeeks - 1) * 7 + todayDayOfWeek));

    const yearAgoUtc = new Date(todayUtc.getTime());
    yearAgoUtc.setUTCDate(yearAgoUtc.getUTCDate() - 364);
    const yearAgoIso = yearAgoUtc.toISOString().slice(0, 10);

    const gridWeeks: Array<Array<{ date: string; count: number; future: boolean }>> = [];
    let sumLastYear = 0;
    let maxVal = 0;

    for (let w = 0; w < numWeeks; w++) {
      const col: Array<{ date: string; count: number; future: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startUtc.getTime());
        cellDate.setUTCDate(cellDate.getUTCDate() + w * 7 + d);
        const iso = cellDate.toISOString().slice(0, 10);
        const isFuture = cellDate.getTime() > todayUtc.getTime();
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
    // (skipping overlapping first column if too close to the next label).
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

  return (
    <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-5 sm:p-6 flex flex-col gap-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--sub)]">
        <span className="tabular-nums">
          {displayTotal.toLocaleString()} {displayTotal === 1 ? "test" : "tests"} last 12 months
        </span>
        <div className="flex items-center gap-1.5">
          <span>less</span>
          <div className="flex items-center gap-1">
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="w-3 h-3 rounded-[3px]"
                style={cellStyle(lvl)}
              />
            ))}
          </div>
          <span>more</span>
        </div>
      </div>

      {/* Scrollable 53-week UTC calendar */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 min-w-full">
          {/* Weekday labels (aligned to Sun=0..Sat=6) */}
          <div className="grid grid-rows-7 gap-[5px] text-[0.7rem] text-[var(--sub)] leading-none pr-1 select-none">
            <span className="h-[13px]" />
            <span className="h-[13px] flex items-center">monday</span>
            <span className="h-[13px]" />
            <span className="h-[13px] flex items-center">wednesday</span>
            <span className="h-[13px]" />
            <span className="h-[13px] flex items-center">friday</span>
            <span className="h-[13px]" />
          </div>

          {/* 53 week columns */}
          <div
            className="grid gap-[5px]"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(13px, 1fr))` }}
          >
            {weeks.map((col, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-[5px]">
                {col.map((cell) => {
                  if (cell.future) {
                    return <div key={cell.date} className="w-full aspect-square min-w-[13px]" />;
                  }
                  const lvl = getLevel(cell.count, maxCount);
                  return (
                    <div
                      key={cell.date}
                      title={`${cell.date} (UTC): ${cell.count} test${cell.count === 1 ? "" : "s"}`}
                      className="w-full aspect-square min-w-[13px] rounded-[3px] transition-opacity duration-150 hover:opacity-100 hover:ring-1 hover:ring-[var(--text)]/40"
                      style={cellStyle(lvl)}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          {/* Month footer spacer */}
          <div />

          {/* Month labels */}
          <div
            className="grid gap-[5px] text-[0.72rem] text-[var(--sub)] leading-none pt-0.5 select-none"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(13px, 1fr))` }}
          >
            {weeks.map((_, wIdx) => (
              <div key={wIdx} className="relative h-4 overflow-visible">
                {monthByCol.has(wIdx) && (
                  <span className="absolute left-0 top-0 whitespace-nowrap">
                    {monthByCol.get(wIdx)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* UTC note */}
      <p className="text-center text-[0.68rem] text-[var(--sub)]/75 pt-0.5">
        Note: All activity data is using UTC time.
      </p>
    </div>
  );
}
