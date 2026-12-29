"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Check,
  ExternalLink,
  EyeOff,
  Globe,
  MessageSquare,
  Palette,
  RefreshCw,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { safeJson } from "@/lib/http";
import {
  auditThemeContrast,
  getPartnerThemeStatusLabel,
  sanitizePartnerColors,
  THEME_COLOR_TOKENS,
} from "@/lib/partnerThemes";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { CustomColorPicker } from "../ui/CustomColorPicker";
import { LocalDate } from "../ui/LocalDate";
import type {
  PartnerThemeColors,
  PartnerThemeDTO,
  PartnerThemeReviewDTO,
  PartnerThemeStatus,
  PartnerThemeTokenKey,
} from "@/lib/types";

interface PartnerAccountRow {
  id: string;
  username: string;
  email: string;
  avatarUrl: string;
  isPartner: boolean;
  role: "user" | "admin";
  themeCount: number;
  publishedCount: number;
  createdAt: string;
}

interface SearchUserRow {
  id: string;
  username: string;
  email: string;
  isPartner?: boolean;
}

const STATUS_FILTERS: Array<"all" | PartnerThemeStatus> = [
  "all",
  "submitted",
  "changes_requested",
  "approved",
  "published",
  "draft",
  "archived",
];

function ThemePreviewBox({ colors, name, creator }: { colors: PartnerThemeColors; name: string; creator: string }) {
  return (
    <div
      className="rounded-xl p-4 border font-mono text-xs flex flex-col gap-3"
      style={{
        backgroundColor: colors.bg,
        borderColor: colors.subAlt,
        color: colors.text,
      }}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: colors.sub }}>
        <span style={{ color: colors.main }}>{name}</span>
        <span>by {creator}</span>
      </div>
      <div className="leading-6 select-none">
        <div>
          <span style={{ color: colors.synCmt }}>{"// syntax contrast check"}</span>
        </div>
        <div>
          <span style={{ color: colors.synKw }}>fn </span>
          <span style={{ color: colors.synFn }}>measure</span>
          <span style={{ color: colors.synOp }}>{"(src: "}</span>
          <span style={{ color: colors.synType }}>str</span>
          <span style={{ color: colors.synOp }}>{") -> "}</span>
          <span style={{ color: colors.synNum }}>118</span>
          <span style={{ color: colors.synOp }}>{" {"}</span>
        </div>
        <div>
          <span style={{ color: colors.text }}>{"  let tag = "}</span>
          <span style={{ color: colors.synStr }}>{`"partner"`}</span>
          <span className="inline-block w-[2px] h-3.5 align-middle mx-0.5" style={{ backgroundColor: colors.caret }} />
          <span style={{ color: colors.error, textDecoration: "underline" }}>err</span>
          <span style={{ color: colors.sub }}>{" // rest"}</span>
        </div>
      </div>
      <div className="grid grid-cols-8 gap-1 pt-1">
        {THEME_COLOR_TOKENS.slice(0, 8).map((t) => (
          <div key={t.key} className="h-4 rounded" style={{ backgroundColor: colors[t.key] }} title={t.key} />
        ))}
      </div>
    </div>
  );
}

export function AdminPartnerThemesTab({
  onToast,
  onCountChange,
}: {
  onToast: (kind: "ok" | "err", msg: string) => void;
  onCountChange?: (submittedCount: number) => void;
}) {
  const [subTab, setSubTab] = useState<"queue" | "partners">("queue");
  const [statusFilter, setStatusFilter] = useState<"all" | PartnerThemeStatus>("all");
  const [themes, setThemes] = useState<PartnerThemeDTO[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [partners, setPartners] = useState<PartnerAccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<PartnerThemeReviewDTO[]>([]);
  const [reviewNote, setReviewNote] = useState("");
  const [flaggedTokens, setFlaggedTokens] = useState<PartnerThemeTokenKey[]>([]);
  const [busy, setBusy] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editColors, setEditColors] = useState<PartnerThemeColors | null>(null);
  const [editDrafts, setEditDrafts] = useState<PartnerThemeColors | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PartnerThemeDTO | null>(null);

  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<SearchUserRow[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const loadData = useCallback(
    async (filter = statusFilter) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/partner-themes?status=${encodeURIComponent(filter)}`,
          { cache: "no-store" }
        );
        const data = await safeJson<{
          themes?: PartnerThemeDTO[];
          counts?: Record<string, number>;
          partners?: PartnerAccountRow[];
        } | null>(res, null);
        if (data) {
          setThemes(data.themes ?? []);
          setCounts(data.counts ?? {});
          setPartners(data.partners ?? []);
          onCountChange?.(Number(data.counts?.submitted ?? 0));
          if (data.themes && data.themes.length > 0 && !data.themes.some((t) => t.id === selectedId)) {
            setSelectedId(data.themes[0]!.id);
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, selectedId, onCountChange]
  );

  useEffect(() => {
    void loadData(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const selectedTheme = useMemo(
    () => themes.find((t) => t.id === selectedId) ?? null,
    [themes, selectedId]
  );

  useEffect(() => {
    if (!selectedId) {
      setReviews([]);
      return;
    }
    void (async () => {
      const res = await fetch(`/api/admin/partner-themes/${encodeURIComponent(selectedId)}`, {
        cache: "no-store",
      });
      const data = await safeJson<{
        theme?: PartnerThemeDTO;
        reviews?: PartnerThemeReviewDTO[];
      } | null>(res, null);
      if (data?.reviews) setReviews(data.reviews);
      if (data?.theme) {
        setFlaggedTokens(data.theme.requestedTokens);
        setEditColors(data.theme.colors);
        setEditDrafts(data.theme.colors);
      }
    })();
  }, [selectedId]);

  const toggleFlag = (key: PartnerThemeTokenKey) => {
    setFlaggedTokens((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const runAction = async (
    action: "request_changes" | "approve" | "publish" | "unpublish" | "archive" | "edit" | "comment"
  ) => {
    if (!selectedTheme) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        action,
        message: reviewNote.trim(),
        flaggedTokens,
      };
      if (action === "edit" && editColors) {
        body.colors = editColors;
      }
      const res = await fetch(
        `/api/admin/partner-themes/${encodeURIComponent(selectedTheme.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const data = await safeJson<{
        theme?: PartnerThemeDTO;
        reviews?: PartnerThemeReviewDTO[];
        error?: string;
      } | null>(res, null);
      if (!res.ok) {
        onToast("err", data?.error || "Action failed");
        return;
      }
      setReviewNote("");
      if (data?.reviews) setReviews(data.reviews);
      if (data?.theme) {
        setThemes((prev) => prev.map((t) => (t.id === data.theme!.id ? data.theme! : t)));
        setFlaggedTokens(data.theme.requestedTokens);
      }
      setEditMode(false);
      void loadData(statusFilter);
      onToast("ok", `Updated "${selectedTheme.name}" (${action.replace(/_/g, " ")})`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTheme = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/partner-themes/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        onToast("err", "Delete failed");
        return;
      }
      onToast("ok", `Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      if (selectedId === deleteTarget.id) setSelectedId(null);
      void loadData(statusFilter);
    } finally {
      setBusy(false);
    }
  };

  const handleSearchUsers = async (q: string) => {
    setUserQuery(q);
    if (!q.trim()) {
      setUserResults([]);
      return;
    }
    setSearchingUsers(true);
    try {
      const res = await fetch(
        `/api/admin/users?q=${encodeURIComponent(q.trim())}&filter=all`,
        { cache: "no-store" }
      );
      const data = await safeJson<{ users?: SearchUserRow[] } | null>(res, null);
      setUserResults((data?.users ?? []).slice(0, 8));
    } finally {
      setSearchingUsers(false);
    }
  };

  const setPartnerFlag = async (userId: string, username: string, isPartner: boolean) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userId, isPartner }),
      });
      if (!res.ok) {
        onToast("err", "Could not update partner access");
        return;
      }
      onToast("ok", isPartner ? `Granted partner access to ${username}` : `Revoked partner access from ${username}`);
      setUserResults((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isPartner } : u))
      );
      void loadData(statusFilter);
    } finally {
      setBusy(false);
    }
  };

  const audit = useMemo(
    () => (selectedTheme ? auditThemeContrast(editMode && editColors ? editColors : selectedTheme.colors) : null),
    [selectedTheme, editMode, editColors]
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-alt)]">
          <button
            type="button"
            onClick={() => setSubTab("queue")}
            className={`px-3 h-8 rounded-md text-xs cursor-pointer transition-colors ${
              subTab === "queue"
                ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            Review queue ({counts.all ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("partners")}
            className={`px-3 h-8 rounded-md text-xs cursor-pointer transition-colors ${
              subTab === "partners"
                ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            Partner access ({partners.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadData(statusFilter)}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg-alt)] text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
        >
          <RefreshCw size={13} />
          <span>Refresh</span>
        </button>
      </div>

      {subTab === "queue" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 h-7 rounded-md text-xs cursor-pointer transition-colors tabular-nums ${
                  statusFilter === s
                    ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {s === "all" ? "all" : getPartnerThemeStatusLabel(s)} ({counts[s] ?? 0})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
            {/* Theme list */}
            <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-2 flex flex-col gap-1.5">
              {loading && <div className="p-3 text-xs text-[var(--sub)]">Loading...</div>}
              {!loading && themes.length === 0 && (
                <div className="p-4 text-xs text-[var(--sub)] text-center">
                  No partner themes in this status.
                </div>
              )}
              {themes.map((t) => {
                const active = selectedId === t.id;
                const a = auditThemeContrast(t.colors);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id);
                      setEditMode(false);
                    }}
                    className={`w-full text-left p-3 rounded-lg cursor-pointer transition-colors flex flex-col gap-1.5 border ${
                      active
                        ? "bg-[var(--bg)] border-[var(--main)]"
                        : "bg-transparent border-transparent hover:bg-[var(--bg)]/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--text)] truncate">{t.name}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.colors.bg }} />
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.colors.main }} />
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.colors.text }} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sub)]">
                      <span className="truncate">
                        {t.creatorUsername || t.creatorLabel} v{t.version}
                      </span>
                      <span
                        className={
                          t.status === "submitted"
                            ? "text-[var(--main)] font-medium"
                            : t.status === "changes_requested"
                            ? "text-[var(--error)]"
                            : ""
                        }
                      >
                        {getPartnerThemeStatusLabel(t.status)}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--sub)] tabular-nums">
                      contrast {a.score}% {a.fails > 0 ? `(${a.fails} fail)` : ""}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail pane */}
            {selectedTheme ? (
              <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-5 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-medium text-[var(--text)]">{selectedTheme.name}</h2>
                      <span className="text-xs font-mono text-[var(--sub)]">partner-{selectedTheme.slug}</span>
                      <span className="text-xs text-[var(--main)]">
                        {getPartnerThemeStatusLabel(selectedTheme.status)} v{selectedTheme.version}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--sub)] flex flex-wrap items-center gap-2">
                      <span>by {selectedTheme.creatorLabel || selectedTheme.creatorUsername}</span>
                      {selectedTheme.creatorUrl && (
                        <a
                          href={selectedTheme.creatorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--main)] hover:underline"
                        >
                          <span>{selectedTheme.creatorUrl}</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                    {selectedTheme.description && (
                      <p className="text-xs text-[var(--text)]/85">{selectedTheme.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode((v) => !v);
                        setEditColors(selectedTheme.colors);
                        setEditDrafts(selectedTheme.colors);
                      }}
                      className="px-3 h-8 rounded-lg bg-[var(--bg)] text-xs text-[var(--text)] hover:text-[var(--main)] cursor-pointer"
                    >
                      {editMode ? "Done tweaking" : "Direct edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedTheme)}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs text-[var(--error)] hover:bg-[var(--error)]/10 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <ThemePreviewBox
                  colors={editMode && editColors ? editColors : selectedTheme.colors}
                  name={selectedTheme.name}
                  creator={selectedTheme.creatorLabel || selectedTheme.creatorUsername || "partner"}
                />

                {audit && (
                  <div className="text-xs text-[var(--sub)] tabular-nums">
                    WCAG score: <span className={audit.fails > 0 ? "text-[var(--error)]" : "text-[var(--main)]"}>{audit.score}%</span> ({audit.passes} pass, {audit.warns} warn, {audit.fails} fail)
                  </div>
                )}

                {/* Flag tokens or direct edit */}
                {editMode && editColors && editDrafts ? (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {THEME_COLOR_TOKENS.map((tok) => (
                        <div key={tok.key} className="rounded-lg bg-[var(--bg)] p-2">
                          <CustomColorPicker
                            label={tok.key}
                            value={editColors[tok.key]}
                            draftValue={editDrafts[tok.key]}
                            onChange={(val) => {
                              setEditDrafts((p) => (p ? { ...p, [tok.key]: val } : p));
                              if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
                                setEditColors((p) =>
                                  p ? { ...p, [tok.key]: val.trim().toLowerCase() } : p
                                );
                              }
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction("edit")}
                        className="px-3.5 h-8 rounded-lg bg-[var(--main)] text-[var(--bg)] text-xs font-medium cursor-pointer"
                      >
                        Save admin color edits
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="text-xs text-[var(--sub)]">
                      Click any color token to flag it for revision ({flaggedTokens.length} flagged)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {THEME_COLOR_TOKENS.map((tok) => {
                        const flagged = flaggedTokens.includes(tok.key);
                        return (
                          <button
                            key={tok.key}
                            type="button"
                            onClick={() => toggleFlag(tok.key)}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs cursor-pointer transition-colors border ${
                              flagged
                                ? "bg-[var(--error)]/12 border-[var(--error)]/60 text-[var(--error)]"
                                : "bg-[var(--bg)] border-transparent text-[var(--text)] hover:border-[var(--sub-alt)]"
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded shrink-0 border border-white/15"
                              style={{ backgroundColor: sanitizePartnerColors(selectedTheme.colors)[tok.key] }}
                            />
                            <span className="min-w-0">
                              <span className="block font-mono text-[11px] truncate">{tok.key}</span>
                              <span className="block text-[10px] opacity-70 truncate">
                                {selectedTheme.colors[tok.key]}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Review action controls */}
                <div className="flex flex-col gap-3 pt-3 border-t border-[var(--bg)]">
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    rows={3}
                    placeholder="Write specific feedback for the partner (sent to their inbox and theme review thread)..."
                    className="w-full rounded-lg bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction("request_changes")}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--error)]/15 text-[var(--error)] text-xs font-medium cursor-pointer hover:opacity-85"
                    >
                      <AlertTriangle size={13} />
                      <span>Request changes</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction("comment")}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg)] text-[var(--text)] text-xs cursor-pointer hover:text-[var(--main)]"
                    >
                      <MessageSquare size={13} />
                      <span>Add note</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction("approve")}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg)] text-[var(--main)] text-xs font-medium cursor-pointer"
                    >
                      <Check size={13} />
                      <span>Approve</span>
                    </button>
                    {selectedTheme.status !== "published" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction("publish")}
                        className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[var(--main)] text-[var(--bg)] text-xs font-medium cursor-pointer"
                      >
                        <Globe size={13} />
                        <span>Publish live</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction("unpublish")}
                        className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)] text-xs cursor-pointer"
                      >
                        <EyeOff size={13} />
                        <span>Unpublish</span>
                      </button>
                    )}
                    {selectedTheme.status !== "archived" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction("archive")}
                        className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Archive size={13} />
                        <span>Archive</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Review log */}
                <div className="flex flex-col gap-2 pt-3 border-t border-[var(--bg)]">
                  <div className="text-xs font-medium text-[var(--sub)]">Review thread</div>
                  {reviews.length === 0 && (
                    <div className="text-xs text-[var(--sub)]">No activity yet.</div>
                  )}
                  {reviews.map((rv) => (
                    <div key={rv.id} className="rounded-lg bg-[var(--bg)] p-3 text-xs flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sub)]">
                        <span>
                          <strong className="text-[var(--text)] font-medium">
                            {rv.authorUsername || rv.authorRole}
                          </strong>{" "}
                          {rv.action.replace(/_/g, " ")}
                        </span>
                        <LocalDate iso={rv.createdAt} format="datetime" />
                      </div>
                      {rv.message && <p className="text-[var(--text)]">{rv.message}</p>}
                      {rv.flaggedTokens.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {rv.flaggedTokens.map((tok) => (
                            <span key={tok} className="px-1.5 py-0.5 rounded bg-[var(--bg-alt)] font-mono text-[10px] text-[var(--error)]">
                              {tok}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-10 text-center flex flex-col items-center gap-2 text-xs text-[var(--sub)]">
                <Palette size={22} />
                <span>Select a partner theme to preview, flag color tokens, or publish.</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Partner Access management */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-sm font-medium text-[var(--text)]">Grant partner access</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                Search any user to unlock /theme-studio and send them an inbox invite.
              </p>
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sub)]" />
              <input
                value={userQuery}
                onChange={(e) => void handleSearchUsers(e.target.value)}
                placeholder="Search username or email..."
                className="w-full h-9 rounded-lg bg-[var(--bg)] pl-9 pr-3 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
              />
            </div>
            <div className="flex flex-col gap-2">
              {searchingUsers && <span className="text-xs text-[var(--sub)]">Searching...</span>}
              {userResults.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[var(--bg)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text)] truncate">{u.username}</div>
                    <div className="text-[11px] text-[var(--sub)] truncate">{u.email}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void setPartnerFlag(u.id, u.username, !u.isPartner)}
                    className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-xs cursor-pointer shrink-0 ${
                      u.isPartner
                        ? "bg-[var(--bg-alt)] text-[var(--error)]"
                        : "bg-[var(--main)] text-[var(--bg)] font-medium"
                    }`}
                  >
                    {u.isPartner ? <UserMinus size={13} /> : <UserPlus size={13} />}
                    <span>{u.isPartner ? "Revoke" : "Grant"}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4">
            <h2 className="text-sm font-medium text-[var(--text)]">
              Active partners ({partners.length})
            </h2>
            {partners.length === 0 ? (
              <p className="text-xs text-[var(--sub)]">No partner accounts granted yet.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {partners.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[var(--bg)] text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/u/${encodeURIComponent(p.username)}`}
                        className="font-medium text-[var(--text)] hover:text-[var(--main)] truncate block"
                      >
                        {p.username}
                      </Link>
                      <span className="text-[11px] text-[var(--sub)] tabular-nums">
                        {p.themeCount} themes ({p.publishedCount} live)
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void setPartnerFlag(p.id, p.username, false)}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs text-[var(--error)] hover:bg-[var(--error)]/10 cursor-pointer shrink-0"
                    >
                      <UserMinus size={13} />
                      <span>Revoke</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete partner theme?"
        description={`This permanently removes "${deleteTarget?.name || ""}" and all review messages.`}
        confirmLabel="Delete theme"
        danger
        loading={busy}
        onConfirm={() => void handleDeleteTheme()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
