"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Check, Play, RotateCcw, Swords } from "lucide-react";
import { useApp } from "./AppContext";
import { LANGUAGE_MAP } from "@/lib/languages";
import { calcAccuracy, calcWpm } from "@/lib/scoring";
import { safeJson } from "@/lib/http";
import type { LanguageId } from "@/lib/types";

interface RaceParticipantDTO {
  id: string;
  username: string;
  progressPct: number;
  wpm: number;
  accuracy: number;
  finishedAt: number | null;
  place: number | null;
}

interface RaceRoomDTO {
  code: string;
  hostId: string;
  language: LanguageId;
  lines: number;
  seed: number;
  snippet: string;
  status: "waiting" | "countdown" | "racing" | "finished";
  countdownEndsAt: number | null;
  startedAt: number | null;
  serverNow: number;
  participants: RaceParticipantDTO[];
}

const INPUT_SENTINEL = " ";

function normalizeMobileChar(ch: string): string {
  if (ch === "\u201C" || ch === "\u201D") return '"';
  if (ch === "\u2018" || ch === "\u2019") return "'";
  if (ch === "\u2014" || ch === "\u2013") return "-";
  if (ch === "\u00A0") return " ";
  return ch;
}

export function RaceRoom({ code }: { code: string }) {
  const { user } = useApp();
  const [room, setRoom] = useState<RaceRoomDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string>("");
  const [playerName, setPlayerName] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  const [typed, setTyped] = useState("");
  const typedRef = useRef("");
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const keystrokesRef = useRef(0);
  const errorsRef = useRef(0);
  const lastReportRef = useRef(0);
  const serverOffsetRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  typedRef.current = typed;

  const applyServerRoom = useCallback((updated: RaceRoomDTO) => {
    if (typeof updated.serverNow === "number" && Number.isFinite(updated.serverNow)) {
      serverOffsetRef.current = updated.serverNow - Date.now();
    }
    setRoom((prev) => {
      if (prev && prev.seed !== updated.seed) {
        setTyped("");
        typedRef.current = "";
        keystrokesRef.current = 0;
        errorsRef.current = 0;
        if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
      }
      return updated;
    });
  }, []);

  // Initialize stable player identity (logged-in user or session guest)
  useEffect(() => {
    let id = user?.id || "";
    let name = user?.username || "";
    if (!id) {
      const savedId = sessionStorage.getItem("tc:race_pid");
      const savedName = sessionStorage.getItem("tc:race_pname");
      if (savedId) {
        id = savedId;
        name = savedName || `dev-${savedId.slice(-4)}`;
      } else {
        id = `guest_${Math.random().toString(36).slice(2, 10)}`;
        name = `dev-${id.slice(-4)}`;
        sessionStorage.setItem("tc:race_pid", id);
        sessionStorage.setItem("tc:race_pname", name);
      }
    }
    setPlayerId(id);
    setPlayerName(name);
  }, [user]);

  const joinRoom = useCallback(async (pid: string, pname: string) => {
    const res = await fetch(`/api/race/${encodeURIComponent(code)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", playerId: pid, username: pname }),
    });
    if (!res.ok) {
      const j = await safeJson<{ error?: string }>(res, {});
      setError(j.error || "Race room not found or expired.");
      return;
    }
    const data = await safeJson<{ room?: RaceRoomDTO }>(res, {});
    if (!data.room) {
      setError("Could not load race room.");
      return;
    }
    setError(null);
    applyServerRoom(data.room);
  }, [applyServerRoom, code]);

  useEffect(() => {
    if (!playerId) return;
    void joinRoom(playerId, playerName);
  }, [joinRoom, playerId, playerName]);

  // Adaptive D1-backed polling (works reliably across all Cloudflare Worker isolates)
  const roomStatus = room?.status ?? "waiting";
  useEffect(() => {
    if (error) return;
    let closed = false;
    const intervalMs = roomStatus === "countdown" || roomStatus === "racing" ? 550 : 1400;
    const poll = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      fetch(`/api/race/${encodeURIComponent(code)}`, { cache: "no-store" })
        .then((r) => (r.ok ? safeJson<{ room?: RaceRoomDTO } | null>(r, null) : null))
        .then((d) => {
          if (d?.room && !closed) applyServerRoom(d.room);
        })
        .catch(() => undefined);
    }, intervalMs);
    return () => {
      closed = true;
      window.clearInterval(poll);
    };
  }, [applyServerRoom, code, error, roomStatus]);

  // Synchronized countdown tick using server clock offset
  useEffect(() => {
    if (!room || room.status !== "countdown" || !room.countdownEndsAt) {
      setCountdownLeft(0);
      return;
    }
    const update = () => {
      const syncedNow = Date.now() + serverOffsetRef.current;
      const leftMs = (room.countdownEndsAt ?? 0) - syncedNow;
      setCountdownLeft(Math.max(0, Math.ceil(leftMs / 1000)));
      if (leftMs <= 0) {
        setRoom((prev) =>
          prev && prev.status === "countdown"
            ? { ...prev, status: "racing", startedAt: prev.countdownEndsAt }
            : prev
        );
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    update();
    const id = window.setInterval(update, 100);
    return () => window.clearInterval(id);
  }, [room?.countdownEndsAt, room?.status]);

  const sendProgress = useCallback(
    (nextTyped: string, finished = false) => {
      if (!room || !playerId) return;
      const now = Date.now();
      if (!finished && now - lastReportRef.current < 220) return;
      lastReportRef.current = now;

      let correct = 0;
      for (let i = 0; i < Math.min(nextTyped.length, room.snippet.length); i++) {
        if (nextTyped[i] === room.snippet[i]) correct++;
      }
      const elapsedSec = Math.max(0.5, (now - (room.startedAt || now)) / 1000);
      const progressPct = Math.round((nextTyped.length / Math.max(1, room.snippet.length)) * 100);
      const wpm = Math.round(calcWpm(correct, elapsedSec));
      const accuracy = Math.round(
        calcAccuracy(
          Math.max(0, keystrokesRef.current - errorsRef.current),
          Math.max(1, keystrokesRef.current)
        )
      );

      void fetch(`/api/race/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "progress",
          playerId,
          progressPct,
          wpm,
          accuracy,
          finished,
        }),
      })
        .then((r) => (r.ok ? safeJson<{ room?: RaceRoomDTO } | null>(r, null) : null))
        .then((d) => {
          if (d?.room) applyServerRoom(d.room);
        })
        .catch(() => undefined);
    },
    [applyServerRoom, code, playerId, room]
  );

  const processRaceBackspace = () => {
    const next = typedRef.current.slice(0, -1);
    typedRef.current = next;
    setTyped(next);
  };

  const processRaceEnter = () => {
    if (!room || room.status !== "racing") return;
    const target = room.snippet;
    const cur = typedRef.current;
    if (cur.length >= target.length) return;
    const isOk = target[cur.length] === "\n";
    keystrokesRef.current += 1;
    if (!isOk) errorsRef.current += 1;
    let next = cur + "\n";
    if (isOk) {
      let i = next.length;
      while (i < target.length && target[i] === " ") {
        next += " ";
        i++;
      }
    }
    typedRef.current = next;
    setTyped(next);
    sendProgress(next, next.length >= target.length);
  };

  const processRaceChar = (rawChar: string) => {
    if (!room || room.status !== "racing") return;
    const ch = normalizeMobileChar(rawChar);
    if (!ch || ch.length !== 1) return;
    const target = room.snippet;
    const cur = typedRef.current;
    if (cur.length >= target.length) return;
    const isOk = ch === target[cur.length];
    keystrokesRef.current += 1;
    if (!isOk) errorsRef.current += 1;
    const next = cur + ch;
    typedRef.current = next;
    setTyped(next);
    sendProgress(next, next.length >= target.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!room || room.status !== "racing") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (
      e.key === "Unidentified" ||
      e.key === "Process" ||
      e.nativeEvent.isComposing ||
      e.keyCode === 229
    ) {
      return;
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      processRaceBackspace();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      processRaceEnter();
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      processRaceChar(e.key);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.currentTarget.value;
    e.currentTarget.value = INPUT_SENTINEL;
    if (!room || room.status !== "racing") return;
    if (val.length === 0) {
      processRaceBackspace();
      return;
    }
    const inserted = val.startsWith(INPUT_SENTINEL) ? val.slice(INPUT_SENTINEL.length) : val;
    for (const ch of inserted) {
      if (ch === "\n" || ch === "\r") {
        processRaceEnter();
      } else {
        processRaceChar(ch);
      }
    }
  };

  if (error) {
    return <div className="py-16 text-center text-sm text-[var(--error)]">{error}</div>;
  }
  if (!room) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">connecting to room {code}...</div>;
  }

  const isHost = room.hostId === playerId;
  const langName = LANGUAGE_MAP[room.language]?.name || room.language;

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full max-w-[960px] mx-auto py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Swords size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">
            race <span className="text-[var(--main)]">{room.code}</span>
          </h1>
          <span className="text-xs text-[var(--sub)]">{langName}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button type="button" onClick={copyShareUrl} className="tc-btn-subtle text-xs py-2">
            {copiedLink ? <Check size={14} className="text-[var(--main)]" /> : <Copy size={14} />}
            {copiedLink ? "link copied" : "copy invite link"}
          </button>

          {isHost && room.status === "waiting" && (
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(`/api/race/${encodeURIComponent(code)}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "start", playerId }),
                });
                if (res.ok) {
                  const d = await safeJson<{ room?: RaceRoomDTO } | null>(res, null);
                  if (d?.room) applyServerRoom(d.room);
                }
              }}
              className="tc-btn-primary text-xs py-2"
            >
              <Play size={14} />
              start race
            </button>
          )}

          {isHost && (room.status === "finished" || room.status === "racing") && (
            <button
              type="button"
              onClick={async () => {
                setTyped("");
                typedRef.current = "";
                keystrokesRef.current = 0;
                errorsRef.current = 0;
                if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
                const res = await fetch(`/api/race/${encodeURIComponent(code)}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "rematch", playerId }),
                });
                if (res.ok) {
                  const d = await safeJson<{ room?: RaceRoomDTO } | null>(res, null);
                  if (d?.room) applyServerRoom(d.room);
                }
              }}
              className="tc-btn-subtle text-xs py-2"
            >
              <RotateCcw size={14} />
              rematch
            </button>
          )}
        </div>
      </div>

      {/* Live participant lanes */}
      <div className="rounded-xl bg-[var(--bg-alt)] p-5 flex flex-col gap-3">
        {room.participants.map((p) => (
          <div key={p.id} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text)]">
                {p.place ? `#${p.place} ` : ""}
                {p.username}
                {p.id === playerId && <span className="text-[var(--main)]"> (you)</span>}
              </span>
              <span className="text-[var(--sub)] tabular-nums">
                {p.wpm} wpm · {p.accuracy}% · {Math.round(p.progressPct)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--bg)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.max(2, p.progressPct)}%`,
                  backgroundColor: p.id === playerId ? "var(--main)" : "var(--sub)",
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Countdown banner */}
      {room.status === "countdown" && (
        <div className="text-center py-6 text-4xl font-semibold text-[var(--main)] tabular-nums">
          {countdownLeft > 0 ? `starting in ${countdownLeft}...` : "go!"}
        </div>
      )}

      {room.status === "waiting" && !isHost && (
        <div className="text-center text-xs text-[var(--sub)]">
          waiting for the host to start the race...
        </div>
      )}

      {/* Shared typing snippet */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={`relative rounded-xl bg-[var(--bg-alt)]/60 p-4 sm:p-6 cursor-text transition-opacity overflow-x-auto ${
          room.status === "waiting" ? "opacity-55" : "opacity-100"
        }`}
      >
        <textarea
          ref={inputRef}
          data-tc-typing-input="true"
          rows={1}
          defaultValue={INPUT_SENTINEL}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={(e) => {
            e.currentTarget.value = INPUT_SENTINEL;
          }}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="enter"
          aria-label="Race typing input"
          style={{ fontSize: "16px" }}
          className="absolute top-0 left-0 opacity-0 w-px h-px pointer-events-none resize-none overflow-hidden"
        />
        <div className="font-mono-code text-[15px] sm:text-[20px] leading-[1.65] whitespace-pre-wrap select-none">
          {room.snippet.split("").map((ch, idx) => {
            const isTyped = idx < typed.length;
            const isOk = isTyped && typed[idx] === ch;
            const isErr = isTyped && typed[idx] !== ch;
            const isCaret = idx === typed.length && room.status === "racing";
            return (
              <span
                key={idx}
                style={{
                  color: isErr ? "var(--error)" : isOk ? "var(--text)" : "var(--sub)",
                  borderLeft: isCaret ? "2px solid var(--main)" : undefined,
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
