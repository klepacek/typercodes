"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { CustomNumberInput } from "@/components/ui/CustomNumberInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { PlayerPicker } from "@/components/ui/PlayerPicker";
import { AdminMessagesSection, type AdminMessageRow } from "./AdminMessagesSection";
import type {
  AnnouncementCategory,
  AnnouncementDTO,
  AnnouncementPlacement,
  AnnouncementVariant,
} from "@/lib/types";

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminCommsTabProps {
  announcements: AnnouncementDTO[];
  editingAnnId: string | null;
  annTitle: string;
  annMessage: string;
  annLinkText: string;
  annLinkUrl: string;
  annPlacement: AnnouncementPlacement;
  annVariant: AnnouncementVariant;
  annCategory: AnnouncementCategory;
  annTag: string;
  annPriority: number;
  annDismissible: boolean;
  annActive: boolean;
  annStartsAt: string;
  annEndsAt: string;
  previewColors: { bg: string; fg: string };
  onSetAnnTitle: (v: string) => void;
  onSetAnnMessage: (v: string) => void;
  onSetAnnLinkText: (v: string) => void;
  onSetAnnLinkUrl: (v: string) => void;
  onSetAnnPlacement: (v: AnnouncementPlacement) => void;
  onSetAnnVariant: (v: AnnouncementVariant) => void;
  onSetAnnCategory: (v: AnnouncementCategory) => void;
  onSetAnnTag: (v: string | ((prev: string) => string)) => void;
  onSetAnnPriority: (v: number) => void;
  onSetAnnDismissible: (v: boolean) => void;
  onSetAnnActive: (v: boolean) => void;
  onSetAnnStartsAt: (v: string) => void;
  onSetAnnEndsAt: (v: string) => void;
  onResetAnnForm: () => void;
  onEditAnnouncement: (a: AnnouncementDTO) => void;
  onSaveAnnouncement: (e: FormEvent) => void;
  onToggleAnnouncement: (a: AnnouncementDTO) => void;
  onDeleteAnnouncement: (id: string) => Promise<void> | void;

  // Direct messages & broadcasts
  users: Array<{
    id: string;
    username: string;
    role: string;
    avatarUrl?: string;
    githubHandle?: string;
  }>;
  dmTargetMode: "single" | "all" | "admins" | "linked_discord";
  dmCategory: "inbox" | "notification";
  dmTag: string;
  dmUserId: string;
  dmTitle: string;
  dmMessage: string;
  dmLinkText: string;
  dmLinkUrl: string;
  dmSending: boolean;
  onSetDmTargetMode: (v: "single" | "all" | "admins" | "linked_discord") => void;
  onSetDmCategory: (v: "inbox" | "notification") => void;
  onSetDmTag: (v: string) => void;
  onSetDmUserId: (v: string) => void;
  onSetDmTitle: (v: string) => void;
  onSetDmMessage: (v: string) => void;
  onSetDmLinkText: (v: string) => void;
  onSetDmLinkUrl: (v: string) => void;
  onSendDirectMessage: (
    targetUserId: string,
    opts?: {
      targetGroup?: "all" | "admins" | "linked_discord";
      category?: "inbox" | "notification";
    }
  ) => Promise<void> | void;

  adminMessages: AdminMessageRow[];
  adminMessagesLoading: boolean;
  msgSearch: string;
  msgCategoryFilter: "all" | "inbox" | "notification";
  selectedMsgIds: string[];
  onMsgSearchChange: (v: string) => void;
  onMsgCategoryFilterChange: (v: "all" | "inbox" | "notification") => void;
  onToggleSelectMsg: (id: string, checked: boolean) => void;
  onRefreshMessages: () => void;
  onDeleteAdminMessage: (id: string) => Promise<void> | void;
  onBulkDeleteAdminMessages: () => Promise<void> | void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

export function AdminCommsTab(props: AdminCommsTabProps) {
  const [subTab, setSubTab] = useState<"banners" | "direct">("banners");

  const {
    announcements,
    editingAnnId,
    annTitle,
    annMessage,
    annLinkText,
    annLinkUrl,
    annPlacement,
    annVariant,
    annCategory,
    annTag,
    annPriority,
    annDismissible,
    annActive,
    annStartsAt,
    annEndsAt,
    previewColors,
    onSetAnnTitle,
    onSetAnnMessage,
    onSetAnnLinkText,
    onSetAnnLinkUrl,
    onSetAnnPlacement,
    onSetAnnVariant,
    onSetAnnCategory,
    onSetAnnTag,
    onSetAnnPriority,
    onSetAnnDismissible,
    onSetAnnActive,
    onSetAnnStartsAt,
    onSetAnnEndsAt,
    onResetAnnForm,
    onEditAnnouncement,
    onSaveAnnouncement,
    onToggleAnnouncement,
    onDeleteAnnouncement,
    users,
    dmTargetMode,
    dmCategory,
    dmTag,
    dmUserId,
    dmTitle,
    dmMessage,
    dmLinkText,
    dmLinkUrl,
    dmSending,
    onSetDmTargetMode,
    onSetDmCategory,
    onSetDmTag,
    onSetDmUserId,
    onSetDmTitle,
    onSetDmMessage,
    onSetDmLinkText,
    onSetDmLinkUrl,
    onSendDirectMessage,
    adminMessages,
    adminMessagesLoading,
    msgSearch,
    msgCategoryFilter,
    selectedMsgIds,
    onMsgSearchChange,
    onMsgCategoryFilterChange,
    onToggleSelectMsg,
    onRefreshMessages,
    onDeleteAdminMessage,
    onBulkDeleteAdminMessages,
    askConfirm,
  } = props;

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-tab selector */}
      <div className="flex items-center gap-1 bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-1 rounded-lg w-fit text-xs">
        <button
          type="button"
          onClick={() => setSubTab("banners")}
          className={`px-3 h-7 rounded-md cursor-pointer transition-colors tabular-nums ${
            subTab === "banners"
              ? "bg-[var(--bg)] text-[var(--main)] font-medium"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          Announcements ({announcements.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("direct")}
          className={`px-3 h-7 rounded-md cursor-pointer transition-colors tabular-nums ${
            subTab === "direct"
              ? "bg-[var(--bg)] text-[var(--main)] font-medium"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          Direct &amp; broadcast ({adminMessages.length})
        </button>
      </div>

      {subTab === "banners" ? (
        <div className="flex flex-col gap-5">
          <form
            onSubmit={onSaveAnnouncement}
            className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[var(--text)]">
                {editingAnnId ? "Edit announcement" : "New announcement"}
              </h2>
              {editingAnnId && (
                <button
                  type="button"
                  onClick={onResetAnnForm}
                  className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {/* Live Banner Preview */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.68rem] text-[var(--sub)]">Live banner preview</span>
              <div
                className="w-full py-2 px-4 rounded-md text-center text-xs font-medium"
                style={{ backgroundColor: previewColors.bg, color: previewColors.fg }}
              >
                <span className="font-semibold">{annTitle || "Announcement title"}:</span>{" "}
                <span className="opacity-90">
                  {annMessage || "Your message will appear across the top of typer.codes."}
                </span>{" "}
                {annLinkText && <span className="underline">{annLinkText}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Title"
                value={annTitle}
                onChange={(e) => onSetAnnTitle(e.target.value)}
                required
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  ariaLabel="Announcement placement"
                  value={annPlacement}
                  onChange={(v) => onSetAnnPlacement(v as AnnouncementPlacement)}
                  options={[
                    { value: "both", label: "banner + drawer" },
                    { value: "banner", label: "banner only" },
                    { value: "inbox", label: "drawer only" },
                  ]}
                />
                <CustomSelect
                  ariaLabel="Announcement variant"
                  value={annVariant}
                  onChange={(v) => onSetAnnVariant(v as AnnouncementVariant)}
                  options={[
                    { value: "accent", label: "accent (main)" },
                    { value: "info", label: "info (blue)" },
                    { value: "release", label: "release (green)" },
                    { value: "warning", label: "warning (red)" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3 items-start">
              <CustomSelect
                ariaLabel="Drawer category"
                value={annCategory}
                onChange={(v) => onSetAnnCategory(v as AnnouncementCategory)}
                options={[
                  { value: "announcement", label: "category: announcements" },
                  { value: "inbox", label: "category: inbox" },
                  { value: "notification", label: "category: notifications" },
                ]}
              />
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  maxLength={24}
                  placeholder="Tag (optional)"
                  value={annTag}
                  onChange={(e) => onSetAnnTag(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  {["release", "update", "event", "maintenance", "tip", "news"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSetAnnTag((prev) => (prev === preset ? "" : preset))}
                      className={`text-[0.66rem] px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        annTag === preset
                          ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                          : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <textarea
              placeholder="Announcement message"
              value={annMessage}
              onChange={(e) => onSetAnnMessage(e.target.value)}
              required
              rows={2}
              className="tc-input bg-[var(--bg)] text-xs"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Link text (optional)"
                value={annLinkText}
                onChange={(e) => onSetAnnLinkText(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <input
                type="text"
                placeholder="Link URL (/about or https://...)"
                value={annLinkUrl}
                onChange={(e) => onSetAnnLinkUrl(e.target.value)}
                className="tc-input bg-[var(--bg)] text-xs"
              />
              <CustomNumberInput
                value={annPriority}
                min={-100}
                max={100}
                step={1}
                suffix="prio"
                ariaLabel="Announcement priority"
                bgClass="bg-[var(--bg)]"
                onChange={onSetAnnPriority}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Starts at (local time)</label>
                <input
                  type="datetime-local"
                  value={annStartsAt}
                  onChange={(e) => onSetAnnStartsAt(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Ends at (local time)</label>
                <input
                  type="datetime-local"
                  value={annEndsAt}
                  onChange={(e) => onSetAnnEndsAt(e.target.value)}
                  className="tc-input bg-[var(--bg)] text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-5 text-xs text-[var(--text)]">
                <CustomCheckbox checked={annActive} onChange={onSetAnnActive} label="active" />
                <CustomCheckbox
                  checked={annDismissible}
                  onChange={onSetAnnDismissible}
                  label="dismissible"
                />
              </div>

              <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
                <Plus size={14} strokeWidth={1.75} />
                <span>{editingAnnId ? "Save changes" : "Publish announcement"}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-[var(--text)]">{a.title}</span>
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.category || "announcement"}
                    </span>
                    {a.tag && (
                      <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--main)] border border-[var(--sub-alt)]/60">
                        {a.tag}
                      </span>
                    )}
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.placement}
                    </span>
                    <span className="text-[0.65rem] px-2 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)]">
                      {a.variant}
                    </span>
                    <span
                      className={`text-[0.65rem] px-2 py-0.5 rounded ${
                        a.isActive
                          ? "bg-[var(--main)]/15 text-[var(--main)]"
                          : "bg-[var(--bg)] text-[var(--sub)]"
                      }`}
                    >
                      {a.isActive ? "active" : "paused"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--sub)] truncate">{a.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditAnnouncement(a)}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleAnnouncement(a)}
                    className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
                  >
                    {a.isActive ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete announcement "${a.title}"?`,
                        description:
                          "This permanently removes the announcement for all users.",
                        confirmLabel: "Delete",
                        danger: true,
                        onConfirm: () => onDeleteAnnouncement(a.id),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--sub)] hover:text-[var(--error)] hover:bg-[var(--bg)] cursor-pointer transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (dmTargetMode !== "single") {
                const groupLabel =
                  dmTargetMode === "all"
                    ? "all active (non-banned) users"
                    : dmTargetMode === "admins"
                    ? "all admin users"
                    : "all Discord-linked users";
                askConfirm({
                  title: `Broadcast message to ${groupLabel}?`,
                  description: `Sends "${dmTitle.trim()}" into each matching user's ${dmCategory}.`,
                  confirmLabel: "Send broadcast",
                  danger: false,
                  onConfirm: () =>
                    onSendDirectMessage("", {
                      targetGroup: dmTargetMode,
                      category: dmCategory,
                    }),
                });
                return;
              }
              void onSendDirectMessage(dmUserId, { category: dmCategory });
            }}
            className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4"
          >
            <div>
              <h2 className="text-sm font-medium text-[var(--text)]">Direct message / broadcast</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                Send a private message to one player or broadcast to a group&apos;s inbox or notifications.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Target</label>
                <CustomSelect
                  ariaLabel="Message target mode"
                  value={dmTargetMode}
                  onChange={(v) =>
                    onSetDmTargetMode(v as "single" | "all" | "admins" | "linked_discord")
                  }
                  buttonClassName="py-2 text-xs"
                  options={[
                    { value: "single", label: "single user" },
                    { value: "all", label: "all active users" },
                    { value: "admins", label: "all admins" },
                    { value: "linked_discord", label: "discord-linked users" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Category</label>
                <CustomSelect
                  ariaLabel="Message category"
                  value={dmCategory}
                  onChange={(v) => onSetDmCategory(v as "inbox" | "notification")}
                  buttonClassName="py-2 text-xs"
                  options={[
                    { value: "inbox", label: "inbox" },
                    { value: "notification", label: "notification" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Tag</label>
                <input
                  type="text"
                  maxLength={24}
                  value={dmTag}
                  onChange={(e) => onSetDmTag(e.target.value)}
                  placeholder="admin"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
              </div>
            </div>
            {dmTargetMode === "single" && (
              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">Recipient</label>
                <PlayerPicker
                  value={dmUserId}
                  onChange={onSetDmUserId}
                  users={users}
                  allowGlobal={false}
                  placeholder="Select user"
                />
              </div>
            )}
            <input
              type="text"
              maxLength={90}
              required
              value={dmTitle}
              onChange={(e) => onSetDmTitle(e.target.value)}
              placeholder="Message title"
              className="tc-input bg-[var(--bg)] text-xs py-2"
            />
            <textarea
              rows={3}
              maxLength={500}
              required
              value={dmMessage}
              onChange={(e) => onSetDmMessage(e.target.value)}
              placeholder="Write your message"
              className="tc-input bg-[var(--bg)] text-xs py-2 resize-y"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={40}
                value={dmLinkText}
                onChange={(e) => onSetDmLinkText(e.target.value)}
                placeholder="Optional link text"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
              <input
                type="text"
                maxLength={300}
                value={dmLinkUrl}
                onChange={(e) => onSetDmLinkUrl(e.target.value)}
                placeholder="Optional link URL"
                className="tc-input bg-[var(--bg)] text-xs py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={dmSending || (dmTargetMode === "single" && !dmUserId)}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                {dmSending
                  ? "Sending..."
                  : dmTargetMode === "single"
                  ? `Send to ${dmCategory}`
                  : `Broadcast to ${dmTargetMode.replace("_", " ")}`}
              </button>
            </div>
          </form>

          <AdminMessagesSection
            messages={adminMessages}
            loading={adminMessagesLoading}
            search={msgSearch}
            onSearchChange={onMsgSearchChange}
            categoryFilter={msgCategoryFilter}
            onCategoryFilterChange={onMsgCategoryFilterChange}
            selectedIds={selectedMsgIds}
            onToggleSelect={onToggleSelectMsg}
            onRefresh={onRefreshMessages}
            onDeleteMessage={onDeleteAdminMessage}
            onBulkDelete={onBulkDeleteAdminMessages}
            askConfirm={askConfirm}
          />
        </div>
      )}
    </div>
  );
}
