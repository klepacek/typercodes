"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Globe, Search, User } from "lucide-react";

export interface PickerPlayer {
  id: string;
  username: string;
  role: string;
  avatarUrl?: string;
  githubHandle?: string;
}

function PlayerAvatar({
  avatarUrl,
  githubHandle,
  size = 20,
}: {
  avatarUrl?: string;
  githubHandle?: string;
  size?: number;
}) {
  const [err, setErr] = useState(false);
  const handle = (githubHandle || "").replace(/^@/, "").trim();
  const src =
    avatarUrl || (handle ? `https://github.com/${encodeURIComponent(handle)}.png?size=48` : "");

  useEffect(() => {
    setErr(false);
  }, [src]);

  return (
    <span
      style={{ width: size, height: size }}
      className="rounded-full bg-[var(--bg-alt)] overflow-hidden inline-flex items-center justify-center shrink-0 text-[var(--sub)] ring-1 ring-[var(--sub-alt)]/60"
    >
      {src && !err ? (
        <img
          src={src}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setErr(true)}
        />
      ) : (
        <User size={Math.max(10, Math.round(size * 0.56))} />
      )}
    </span>
  );
}

export function PlayerPicker({
  value,
  onChange,
  users,
  activeTrollUserIds,
  hasGlobalTroll = false,
  allowGlobal = true,
  placeholder = "select player...",
}: {
  value: string;
  onChange: (value: string) => void;
  users: PickerPlayer[];
  activeTrollUserIds?: Set<string>;
  hasGlobalTroll?: boolean;
  allowGlobal?: boolean;
  placeholder?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const selectedPlayer = useMemo(
    () => (value === "global" ? null : users.find((u) => u.id === value) ?? null),
    [users, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.username.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)
    );
  }, [query, users]);

  const updatePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 280 && rect.top > 280;
    const width = Math.max(rect.width, 240);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      openUp,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, filtered.length]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    window.setTimeout(() => searchRef.current?.focus(), 0);
    const onMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const select = (nextVal: string) => {
    onChange(nextVal);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Troll target"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-lg bg-[var(--bg)] text-[var(--text)] px-3 py-2 text-xs border transition-colors cursor-pointer ${
          open ? "border-[var(--main)]" : "border-transparent hover:border-[var(--sub-alt)]"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {allowGlobal && (value === "global" || !selectedPlayer) ? (
            <>
              <span className="w-5 h-5 rounded-full bg-[var(--bg-alt)] inline-flex items-center justify-center shrink-0 text-[var(--main)]">
                <Globe size={12} />
              </span>
              <span className="truncate">everyone (non-admins)</span>
              {hasGlobalTroll && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" title="Active troll" />
              )}
            </>
          ) : !selectedPlayer ? (
            <span className="text-[var(--sub)] truncate">{placeholder}</span>
          ) : (
            <>
              <PlayerAvatar
                avatarUrl={selectedPlayer.avatarUrl}
                githubHandle={selectedPlayer.githubHandle}
                size={20}
              />
              <span className="truncate">{selectedPlayer.username}</span>
              <span className="text-[0.65rem] text-[var(--sub)] shrink-0">
                {selectedPlayer.role}
              </span>
              {activeTrollUserIds?.has(selectedPlayer.id) && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--main)] shrink-0" title="Active troll" />
              )}
            </>
          )}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-[var(--sub)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--main)]" : ""
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            style={{
              position: "fixed",
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              ...(coords.openUp
                ? { bottom: `${window.innerHeight - coords.top}px` }
                : { top: `${coords.top}px` }),
            }}
            className="z-[90] rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] shadow-[0_18px_48px_rgba(0,0,0,0.52)] overflow-hidden tc-modal-panel"
          >
            <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--sub-alt)]/60">
              <Search size={12} className="text-[var(--sub)] shrink-0" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="search players..."
                className="w-full bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--sub)] focus:outline-none no-focus-ring"
              />
            </div>

            <div className="max-h-64 overflow-y-auto py-1">
              {allowGlobal && (
                <>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === "global"}
                    onClick={() => select("global")}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-[var(--bg-alt)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[var(--bg-alt)] inline-flex items-center justify-center shrink-0 text-[var(--main)]">
                        <Globe size={12} />
                      </span>
                      <span className={value === "global" ? "text-[var(--main)] font-medium truncate" : "text-[var(--text)] truncate"}>
                        everyone (non-admins)
                      </span>
                      {hasGlobalTroll && (
                        <span className="text-[0.68rem] text-[var(--main)]">
                          active
                        </span>
                      )}
                    </span>
                    {value === "global" && <Check size={12} className="text-[var(--main)] shrink-0" />}
                  </button>

                  <div className="my-1 border-t border-[var(--sub-alt)]/45" />
                </>
              )}

              {filtered.length === 0 ? (
                <div className="px-3 py-3 text-center text-[0.72rem] text-[var(--sub)]">
                  no players matching &quot;{query.trim()}&quot;
                </div>
              ) : (
                filtered.map((u) => {
                  const selected = value === u.id;
                  const isTrolled = activeTrollUserIds?.has(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => select(u.id)}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-[var(--bg-alt)] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar
                          avatarUrl={u.avatarUrl}
                          githubHandle={u.githubHandle}
                          size={22}
                        />
                        <span className={selected ? "text-[var(--main)] font-medium truncate" : "text-[var(--text)] truncate"}>
                          {u.username}
                        </span>
                        <span className="text-[0.62rem] px-1.5 py-0.5 rounded bg-[var(--bg-alt)] text-[var(--sub)] shrink-0">
                          {u.role}
                        </span>
                        {isTrolled && (
                          <span className="text-[0.6rem] px-1.5 py-0.5 rounded bg-[var(--main)]/15 text-[var(--main)] shrink-0">
                            trolled
                          </span>
                        )}
                      </span>
                      {selected && <Check size={12} className="text-[var(--main)] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
