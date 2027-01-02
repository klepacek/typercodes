"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowUp,
  Award,
  Ban,
  ChevronDown,
  Eraser,
  ExternalLink,
  LogOut,
  Mail,
  Palette,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { TYPING_TIERS, isCreatorUsername } from "@/lib/gamification";
import { safeJson } from "@/lib/http";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import type { ProfilePrivacy } from "@/lib/types";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { CustomCheckbox } from "./ui/CustomCheckbox";
import { CustomSelect } from "./ui/CustomSelect";

export interface ProfileAdminMeta {
  userId: string;
  email: string;
  isBanned: boolean;
  isShadowbanned?: boolean;
  leaderboardOverride?: "auto" | "include" | "exclude";
  isPartner?: boolean;
  banReason: string;
  isPrivate: boolean;
  activeSessions: number;
  hasTroll: boolean;
  messageCount: number;
  totpEnabled: boolean;
  lastActiveAt?: string | null;
}

interface AdminMessageItem {
  id: string;
  category: "inbox" | "notification";
  tag: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface ProfileAdminBarProps {
  adminMeta: ProfileAdminMeta;
  currentAdminId: string;
  username: string;
  isOg: boolean;
  bio: string;
  githubHandle: string;
  customTag: string;
  levelOverride: string;
  streakCurrent: number;
  streakLongest: number;
  discordLinked: boolean;
  privacy?: ProfilePrivacy;
  onAddScore: () => void;
  onRefresh: () => Promise<void>;
  onNotice: (kind: "ok" | "err", text: string) => void;
}

export function ProfileAdminBar({
  adminMeta,
  currentAdminId,
  username,
  isOg,
  bio,
  githubHandle,
  customTag,
  levelOverride,
  streakCurrent,
  streakLongest,
  discordLinked,
  privacy,
  onAddScore,
  onRefresh,
  onNotice,
}: ProfileAdminBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dmOpen, setDmOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean } | null>(
    null
  );
  const lastMenuPosRef = useRef(menuPos);
  if (menuOpen && menuPos) lastMenuPosRef.current = menuPos;
  const { mounted: menuMounted, closing: menuClosing } = useAnimatedPresence(
    menuOpen && Boolean(menuPos),
    120
  );
  const activeMenuPos = menuOpen && menuPos ? menuPos : lastMenuPosRef.current;
  const { mounted: dmMounted, closing: dmClosing } = useAnimatedPresence(dmOpen, 130);
  const { mounted: manageMounted, closing: manageClosing } = useAnimatedPresence(manageOpen, 130);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const updatePos = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const menuWidth = 208;
      const estHeight = 240;
      const openUp = window.innerHeight - rect.bottom < estHeight && rect.top > estHeight;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12));
      setMenuPos({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        left,
        openUp,
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos, { passive: true });
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  // Direct message modal state
  const [dmTitle, setDmTitle] = useState("");
  const [dmTag, setDmTag] = useState("admin");
  const [dmCategory, setDmCategory] = useState<"inbox" | "notification">("inbox");
  const [dmMessage, setDmMessage] = useState("");
  const [dmLinkText, setDmLinkText] = useState("");
  const [dmLinkUrl, setDmLinkUrl] = useState("");
  const [dmSending, setDmSending] = useState(false);
  const [messages, setMessages] = useState<AdminMessageItem[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  // Quick manage modal state
  const [nameDraft, setNameDraft] = useState(username);
  const [emailDraft, setEmailDraft] = useState(adminMeta.email);
  const [tagDraft, setTagDraft] = useState(customTag);
  const [ogDraft, setOgDraft] = useState(isOg);
  const [partnerDraft, setPartnerDraft] = useState(Boolean(adminMeta.isPartner));
  const [ghDraft, setGhDraft] = useState(githubHandle);
  const [bioDraft, setBioDraft] = useState(bio);
  const [tierDraft, setTierDraft] = useState(levelOverride);
  const [streakCurDraft, setStreakCurDraft] = useState(String(streakCurrent));
  const [streakLongDraft, setStreakLongDraft] = useState(String(streakLongest));
  const [banReasonDraft, setBanReasonDraft] = useState(adminMeta.banReason);
  const [privDraft, setPrivDraft] = useState<ProfilePrivacy>(
    privacy ?? {
      isPrivate: adminMeta.isPrivate,
      showStats: true,
      showActivity: true,
      showAchievements: true,
      showGithub: true,
      showOnLeaderboard: true,
      showOgTag: true,
    }
  );
  const [busy, setBusy] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const isProtected = adminMeta.userId === currentAdminId || isCreatorUsername(username);

  const loadUserMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const res = await fetch(
        `/api/admin/messages?userId=${encodeURIComponent(adminMeta.userId)}&limit=40`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await safeJson<{ messages?: AdminMessageItem[] }>(res, {});
      setMessages(data.messages ?? []);
    } finally {
      setMessagesLoading(false);
    }
  }, [adminMeta.userId]);

  useEffect(() => {
    if (dmOpen) {
      void loadUserMessages();
    }
  }, [dmOpen, loadUserMessages]);

  useEffect(() => {
    if (!manageOpen) return;
    setNameDraft(username);
    setEmailDraft(adminMeta.email);
    setTagDraft(customTag);
    setOgDraft(isOg);
    setPartnerDraft(Boolean(adminMeta.isPartner));
    setGhDraft(githubHandle);
    setBioDraft(bio);
    setTierDraft(levelOverride);
    setStreakCurDraft(String(streakCurrent));
    setStreakLongDraft(String(streakLongest));
    setBanReasonDraft(adminMeta.banReason);
    if (privacy) setPrivDraft(privacy);
  }, [
    manageOpen,
    username,
    adminMeta.email,
    adminMeta.banReason,
    adminMeta.isPartner,
    customTag,
    isOg,
    githubHandle,
    bio,
    levelOverride,
    streakCurrent,
    streakLongest,
    privacy,
  ]);

  useEffect(() => {
    if (!dmOpen && !manageOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirmState) {
        e.preventDefault();
        e.stopPropagation();
        setDmOpen(false);
        setManageOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dmOpen, manageOpen, confirmState]);

  const patchUser = async (payload: Record<string, unknown>, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: adminMeta.userId, ...payload }),
      });
      const json = await safeJson<{ error?: string; resetPath?: string }>(res, {});
      if (!res.ok) {
        onNotice("err", json.error || "Action failed.");
        return null;
      }
      onNotice("ok", successMsg);
      await onRefresh();
      return json;
    } catch {
      onNotice("err", "Network error updating user.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmTitle.trim() || !dmMessage.trim()) return;
    setDmSending(true);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: adminMeta.userId,
          category: dmCategory,
          tag: dmTag.trim() || "admin",
          title: dmTitle.trim(),
          message: dmMessage.trim(),
          linkText: dmLinkText.trim() || undefined,
          linkUrl: dmLinkUrl.trim() || undefined,
        }),
      });
      const json = await safeJson<{ error?: string }>(res, {});
      if (!res.ok) {
        onNotice("err", json.error || "Could not send message.");
        return;
      }
      setDmTitle("");
      setDmMessage("");
      setDmLinkText("");
      setDmLinkUrl("");
      onNotice("ok", `Message delivered to ${username}.`);
      await Promise.all([loadUserMessages(), onRefresh()]);
    } finally {
      setDmSending(false);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    const res = await fetch(`/api/admin/messages?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      onNotice("err", "Could not delete message.");
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
    onNotice("ok", "Message deleted.");
    await onRefresh();
  };

  const handleClearMessages = async () => {
    const res = await fetch(
      `/api/admin/messages?userId=${encodeURIComponent(adminMeta.userId)}&clearAll=1`,
      { method: "DELETE" }
    );
    const json = await safeJson<{ deleted?: number; error?: string }>(res, {});
    if (!res.ok) {
      onNotice("err", json.error || "Could not clear messages.");
      return;
    }
    setMessages([]);
    onNotice("ok", `Cleared ${json.deleted ?? 0} message(s).`);
    await onRefresh();
  };

  const triggerCls = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] border text-[var(--text)]/90 hover:border-[var(--main)] hover:text-[var(--main)] transition-colors duration-150 cursor-pointer whitespace-nowrap text-xs ${
    menuOpen ? "border-[var(--main)] text-[var(--main)]" : "border-[var(--sub-alt)]/70"
  }`;

  const menuItemCls =
    "w-full px-3 py-2 text-left text-xs flex items-center gap-2 rounded-lg text-[var(--text)]/90 hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors cursor-pointer";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        className={triggerCls}
      >
        <Shield size={12} />
        <span>Admin</span>
        <ChevronDown
          size={11}
          className={`transition-transform duration-150 ${menuOpen ? "rotate-180" : ""}`}
        />
      </button>

      {menuMounted &&
        activeMenuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Admin actions for ${username}`}
            style={{
              position: "fixed",
              left: `${activeMenuPos.left}px`,
              ...(activeMenuPos.openUp
                ? { bottom: `${window.innerHeight - activeMenuPos.top}px` }
                : { top: `${activeMenuPos.top}px` }),
            }}
            className={`z-[55] w-52 rounded-lg bg-[var(--bg-alt)] p-1.5 flex flex-col gap-0.5 ${
              activeMenuPos.openUp ? "origin-bottom-left" : "origin-top-left"
            } ${menuClosing ? "tc-popover-out pointer-events-none" : "tc-popover-in"}`}
          >
            <div className="px-3 py-1.5 text-[0.68rem] text-[var(--sub)] tabular-nums border-b border-[var(--bg)] mb-0.5">
              {adminMeta.activeSessions} sessions · {adminMeta.messageCount} msgs
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setDmOpen(true);
              }}
              className={menuItemCls}
            >
              <Mail size={13} />
              <span>Send message</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setManageOpen(true);
              }}
              className={menuItemCls}
            >
              <SlidersHorizontal size={13} />
              <span>Manage user</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onAddScore();
              }}
              className={menuItemCls}
            >
              <Plus size={13} />
              <span>Add score</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                const nextOg = !isOg;
                void patchUser(
                  { isOg: nextOg },
                  nextOg ? "OG role granted." : "OG role revoked."
                );
              }}
              className={menuItemCls}
            >
              <Award size={13} />
              <span>{isOg ? "Revoke OG" : "Grant OG"}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                const nextPartner = !adminMeta.isPartner;
                void patchUser(
                  { isPartner: nextPartner },
                  nextPartner ? "Partner Theme Studio access granted." : "Partner access revoked."
                );
              }}
              className={menuItemCls}
            >
              <Palette size={13} />
              <span>{adminMeta.isPartner ? "Revoke partner" : "Grant partner"}</span>
            </button>
            <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--sub)]">Leaderboard</span>
              <div className="flex items-center gap-0.5 rounded-md bg-[var(--bg)] p-0.5">
                {(["auto", "include", "exclude"] as const).map((mode) => {
                  const cur = adminMeta.leaderboardOverride ?? "auto";
                  const active = cur === mode;
                  const label = mode === "include" ? "in" : mode === "exclude" ? "out" : "auto";
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setMenuOpen(false);
                        void patchUser(
                          { leaderboardOverride: mode },
                          `Leaderboard visibility set to ${mode}.`
                        );
                      }}
                      className={`px-2 py-0.5 rounded text-[0.68rem] cursor-pointer transition-colors ${
                        active
                          ? mode === "exclude"
                            ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                            : "bg-[var(--main)] text-[var(--bg)] font-medium"
                          : "text-[var(--sub)] hover:text-[var(--text)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t border-[var(--sub-alt)]/50 my-1" />
            <Link
              href={`/admin?tab=users&user=${encodeURIComponent(username)}`}
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className={menuItemCls}
            >
              <ExternalLink size={13} />
              <span>Admin panel</span>
            </Link>
          </div>,
          document.body
        )}

      {/* Direct Message & User Inbox Manager Modal */}
      {dmMounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={`fixed inset-0 z-[60] flex items-center justify-center px-4 py-6 bg-black/70 ${
              dmClosing ? "tc-modal-backdrop-out pointer-events-none" : "tc-modal-backdrop"
            }`}
            onMouseDown={() => setDmOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Message ${username}`}
              className={`w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] p-4 sm:p-6 flex flex-col gap-5 ${
                dmClosing ? "tc-modal-panel-out" : "tc-modal-panel"
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text)]">
                    message {username}
                  </h2>
                  <p className="text-[0.68rem] text-[var(--sub)]">
                    send directly to their inbox or inspect &amp; delete existing messages.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDmOpen(false)}
                  aria-label="Close message dialog"
                  className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={(e) => void handleSendMessage(e)} className="flex flex-col gap-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_135px] gap-2">
                  <input
                    type="text"
                    maxLength={90}
                    required
                    value={dmTitle}
                    onChange={(e) => setDmTitle(e.target.value)}
                    placeholder="message title"
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={dmTag}
                    onChange={(e) => setDmTag(e.target.value)}
                    placeholder="tag"
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                  <CustomSelect
                    ariaLabel="Message category"
                    value={dmCategory}
                    onChange={(v) => setDmCategory(v as "inbox" | "notification")}
                    surface="alt"
                    buttonClassName="py-2 text-xs"
                    options={[
                      { value: "inbox", label: "inbox" },
                      { value: "notification", label: "notification" },
                    ]}
                  />
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  value={dmMessage}
                  onChange={(e) => setDmMessage(e.target.value)}
                  placeholder="write your message..."
                  className="tc-input bg-[var(--bg-alt)] text-xs py-2 resize-y"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={dmLinkText}
                    onChange={(e) => setDmLinkText(e.target.value)}
                    placeholder="optional link text"
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                  <input
                    type="text"
                    maxLength={300}
                    value={dmLinkUrl}
                    onChange={(e) => setDmLinkUrl(e.target.value)}
                    placeholder="optional url (/ or https://)"
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={dmSending}
                    className="tc-btn-primary text-xs py-2 px-4"
                  >
                    {dmSending ? "sending..." : `send to ${dmCategory}`}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-[var(--bg-alt)] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--sub)] tabular-nums">
                    messages ({messages.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void loadUserMessages()}
                      className="text-[0.68rem] text-[var(--sub)] hover:text-[var(--text)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw size={11} className={messagesLoading ? "animate-spin" : ""} />
                      <span>refresh</span>
                    </button>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: `clear all messages for ${username}?`,
                            description: `Delete all ${messages.length} inbox and notification items for this user.`,
                            confirmLabel: "clear all",
                            danger: true,
                            onConfirm: handleClearMessages,
                          })
                        }
                        className="text-[0.68rem] text-[var(--error)] hover:underline cursor-pointer"
                      >
                        clear all
                      </button>
                    )}
                  </div>
                </div>

                {messagesLoading && messages.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--sub)]">loading...</div>
                ) : messages.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--sub)] bg-[var(--bg-alt)] rounded-lg">
                    no messages for this user.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg bg-[var(--bg-alt)] px-3 py-2.5 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[var(--text)] truncate">
                              {m.title}
                            </span>
                            <span className="text-[0.65rem] text-[var(--sub)]">
                              {m.category}
                            </span>
                            {m.tag && (
                              <span className="text-[0.65rem] text-[var(--main)]">{m.tag}</span>
                            )}
                            <span className="text-[0.65rem] text-[var(--sub)]">
                              {m.isRead ? "read" : "unread"}
                            </span>
                          </div>
                          <p className="text-[0.72rem] text-[var(--sub)] mt-0.5 leading-snug break-words">
                            {m.message}
                          </p>
                          <div className="text-[0.64rem] text-[var(--sub)] mt-1 tabular-nums">
                            {new Date(m.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete message ${m.title}`}
                          onClick={() =>
                            setConfirmState({
                              title: "delete message?",
                              description: `Remove "${m.title}" from ${username}'s ${m.category}.`,
                              confirmLabel: "delete",
                              danger: true,
                              onConfirm: () => handleDeleteMessage(m.id),
                            })
                          }
                          className="p-1 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Quick Manage User Modal */}
      {manageMounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={`fixed inset-0 z-[60] flex items-center justify-center px-4 py-6 bg-black/70 ${
              manageClosing ? "tc-modal-backdrop-out pointer-events-none" : "tc-modal-backdrop"
            }`}
            onMouseDown={() => setManageOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Manage ${username}`}
              className={`w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl bg-[var(--bg)] p-4 sm:p-6 flex flex-col gap-4 ${
                manageClosing ? "tc-modal-panel-out" : "tc-modal-panel"
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text)]">
                    manage {username}
                  </h2>
                  <p className="text-[0.68rem] text-[var(--sub)] tabular-nums">
                    {adminMeta.activeSessions} active session(s) · {adminMeta.messageCount} message(s)
                    {adminMeta.totpEnabled ? " · 2FA on" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  aria-label="Close manage dialog"
                  className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">username</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">email</label>
                  <input
                    type="email"
                    value={emailDraft}
                    onChange={(e) => setEmailDraft(e.target.value)}
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">custom tag</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    placeholder="OG, Supporter"
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">github handle</label>
                  <input
                    type="text"
                    maxLength={39}
                    value={ghDraft}
                    onChange={(e) => setGhDraft(e.target.value.replace(/^@/, ""))}
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[0.68rem] text-[var(--sub)]">bio</label>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  className="tc-input bg-[var(--bg-alt)] text-xs py-2 resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">rank override</label>
                  <CustomSelect
                    ariaLabel="Rank override"
                    value={tierDraft}
                    onChange={setTierDraft}
                    surface="alt"
                    buttonClassName="py-2 text-xs"
                    options={[
                      { value: "", label: "auto" },
                      ...TYPING_TIERS.map((t) => ({ value: t.id, label: t.label })),
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">current streak</label>
                  <input
                    type="number"
                    min={0}
                    max={36500}
                    value={streakCurDraft}
                    onChange={(e) => setStreakCurDraft(e.target.value)}
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[0.68rem] text-[var(--sub)]">longest streak</label>
                  <input
                    type="number"
                    min={0}
                    max={36500}
                    value={streakLongDraft}
                    onChange={(e) => setStreakLongDraft(e.target.value)}
                    className="tc-input bg-[var(--bg-alt)] text-xs py-2 tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-[var(--bg-alt)] p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <CustomCheckbox
                  checked={privDraft.isPrivate}
                  onChange={(v) => setPrivDraft((p) => ({ ...p, isPrivate: v }))}
                  label="private profile"
                />
                <CustomCheckbox
                  checked={privDraft.showStats}
                  onChange={(v) => setPrivDraft((p) => ({ ...p, showStats: v }))}
                  label="show stats"
                />
                <CustomCheckbox
                  checked={privDraft.showActivity}
                  onChange={(v) => setPrivDraft((p) => ({ ...p, showActivity: v }))}
                  label="show activity"
                />
                <CustomCheckbox
                  checked={privDraft.showAchievements}
                  onChange={(v) => setPrivDraft((p) => ({ ...p, showAchievements: v }))}
                  label="show badges"
                />
                <CustomCheckbox
                  checked={privDraft.showGithub}
                  onChange={(v) => setPrivDraft((p) => ({ ...p, showGithub: v }))}
                  label="show links"
                />
                <CustomCheckbox
                  checked={ogDraft}
                  onChange={setOgDraft}
                  label="OG member role"
                />
                <CustomCheckbox
                  checked={partnerDraft}
                  onChange={setPartnerDraft}
                  label="Partner Theme Studio"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void patchUser(
                      {
                        newUsername: nameDraft,
                        newEmail: emailDraft,
                        customTag: tagDraft,
                        isOg: ogDraft,
                        isPartner: partnerDraft,
                        githubHandle: ghDraft,
                        bio: bioDraft,
                        levelOverride: tierDraft,
                        streakCurrent: Number(streakCurDraft) || 0,
                        streakLongest: Number(streakLongDraft) || 0,
                        privacy: privDraft,
                      },
                      "Profile updated."
                    )
                  }
                  className="tc-btn-primary text-xs py-2 px-4"
                >
                  {busy ? "saving..." : "save changes"}
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--bg-alt)] flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[0.68rem] text-[var(--sub)]">leaderboard visibility</div>
                  <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-alt)] p-1 text-xs">
                    {(["auto", "include", "exclude"] as const).map((mode) => {
                      const active = (adminMeta.leaderboardOverride ?? "auto") === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void patchUser(
                              { leaderboardOverride: mode },
                              `Leaderboard visibility set to ${mode}.`
                            )
                          }
                          className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                            active
                              ? mode === "exclude"
                                ? "bg-[var(--error)]/15 text-[var(--error)] font-medium"
                                : "bg-[var(--main)] text-[var(--bg)] font-medium"
                              : "text-[var(--sub)] hover:text-[var(--text)]"
                          }`}
                        >
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="text-[0.68rem] text-[var(--sub)]">quick actions</div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void patchUser({ action: "level_up" }, "User leveled up.")}
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <ArrowUp size={12} />
                    <span>level up</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const r = await patchUser(
                        { action: "generate_reset_link" },
                        "Reset link generated."
                      );
                      if (r?.resetPath) {
                        const url = `${window.location.origin}${r.resetPath}`;
                        try {
                          await navigator.clipboard.writeText(url);
                          onNotice("ok", "Reset link copied to clipboard (30m expiry).");
                        } catch {
                          onNotice("ok", `Reset path: ${r.resetPath}`);
                        }
                      }
                    }}
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <span>copy reset link</span>
                  </button>
                  {discordLinked && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void patchUser({ action: "sync_discord" }, "Discord roles synced.")
                        }
                        className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                      >
                        <RefreshCw size={12} />
                        <span>sync discord</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirmState({
                            title: `unlink discord for ${username}?`,
                            description: "Stops automatic role sync until the user reconnects.",
                            confirmLabel: "unlink",
                            danger: true,
                            onConfirm: async () => {
                              await patchUser({ action: "unlink_discord" }, "Discord unlinked.");
                            },
                          })
                        }
                        className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5 text-[var(--error)]"
                      >
                        <span>unlink discord</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `reset streak for ${username}?`,
                        description: "Sets current and longest streak to 0.",
                        confirmLabel: "reset streak",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser({ action: "reset_streak" }, "Streak reset.");
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <span>reset streak</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `clear banner for ${username}?`,
                        description: "Removes the user's custom uploaded banner.",
                        confirmLabel: "clear banner",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser({ action: "clear_banner" }, "Banner cleared.");
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <Eraser size={12} />
                    <span>clear banner</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `clear bio & avatar for ${username}?`,
                        description: "Immediately wipes bio text and avatar image.",
                        confirmLabel: "clear",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser({ action: "clear_profile" }, "Bio and avatar cleared.");
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <Eraser size={12} />
                    <span>clear bio/avatar</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `kick all sessions for ${username}?`,
                        description: "Logs the user out on every device immediately.",
                        confirmLabel: "kick",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser({ action: "kick_sessions" }, "All sessions revoked.");
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5"
                  >
                    <LogOut size={12} />
                    <span>kick sessions</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `wipe flagged scores for ${username}?`,
                        description: "Permanently deletes flagged runs and their replays.",
                        confirmLabel: "wipe flagged",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser(
                            { action: "wipe_flagged_scores" },
                            "Flagged scores deleted."
                          );
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5 text-[var(--error)]"
                  >
                    <Trash2 size={12} />
                    <span>wipe flagged</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: `wipe ALL scores for ${username}?`,
                        description:
                          "Permanently deletes every saved result, leaderboard rank, and replay.",
                        confirmLabel: "wipe all",
                        danger: true,
                        onConfirm: async () => {
                          await patchUser({ action: "wipe_scores" }, "All scores wiped.");
                        },
                      })
                    }
                    className="tc-mt-btn bg-[var(--bg-alt)] py-1.5 px-2.5 text-[var(--error)]"
                  >
                    <Trash2 size={12} />
                    <span>wipe all scores</span>
                  </button>
                </div>

                {!isProtected && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <input
                      type="text"
                      maxLength={180}
                      value={banReasonDraft}
                      onChange={(e) => setBanReasonDraft(e.target.value)}
                      placeholder="ban reason (optional)"
                      className="tc-input bg-[var(--bg-alt)] text-xs py-1.5 flex-1 min-w-[180px]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const nextBan = !adminMeta.isBanned;
                        setConfirmState({
                          title: nextBan ? `ban ${username}?` : `unban ${username}?`,
                          description: nextBan
                            ? "Signs the user out immediately and blocks future logins."
                            : "Allows the user to sign in again.",
                          confirmLabel: nextBan ? "ban" : "unban",
                          danger: nextBan,
                          onConfirm: async () => {
                            await patchUser(
                              {
                                isBanned: nextBan,
                                banReason: nextBan ? banReasonDraft : "",
                              },
                              nextBan ? "User banned." : "User unbanned."
                            );
                          },
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                        adminMeta.isBanned
                          ? "bg-[var(--main)] text-[var(--bg)]"
                          : "bg-[var(--error)] text-white"
                      }`}
                    >
                      <Ban size={12} />
                      <span>{adminMeta.isBanned ? "unban user" : "ban user"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "confirm"}
        danger={confirmState?.danger}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </>
  );
}
