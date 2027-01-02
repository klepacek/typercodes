"use client";

export interface AdminInsightsData {
  dau: number;
  wau: number;
  mau: number;
  dauMauRatio: number;
  signupConversionPct: number;
  retentionCohorts: Array<{
    label: string;
    signups: number;
    retainedD1: number;
    retainedD7: number;
  }>;
  wpmBuckets: Array<{ label: string; count: number }>;
  accBuckets: Array<{ label: string; count: number }>;
  peakHours: Array<{ hour: number; count: number }>;
}

interface AdminInsightsTabProps {
  insights?: AdminInsightsData | null;
  funnel?: {
    visited: number;
    started: number;
    completed: number;
    signedUp: number;
  } | null;
  byLanguage?: Array<{ language: string; count: number; avgWpm: number; guestCount?: number }>;
  byMode?: Array<{ mode: string; count: number }>;
}

export function AdminInsightsTab({
  insights,
  funnel,
  byLanguage = [],
  byMode = [],
}: AdminInsightsTabProps) {
  if (!insights) {
    return (
      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-6 text-sm text-[var(--sub)]">
        No insights loaded yet.
      </div>
    );
  }

  const maxWpmBucket = Math.max(1, ...insights.wpmBuckets.map((b) => b.count));
  const maxAccBucket = Math.max(1, ...insights.accBuckets.map((b) => b.count));
  const maxHourCount = Math.max(1, ...insights.peakHours.map((h) => h.count));
  const maxLangCount = Math.max(1, ...byLanguage.map((l) => l.count));
  const maxModeCount = Math.max(1, ...byMode.map((m) => m.count));

  const funnelRows = funnel
    ? [
        { label: "Visited site", count: funnel.visited, pct: 100 },
        {
          label: "Started typing",
          count: funnel.started,
          pct: funnel.visited > 0 ? Math.min(100, Math.round((funnel.started / funnel.visited) * 100)) : 0,
        },
        {
          label: "Completed run",
          count: funnel.completed,
          pct: funnel.visited > 0 ? Math.min(100, Math.round((funnel.completed / funnel.visited) * 100)) : 0,
        },
        {
          label: "New signups",
          count: funnel.signedUp,
          pct: funnel.visited > 0 ? Math.min(100, Math.round((funnel.signedUp / funnel.visited) * 100)) : 0,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: "DAU (24h)", value: insights.dau.toLocaleString() },
          { label: "WAU (7d)", value: insights.wau.toLocaleString() },
          { label: "MAU (30d)", value: insights.mau.toLocaleString() },
          { label: "Stickiness (DAU/MAU)", value: `${insights.dauMauRatio.toFixed(1)}%` },
          { label: "Signup conversion", value: `${insights.signupConversionPct.toFixed(1)}%` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-1"
          >
            <span className="text-[0.72rem] text-[var(--sub)]">{kpi.label}</span>
            <span className="text-xl font-semibold text-[var(--text)] tabular-nums">
              {kpi.value}
            </span>
          </div>
        ))}
      </div>

      {/* Funnel + Retention Cohorts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--text)]">Conversion funnel</h3>
            <span className="text-[0.72rem] text-[var(--sub)]">visitors to completion</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {funnelRows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text)]">{row.label}</span>
                  <span className="text-[var(--sub)] tabular-nums">
                    {row.count.toLocaleString()} ({row.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded bg-[var(--bg)] overflow-hidden">
                  <div
                    className="h-full rounded bg-[var(--main)] transition-opacity duration-150"
                    style={{ width: `${Math.max(2, row.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--text)]">Retention cohorts</h3>
            <span className="text-[0.72rem] text-[var(--sub)]">signups still active</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[var(--sub)] border-b border-[var(--sub-alt)]/40">
                  <th className="py-1.5 font-normal">Cohort</th>
                  <th className="py-1.5 font-normal text-right">Signups</th>
                  <th className="py-1.5 font-normal text-right">D1 retained</th>
                  <th className="py-1.5 font-normal text-right">D7 retained</th>
                </tr>
              </thead>
              <tbody>
                {insights.retentionCohorts.map((c) => {
                  const d1Pct = c.signups > 0 ? Math.round((c.retainedD1 / c.signups) * 100) : 0;
                  const d7Pct = c.signups > 0 ? Math.round((c.retainedD7 / c.signups) * 100) : 0;
                  return (
                    <tr key={c.label} className="border-b border-[var(--sub-alt)]/25 last:border-b-0">
                      <td className="py-2 text-[var(--text)]">{c.label}</td>
                      <td className="py-2 text-right tabular-nums text-[var(--sub)]">
                        {c.signups}
                      </td>
                      <td className="py-2 text-right tabular-nums text-[var(--text)]">
                        {c.retainedD1} ({d1Pct}%)
                      </td>
                      <td className="py-2 text-right tabular-nums text-[var(--main)]">
                        {c.retainedD7} ({d7Pct}%)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* WPM & Accuracy distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--text)]">WPM distribution</h3>
            <span className="text-[0.72rem] text-[var(--sub)]">clean tests</span>
          </div>
          <div className="flex flex-col gap-2">
            {insights.wpmBuckets.map((b) => (
              <div key={b.label} className="flex items-center gap-3 text-xs">
                <span className="w-16 text-[var(--sub)] tabular-nums shrink-0">{b.label}</span>
                <div className="flex-1 h-2 rounded bg-[var(--bg)] overflow-hidden">
                  <div
                    className="h-full rounded bg-[var(--main)]"
                    style={{ width: `${Math.round((b.count / maxWpmBucket) * 100)}%` }}
                  />
                </div>
                <span className="w-12 text-right text-[var(--text)] tabular-nums shrink-0">
                  {b.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--text)]">Accuracy distribution</h3>
            <span className="text-[0.72rem] text-[var(--sub)]">clean tests</span>
          </div>
          <div className="flex flex-col gap-2">
            {insights.accBuckets.map((b) => (
              <div key={b.label} className="flex items-center gap-3 text-xs">
                <span className="w-16 text-[var(--sub)] tabular-nums shrink-0">{b.label}</span>
                <div className="flex-1 h-2 rounded bg-[var(--bg)] overflow-hidden">
                  <div
                    className="h-full rounded bg-[var(--main)]"
                    style={{ width: `${Math.round((b.count / maxAccBucket) * 100)}%` }}
                  />
                </div>
                <span className="w-12 text-right text-[var(--text)] tabular-nums shrink-0">
                  {b.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Peak Hours */}
      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-[var(--text)]">Peak traffic hours (local time)</h3>
          <span className="text-[0.72rem] text-[var(--sub)]">00:00 to 23:00</span>
        </div>
        <div className="flex items-end gap-1 h-24 pt-2 overflow-x-auto">
          {insights.peakHours.map((h) => {
            const pct = Math.max(6, Math.round((h.count / maxHourCount) * 100));
            return (
              <div
                key={h.hour}
                title={`${String(h.hour).padStart(2, "0")}:00 · ${h.count} tests`}
                className="flex-1 min-w-[10px] flex flex-col items-center gap-1 h-full justify-end"
              >
                <div
                  className="w-full rounded-sm bg-[var(--main)]/85"
                  style={{ height: `${pct}%` }}
                />
                <span className="text-[0.58rem] text-[var(--sub)] tabular-nums">
                  {h.hour % 3 === 0 ? String(h.hour).padStart(2, "0") : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Languages & Modes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-2.5">
          <h3 className="text-sm font-medium text-[var(--text)]">Most played languages</h3>
          {byLanguage.slice(0, 8).map((l) => (
            <div key={l.language} className="flex items-center gap-3 text-xs">
              <span className="w-24 truncate text-[var(--text)] shrink-0">{l.language}</span>
              <div className="flex-1 h-2 rounded bg-[var(--bg)] overflow-hidden">
                <div
                  className="h-full rounded bg-[var(--main)]"
                  style={{ width: `${Math.round((l.count / maxLangCount) * 100)}%` }}
                />
              </div>
              <span className="w-20 text-right text-[var(--sub)] tabular-nums shrink-0">
                {l.count} ({l.avgWpm} wpm)
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-2.5">
          <h3 className="text-sm font-medium text-[var(--text)]">Most played modes</h3>
          {byMode.map((m) => (
            <div key={m.mode} className="flex items-center gap-3 text-xs">
              <span className="w-24 truncate text-[var(--text)] shrink-0">{m.mode}</span>
              <div className="flex-1 h-2 rounded bg-[var(--bg)] overflow-hidden">
                <div
                  className="h-full rounded bg-[var(--main)]"
                  style={{ width: `${Math.round((m.count / maxModeCount) * 100)}%` }}
                />
              </div>
              <span className="w-16 text-right text-[var(--sub)] tabular-nums shrink-0">
                {m.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
