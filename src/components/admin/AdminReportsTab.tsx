"use client";

import { useCallback, useEffect, useState } from "react";

interface AdminReportRow {
  id: string;
  reporterUserId: string | null;
  reporterUsername: string;
  targetType: "user" | "result" | "snippet";
  targetId: string;
  targetUsername: string;
  reason: string;
  details: string;
  metadata: Record<string, unknown>;
  status: "open" | "resolved" | "dismissed";
  reviewerUsername: string | null;
  reviewedAt: string | null;
  resolutionNote: string;
  createdAt: string;
}

interface AdminReportsTabProps {
  onCountsChange?: (counts: { open: number; resolved: number; dismissed: number }) => void;
}

export function AdminReportsTab({ onCountsChange }: AdminReportsTabProps) {
  const [statusFilter, setStatusFilter] = useState<"open" | "resolved" | "dismissed" | "all">("open");
  const [typeFilter, setTypeFilter] = useState<"all" | "user" | "result" | "snippet">("all");
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [counts, setCounts] = useState({ open: 0, resolved: 0, dismissed: 0 });
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/reports?status=${encodeURIComponent(statusFilter)}&targetType=${encodeURIComponent(typeFilter)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        reports?: AdminReportRow[];
        counts?: { open: number; resolved: number; dismissed: number };
      };
      if (res.ok && Array.isArray(data.reports)) {
        setReports(data.reports);
      }
      if (data.counts) {
        setCounts(data.counts);
        onCountsChange?.(data.counts);
      }
    } finally {
      setLoading(false);
    }
  }, [onCountsChange, statusFilter, typeFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const updateReport = async (id: string, status: "open" | "resolved" | "dismissed") => {
    setBusyId(id);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status,
          resolutionNote: notes[id] ?? "",
        }),
      });
      if (res.ok) {
        setMsg(`Report marked ${status}.`);
        await loadReports();
      } else {
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        setMsg(d?.error || "Could not update report.");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["open", "resolved", "dismissed", "all"] as const).map((st) => {
            const countLabel =
              st === "open"
                ? counts.open
                : st === "resolved"
                ? counts.resolved
                : st === "dismissed"
                ? counts.dismissed
                : counts.open + counts.resolved + counts.dismissed;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 h-8 rounded-lg text-xs cursor-pointer transition-colors border ${
                  active
                    ? "bg-[var(--bg)] text-[var(--main)] border-[var(--main)]/60 font-medium"
                    : "text-[var(--sub)] hover:text-[var(--text)] border-[var(--sub-alt)]/40"
                }`}
              >
                {st} ({countLabel})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "user", "result", "snippet"] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setTypeFilter(tp)}
              className={`px-2.5 h-8 rounded-lg text-xs cursor-pointer transition-colors border ${
                typeFilter === tp
                  ? "bg-[var(--bg)] text-[var(--text)] border-[var(--sub-alt)]"
                  : "text-[var(--sub)] hover:text-[var(--text)] border-transparent"
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="text-xs text-[var(--main)] bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 rounded-lg px-3 py-2">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-6 text-xs text-[var(--sub)]">
          Loading reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-6 text-xs text-[var(--sub)]">
          No reports matching this filter.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((r) => {
            const snippetPreview =
              typeof r.metadata?.snippetPreview === "string" ? r.metadata.snippetPreview : "";
            return (
              <div
                key={r.id}
                className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--sub-alt)]/60 text-[var(--main)] font-medium">
                      {r.targetType}
                    </span>
                    <span className="text-[var(--text)] font-medium">
                      {r.targetUsername || r.targetId || "snippet"}
                    </span>
                    <span className="text-[var(--sub)]">reason: {r.reason}</span>
                  </div>
                  <div className="text-[0.72rem] text-[var(--sub)]">
                    by {r.reporterUsername} · {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>

                {r.details && (
                  <p className="text-xs text-[var(--text)]/90 whitespace-pre-wrap leading-relaxed">
                    {r.details}
                  </p>
                )}

                {snippetPreview && (
                  <pre className="rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/50 p-2.5 text-[0.72rem] text-[var(--sub)] overflow-x-auto font-mono-code">
                    {snippetPreview}
                  </pre>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={notes[r.id] ?? r.resolutionNote}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    placeholder="Optional admin resolution note..."
                    className="tc-input flex-1 min-w-[200px] text-xs py-1.5"
                  />
                  {r.status !== "resolved" && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void updateReport(r.id, "resolved")}
                      className="tc-btn-primary text-xs px-3 h-8"
                    >
                      resolve
                    </button>
                  )}
                  {r.status !== "dismissed" && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void updateReport(r.id, "dismissed")}
                      className="tc-btn-subtle text-xs px-3 h-8"
                    >
                      dismiss
                    </button>
                  )}
                  {r.status !== "open" && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void updateReport(r.id, "open")}
                      className="tc-btn-subtle text-xs px-3 h-8"
                    >
                      reopen
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
