"use client";

import { useState } from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { parseFlagReason, type FlagSeverity } from "@/lib/scoring";

export interface FlaggedResultRow {
  id: string;
  userId?: string | null;
  username: string;
  flaggedCount: number;
  language: string;
  mode: string;
  subMode: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  cleanAvgWpm: number | null;
  flagReason: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  id: string;
  action: string;
  adminUsername: string;
  targetType: string;
  targetId: string | null;
  details: string;
  createdAt: string;
}

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminModerationTabProps {
  flaggedResults: FlaggedResultRow[];
  auditLogs: AuditLogRow[];
  selectedFlagged: string[];
  onSelectedFlaggedChange: (ids: string[]) => void;
  modSearch: string;
  onModSearchChange: (q: string) => void;
  modSeverity: "all" | FlagSeverity;
  onModSeverityChange: (sev: "all" | FlagSeverity) => void;
  modPlayerType: "all" | "users" | "guests";
  onModPlayerTypeChange: (pt: "all" | "users" | "guests") => void;
  onOpenReview: (id: string, queueIds: string[]) => void;
  onModerateResult: (id: string, action: "approve" | "delete") => Promise<void> | void;
  onBulkModerate: (action: "approve" | "delete", overrideIds?: string[]) => Promise<void> | void;
  onExportAuditJson: () => void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

function severityTextClass(sev: FlagSeverity) {
  switch (sev) {
    case "high":
      return "text-[var(--error)]";
    case "medium":
      return "text-[var(--main)]";
    case "manual":
      return "text-[var(--text)]";
    case "low":
    default:
      return "text-[var(--sub)]";
  }
}

function formatAuditDetails(raw: string): string {
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const parts: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (v === null || v === undefined || v === "") continue;
      parts.push(`${k}: ${String(v).slice(0, 60)}`);
    }
    return parts.length > 0 ? parts.join(" | ") : "—";
  } catch {
    return "—";
  }
}

export function AdminModerationTab({
  flaggedResults,
  auditLogs,
  selectedFlagged,
  onSelectedFlaggedChange,
  modSearch,
  onModSearchChange,
  modSeverity,
  onModSeverityChange,
  modPlayerType,
  onModPlayerTypeChange,
  onOpenReview,
  onModerateResult,
  onBulkModerate,
  onExportAuditJson,
  askConfirm,
}: AdminModerationTabProps) {
  const [subTab, setSubTab] = useState<"queue" | "audit">("queue");

  const parsedFlagged = flaggedResults.map((r) => ({
    ...r,
    parsed: parseFlagReason(r.flagReason),
  }));
  const highCount = parsedFlagged.filter((r) => r.parsed.severity === "high").length;
  const medCount = parsedFlagged.filter((r) => r.parsed.severity === "medium").length;
  const guestFlaggedIds = parsedFlagged.filter((r) => !r.userId).map((r) => r.id);
  const userFlaggedCount = parsedFlagged.length - guestFlaggedIds.length;

  const q = modSearch.trim().toLowerCase();
  const filteredFlagged = parsedFlagged.filter((r) => {
    if (modSeverity !== "all" && r.parsed.severity !== modSeverity) return false;
    if (modPlayerType === "users" && !r.userId) return false;
    if (modPlayerType === "guests" && r.userId) return false;
    if (q) {
      const hay = `${r.username} ${r.language} ${r.flagReason ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Segmented sub-tabs */}
      <div className="flex items-center gap-1 bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-1 rounded-lg w-fit text-xs">
        <button
          type="button"
          onClick={() => setSubTab("queue")}
          className={`px-3 h-7 rounded-md cursor-pointer transition-colors tabular-nums ${
            subTab === "queue"
              ? "bg-[var(--bg)] text-[var(--main)] font-medium"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          Flagged queue ({parsedFlagged.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("audit")}
          className={`px-3 h-7 rounded-md cursor-pointer transition-colors tabular-nums ${
            subTab === "audit"
              ? "bg-[var(--bg)] text-[var(--main)] font-medium"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          Audit logs ({auditLogs.length})
        </button>
      </div>

      {subTab === "queue" ? (
        <div className="flex flex-col gap-4">
          {/* Queue summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-1">
              <span className="text-xs text-[var(--sub)]">Flagged queue</span>
              <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                {parsedFlagged.length}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-1">
              <span className="text-xs text-[var(--sub)]">High risk</span>
              <span className="text-2xl font-medium text-[var(--error)] tabular-nums leading-none">
                {highCount}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-1">
              <span className="text-xs text-[var(--sub)]">Medium risk</span>
              <span className="text-2xl font-medium text-[var(--main)] tabular-nums leading-none">
                {medCount}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col gap-1">
              <span className="text-xs text-[var(--sub)]">Users / guests</span>
              <span className="text-2xl font-medium text-[var(--text)] tabular-nums leading-none">
                {userFlaggedCount} / {guestFlaggedIds.length}
              </span>
            </div>
          </div>

          {/* Filter bar */}
          <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={modSearch}
                onChange={(e) => onModSearchChange(e.target.value)}
                placeholder="Search player or signal"
                className="tc-input bg-[var(--bg)] text-xs py-1.5 px-3 w-48"
              />
              <div className="flex items-center gap-1 bg-[var(--bg)] p-0.5 rounded-md">
                {(["all", "high", "medium", "low", "manual"] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => onModSeverityChange(sev)}
                    className={`px-2 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                      modSeverity === sev
                        ? "bg-[var(--bg-alt)] text-[var(--main)]"
                        : "text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 bg-[var(--bg)] p-0.5 rounded-md">
                {(["all", "users", "guests"] as const).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => onModPlayerTypeChange(pt)}
                    className={`px-2 py-1 rounded text-[0.7rem] cursor-pointer transition-colors ${
                      modPlayerType === pt
                        ? "bg-[var(--bg-alt)] text-[var(--main)]"
                        : "text-[var(--sub)] hover:text-[var(--text)]"
                    }`}
                  >
                    {pt}
                  </button>
                ))}
              </div>
            </div>
            {guestFlaggedIds.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: `Delete ${guestFlaggedIds.length} guest flagged result(s)?`,
                    description:
                      "All anonymous flagged runs in the queue will be permanently deleted.",
                    confirmLabel: "Delete guest flagged",
                    danger: true,
                    onConfirm: () => onBulkModerate("delete", guestFlaggedIds),
                  })
                }
                className="px-2.5 py-1.5 rounded-md bg-[var(--bg)] text-[var(--error)] hover:bg-[var(--error)]/15 transition-colors cursor-pointer text-[0.7rem] tabular-nums"
              >
                Delete guest flagged ({guestFlaggedIds.length})
              </button>
            )}
          </div>

          <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 overflow-x-auto">
            <div className="px-4 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--sub)] tabular-nums">
                Flagged results ({filteredFlagged.length})
              </span>
              {selectedFlagged.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onBulkModerate("approve")}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1 px-2.5 text-[var(--main)] tabular-nums"
                  >
                    Approve ({selectedFlagged.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete ${selectedFlagged.length} flagged result(s)?`,
                        description:
                          "Selected flagged runs and their replay blobs will be deleted permanently.",
                        confirmLabel: "Delete selected",
                        danger: true,
                        onConfirm: () => onBulkModerate("delete"),
                      })
                    }
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1 px-2.5 text-[var(--error)] tabular-nums"
                  >
                    Delete ({selectedFlagged.length})
                  </button>
                </div>
              )}
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                  <th className="py-2.5 px-4 font-normal w-8">
                    <CustomCheckbox
                      ariaLabel="Select all visible flagged results"
                      checked={
                        filteredFlagged.length > 0 &&
                        filteredFlagged.every((r) => selectedFlagged.includes(r.id))
                      }
                      onChange={(checked) =>
                        onSelectedFlaggedChange(checked ? filteredFlagged.map((r) => r.id) : [])
                      }
                    />
                  </th>
                  <th className="py-2.5 px-3 font-normal">Player</th>
                  <th className="py-2.5 px-3 font-normal">Lang / mode</th>
                  <th className="py-2.5 px-3 font-normal text-right">WPM / raw</th>
                  <th className="hidden md:table-cell py-2.5 px-3 font-normal text-right">Acc / cons</th>
                  <th className="py-2.5 px-3 font-normal">Risk &amp; signals</th>
                  <th className="hidden lg:table-cell py-2.5 px-3 font-normal text-right">When</th>
                  <th className="py-2.5 px-4 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFlagged.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[var(--sub)]">
                      {parsedFlagged.length === 0
                        ? "No flagged results right now"
                        : "No flagged results match these filters"}
                    </td>
                  </tr>
                ) : (
                  filteredFlagged.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <CustomCheckbox
                          ariaLabel={`Select flagged result by ${r.username}`}
                          checked={selectedFlagged.includes(r.id)}
                          onChange={(checked) =>
                            onSelectedFlaggedChange(
                              checked
                                ? [...selectedFlagged, r.id]
                                : selectedFlagged.filter((id) => id !== r.id)
                            )
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className={r.userId ? "text-[var(--text)]" : "text-[var(--sub)]"}>
                            {r.username}
                          </span>
                          {r.userId && r.flaggedCount >= 2 && (
                            <span className="text-[0.68rem] text-[var(--error)] tabular-nums">
                              ({r.flaggedCount} flags)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-[var(--text)]">{r.language}</div>
                        <div className="text-[0.66rem] text-[var(--sub)]">
                          {r.mode} {r.subMode !== r.mode ? r.subMode : ""}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                        <div className="text-[var(--error)]">
                          {Math.round(r.wpm)}{" "}
                          <span className="text-[var(--sub)]">/ {Math.round(r.rawWpm)}</span>
                        </div>
                        {r.cleanAvgWpm !== null && r.cleanAvgWpm > 0 && (
                          <div className="text-[0.66rem] text-[var(--sub)]">
                            avg {Math.round(r.cleanAvgWpm)}
                          </div>
                        )}
                      </td>
                      <td className="hidden md:table-cell py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                        <div className="text-[var(--text)]">{Math.round(r.accuracy)}%</div>
                        <div className="text-[0.66rem] text-[var(--sub)]">
                          {Math.round(r.consistency)}%
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span
                            className={`text-[0.68rem] leading-none tabular-nums ${severityTextClass(
                              r.parsed.severity
                            )}`}
                          >
                            {r.parsed.severity}
                            {r.parsed.score !== null ? ` (${r.parsed.score})` : ""}
                          </span>
                        </div>
                        <div className="text-[0.68rem] text-[var(--sub)] truncate">
                          {r.parsed.summary}
                        </div>
                      </td>
                      <td className="hidden lg:table-cell py-2.5 px-3 text-right text-[0.68rem] text-[var(--sub)] whitespace-nowrap tabular-nums">
                        {new Date(r.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenReview(
                                r.id,
                                filteredFlagged.map((x) => x.id)
                              )
                            }
                            className="inline-flex items-center gap-1 text-[var(--text)] hover:text-[var(--main)] cursor-pointer transition-colors"
                          >
                            <Eye size={13} strokeWidth={1.75} />
                            <span>Review</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onModerateResult(r.id, "approve")}
                            className="inline-flex items-center gap-1 text-[var(--main)] hover:underline cursor-pointer"
                          >
                            <CheckCircle2 size={13} strokeWidth={1.75} />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: `Delete flagged result by ${r.username}?`,
                                description:
                                  "This run and its replay data will be permanently deleted.",
                                confirmLabel: "Delete result",
                                danger: true,
                                onConfirm: () => onModerateResult(r.id, "delete"),
                              })
                            }
                            className="text-[var(--error)] hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 overflow-x-auto">
          <div className="px-4 pt-4 pb-2 flex items-center justify-between text-xs">
            <span className="text-[var(--sub)]">Admin audit log</span>
            <button
              type="button"
              onClick={onExportAuditJson}
              className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer transition-colors"
            >
              Export JSON
            </button>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
                <th className="py-2.5 px-4 font-normal">Action</th>
                <th className="py-2.5 px-3 font-normal">Admin</th>
                <th className="py-2.5 px-3 font-normal">Target</th>
                <th className="hidden md:table-cell py-2.5 px-3 font-normal">Details</th>
                <th className="py-2.5 px-4 font-normal text-right">Time</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--sub)]">
                    Audit log is empty
                  </td>
                </tr>
              ) : (
                auditLogs.map((l) => (
                  <tr key={l.id} className="border-b border-[var(--bg)]/60 last:border-b-0">
                    <td className="py-2.5 px-4 text-[var(--main)] whitespace-nowrap">{l.action}</td>
                    <td className="py-2.5 px-3 text-[var(--text)] whitespace-nowrap">{l.adminUsername}</td>
                    <td className="py-2.5 px-3 text-[var(--sub)] whitespace-nowrap">
                      {l.targetType}
                    </td>
                    <td className="hidden md:table-cell py-2.5 px-3 text-[0.68rem] text-[var(--sub)] max-w-[320px] truncate">
                      {formatAuditDetails(l.details)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--sub)] whitespace-nowrap tabular-nums">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
