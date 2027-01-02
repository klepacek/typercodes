"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Flame, User, UserMinus, UserPlus, Users, X } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { safeJson } from "@/lib/http";

interface FriendItem {
  userId: string;
  username: string;
  avatarUrl: string;
  githubHandle: string;
  level: number;
  bestWpm: number;
  streakCurrent: number;
  lastActiveAt: string | null;
  since: string;
}

interface FriendsResponse {
  friends: FriendItem[];
  incoming: FriendItem[];
  outgoing: FriendItem[];
}

export default function FriendsPage() {
  const { user, clientHydrated } = useApp();
  const [data, setData] = useState<FriendsResponse>({ friends: [], incoming: [], outgoing: [] });
  const [loading, setLoading] = useState(true);
  const [usernameInput, setUsernameInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadFriends = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/friends", { cache: "no-store" });
      if (!res.ok) return;
      const json = await safeJson<FriendsResponse | null>(res, null);
      if (json) setData(json);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!clientHydrated) return;
    void loadFriends();
  }, [clientHydrated, loadFriends]);

  const sendAction = async (
    action: "request" | "accept" | "decline" | "remove",
    username: string
  ) => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, username }),
      });
      const json = await safeJson<{ error?: string; message?: string }>(res, {});
      if (!res.ok) {
        setStatus({ kind: "err", text: json.error || "Could not update friend list." });
        return;
      }
      if (action === "request") {
        setUsernameInput("");
      }
      if (json.message) {
        setStatus({ kind: "ok", text: json.message });
      }
      await loadFriends();
    } finally {
      setBusy(false);
    }
  };

  if (clientHydrated && !user) {
    return (
      <div className="w-full max-w-[640px] mx-auto py-16">
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/60 p-8 flex flex-col items-center text-center gap-4">
          <Users size={28} strokeWidth={1.85} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">friends</h1>
          <p className="text-sm text-[var(--sub)]">
            Sign in to add friends and compete on a friends only leaderboard.
          </p>
          <Link href="/login?next=/friends" className="tc-btn-primary text-xs py-2.5 px-5">
            sign in
          </Link>
        </div>
      </div>
    );
  }

  const renderAvatar = (f: FriendItem) => {
    const src =
      f.avatarUrl ||
      (f.githubHandle
        ? `https://github.com/${encodeURIComponent(f.githubHandle)}.png?size=96`
        : "");
    return src ? (
      <img
        src={src}
        alt=""
        className="w-10 h-10 rounded-full object-cover bg-[var(--bg)] border border-[var(--sub-alt)]/60 shrink-0"
      />
    ) : (
      <span className="w-10 h-10 rounded-full bg-[var(--bg)] border border-[var(--sub-alt)]/60 flex items-center justify-center text-[var(--sub)] shrink-0">
        <User size={18} strokeWidth={1.85} />
      </span>
    );
  };

  return (
    <div className="w-full max-w-[960px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--bg-alt)] pb-4">
        <div className="flex items-center gap-3">
          <Users size={22} strokeWidth={1.85} className="text-[var(--main)]" />
          <div>
            <h1 className="text-2xl font-normal text-[var(--text)] tracking-tight">friends</h1>
            <p className="text-xs text-[var(--sub)]">
              Compare scores with your friends on profiles and leaderboards.
            </p>
          </div>
        </div>
        <Link href="/leaderboard" className="tc-mt-btn text-xs py-2 px-3.5">
          friends leaderboard
        </Link>
      </div>

      {/* Add friend form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (usernameInput.trim()) void sendAction("request", usernameInput.trim());
        }}
        className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-4 flex flex-col gap-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder="enter username to add friend..."
            className="tc-input bg-[var(--bg)] text-sm flex-1"
          />
          <button
            type="submit"
            disabled={busy || !usernameInput.trim()}
            className="tc-btn-primary text-xs py-2.5 px-5 shrink-0"
          >
            <UserPlus size={15} strokeWidth={1.85} />
            <span>send request</span>
          </button>
        </div>
        {status && (
          <p className={`text-xs ${status.kind === "ok" ? "text-[var(--main)]" : "text-[var(--error)]"}`}>
            {status.text}
          </p>
        )}
      </form>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--sub)]">loading friends...</div>
      ) : (
        <div className="flex flex-col gap-6">
          {data.incoming.length > 0 && (
            <section className="flex flex-col gap-2.5">
              <h2 className="text-xs text-[var(--sub)]">
                incoming requests ({data.incoming.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.incoming.map((f) => (
                  <div
                    key={f.userId}
                    className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-4 flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/u/${encodeURIComponent(f.username)}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      {renderAvatar(f)}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text)] group-hover:text-[var(--main)] truncate">
                          {f.username}
                        </div>
                        <div className="text-xs text-[var(--sub)] tabular-nums">
                          lvl {f.level} · {f.bestWpm > 0 ? `${f.bestWpm} wpm` : "no runs"}
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sendAction("accept", f.username)}
                        aria-label={`Accept ${f.username}`}
                        className="tc-mt-btn bg-[var(--main)] text-[var(--bg)] hover:bg-[var(--text)] p-2"
                      >
                        <Check size={15} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sendAction("decline", f.username)}
                        aria-label={`Decline ${f.username}`}
                        className="tc-mt-btn bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--error)] p-2"
                      >
                        <X size={15} strokeWidth={1.85} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs text-[var(--sub)]">
              friends ({data.friends.length})
            </h2>
            {data.friends.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-alt)]/60 border border-[var(--sub-alt)]/40 p-8 text-center text-xs text-[var(--sub)]">
                no friends yet. add someone above or visit any player profile.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.friends.map((f) => (
                  <div
                    key={f.userId}
                    className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-4 flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/u/${encodeURIComponent(f.username)}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      {renderAvatar(f)}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[var(--text)] group-hover:text-[var(--main)] truncate">
                            {f.username}
                          </span>
                          <span className="text-[0.68rem] px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--sub)] tabular-nums">
                            {f.level}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--sub)] tabular-nums flex items-center gap-2 mt-0.5">
                          <span>{f.bestWpm > 0 ? `${f.bestWpm} wpm best` : "no ranked runs"}</span>
                          {f.streakCurrent > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[var(--main)]">
                              <Flame size={11} strokeWidth={1.85} />
                              {f.streakCurrent}d
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendAction("remove", f.username)}
                      title="Remove friend"
                      aria-label={`Remove ${f.username}`}
                      className="tc-icon-btn p-2 rounded-lg text-[var(--sub)] hover:text-[var(--error)] hover:bg-[var(--bg)] cursor-pointer shrink-0"
                    >
                      <UserMinus size={15} strokeWidth={1.85} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {data.outgoing.length > 0 && (
            <section className="flex flex-col gap-2.5">
              <h2 className="text-xs text-[var(--sub)]">
                sent requests ({data.outgoing.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.outgoing.map((f) => (
                  <div
                    key={f.userId}
                    className="rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--sub-alt)]/40 p-3.5 flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/u/${encodeURIComponent(f.username)}`}
                      className="text-xs text-[var(--text)] hover:text-[var(--main)] truncate"
                    >
                      {f.username}
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendAction("remove", f.username)}
                      className="text-xs text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                    >
                      cancel
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
