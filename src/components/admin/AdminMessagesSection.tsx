"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { CustomSelect } from "@/components/ui/CustomSelect";

export interface AdminMessageRow {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string;
  role: "user" | "admin";
  category: "inbox" | "notification";
  tag: string;
  title: string;
  message: string;
  linkText: string | null;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminMessagesSectionProps {
  messages: AdminMessageRow[];
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  categoryFilter: "all" | "inbox" | "notification";
  onCategoryFilterChange: (v: "all" | "inbox" | "notification") => void;
  selectedIds: string[];
  onToggleSelect: (id: string, checked: boolean) => void;
  onRefresh: () => void;
  onDeleteMessage: (id: string) => Promise<void> | void;
  onBulkDelete: () => Promise<void> | void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

export function AdminMessagesSection({
  messages,
  loading,
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  selectedIds,
  onToggleSelect,
  onRefresh,
  onDeleteMessage,
  onBulkDelete,
  askConfirm,
}: AdminMessagesSectionProps) {
  return (
    <div className="rounded-xl bg-[var(--bg-alt)] p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-[var(--text)]">
            sent messages &amp; inbox manager
          </h2>
          <p className="text-xs text-[var(--sub)] mt-0.5">
            inspect and delete personal inbox messages or notifications across all users.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: `delete ${selectedIds.length} selected message(s)?`,
                  description: "Removes these items from each recipient's inbox permanently.",
                  confirmLabel: "delete selected",
                  danger: true,
                  onConfirm: onBulkDelete,
                })
              }
              className="px-3 py-1.5 rounded-md bg-[var(--error)] text-white text-xs font-medium cursor-pointer"
            >
              delete selected ({selectedIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="tc-mt-btn bg-[var(--bg)] py-1.5 px-3 text-xs"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            <span>refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="search user, title, body, tag..."
          className="tc-input bg-[var(--bg)] text-xs py-1.5 px-3 flex-1 min-w-[180px]"
        />
        <CustomSelect
          ariaLabel="Filter messages by category"
          value={categoryFilter}
          onChange={(v) => onCategoryFilterChange(v as "all" | "inbox" | "notification")}
          className="min-w-[140px]"
          buttonClassName="py-1.5 text-xs"
          options={[
            { value: "all", label: "all categories" },
            { value: "inbox", label: "inbox" },
            { value: "notification", label: "notifications" },
          ]}
        />
        <button
          type="button"
          onClick={onRefresh}
          className="tc-mt-btn bg-[var(--bg)] py-1.5 px-3 text-xs"
        >
          apply
        </button>
      </div>

      {messages.length === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--sub)] bg-[var(--bg)] rounded-lg">
          {loading ? "loading messages..." : "no messages found."}
        </div>
      ) : (
        <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
          {messages.map((m) => {
            const checked = selectedIds.includes(m.id);
            return (
              <div
                key={m.id}
                className="rounded-lg bg-[var(--bg)] px-3.5 py-2.5 flex items-start gap-3 text-xs"
              >
                <div className="pt-0.5">
                  <CustomCheckbox
                    checked={checked}
                    onChange={(next) => onToggleSelect(m.id, next)}
                    ariaLabel={`Select message ${m.title}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--text)]">{m.username}</span>
                    <span className="text-[0.68rem] text-[var(--sub)]">{m.category}</span>
                    {m.tag && (
                      <span className="text-[0.68rem] text-[var(--main)]">{m.tag}</span>
                    )}
                    <span className="text-[0.66rem] text-[var(--sub)]">
                      {m.isRead ? "read" : "unread"}
                    </span>
                    <span className="text-[0.65rem] text-[var(--sub)] ml-auto tabular-nums">
                      {new Date(m.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[var(--text)]/90 font-medium mt-0.5">{m.title}</div>
                  <p className="text-[0.72rem] text-[var(--sub)] leading-snug mt-0.5 break-words">
                    {m.message}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete message ${m.title}`}
                  onClick={() =>
                    askConfirm({
                      title: "delete message?",
                      description: `Remove "${m.title}" from ${m.username}'s ${m.category}.`,
                      confirmLabel: "delete",
                      danger: true,
                      onConfirm: () => onDeleteMessage(m.id),
                    })
                  }
                  className="p-1 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
