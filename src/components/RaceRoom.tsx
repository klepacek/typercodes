"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Crown, Eye, EyeOff, LogOut, Play, RotateCcw, Swords } from "lucide-react";
import { useApp } from "./AppContext";
import { LANGUAGE_MAP } from "@/lib/languages";
import { calcAccuracy, calcWpm } from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";
import { safeJson } from "@/lib/http";
import {
  DuelTypingCanvas,
  OPPONENT_COLORS,
  type DuelGhostCursor,
  type DuelRacer,
} from "./DuelTypingCanvas";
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

export function RaceRoom({ code }: { code: string }) {
  const router = useRouter();
  const { user, prefs, setTypingActive } = useApp();
  const [room, setRoom] = useState<RaceRoomDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string>("");
  const [playerName, setPlayerName] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [hideGhost, setHideGhost] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const [joinedOnce, setJoinedOnce] = useState(false);

  useEffect(() => {
    try {
      setHideGhost(window.localStorage.getItem("typercodes:duel_hide_ghost") === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleHideGhost = useCallback(() => {
    setHideGhost((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("typercodes:duel_hide_ghost", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const [typed, setTyped] = useState("");
  const typedRef = useRef("");
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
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
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        id = `guest_${hex}`;
        name = `dev-${id.slice(-4)}`;
        sessionStorage.setItem("tc:race_pid", id);
        sessionStorage.setItem("tc:race_pname", name);
      }
    }
    setPlayerId(id);
    setPlayerName(name);
  }, [user]);

  const joinRoom = useCallback(
    async (pid: string, pname: string) => {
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
      setJoinedOnce(true);
      applyServerRoom(data.room);
    },
    [applyServerRoom, code]
  );

  useEffect(() => {
    if (!playerId) return;
    void joinRoom(playerId, playerName);
  }, [joinRoom, playerId, playerName]);

  // Live WebSocket sync backed by Cloudflare Durable Object (with exponential backoff reconnect)
  useEffect(() => {
    if (!joinedOnce || error) return;
    if (typeof window === "undefined" || typeof WebSocket === "undefined") return;

    let disposed = false;
    let reconnectAttempt = 0;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/race/${encodeURIComponent(code)}/ws`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        reconnectAttempt = 0;
        setWsConnected(true);
        if (pingTimer !== null) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: "ping" }));
            } catch {
              // ignore
            }
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        if (disposed || typeof event.data !== "string") return;
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            room?: RaceRoomDTO;
            serverNow?: number;
          };
          if (msg.type === "state" && msg.room) {
            applyServerRoom(msg.room);
          } else if (msg.type === "pong" && typeof msg.serverNow === "number") {
            serverOffsetRef.current = msg.serverNow - Date.now();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (pingTimer !== null) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!disposed) {
          setWsConnected(false);
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // ignore
        }
      };
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      const delay = Math.min(8000, 500 * Math.pow(2, reconnectAttempt));
      reconnectAttempt += 1;
      reconnectTimer = window.setTimeout(connect, delay);
    };

    connect();

    return () => {
      disposed = true;
      setWsConnected(false);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      const activeWs = wsRef.current;
      wsRef.current = null;
      if (activeWs) {
        try {
          activeWs.close(1000, "unmount");
        } catch {
          // ignore
        }
      }
    };
  }, [applyServerRoom, code, error, joinedOnce]);

  // Adaptive HTTP polling fallback ONLY when WebSocket is disconnected
  const roomStatus = room?.status ?? "waiting";
  useEffect(() => {
    if (error || wsConnected) return;
    let closed = false;
    const intervalMs = roomStatus === "countdown" || roomStatus === "racing" ? 400 : 1400;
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
  }, [applyServerRoom, code, error, roomStatus, wsConnected]);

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

  // Local live WPM ticker while racing
  const me = room?.participants.find((p) => p.id === playerId) ?? null;
  const myFinished = Boolean(
    me?.finishedAt || (room && typed.length >= room.snippet.length && room.snippet.length > 0)
  );

  useEffect(() => {
    if (!room || room.status !== "racing" || myFinished) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [myFinished, room]);

  // Fade header/footer cleanly during active race
  useEffect(() => {
    const isActiveRace = Boolean(room && room.status === "racing" && !myFinished);
    setTypingActive(isActiveRace);
    return () => setTypingActive(false);
  }, [myFinished, room, setTypingActive]);

  const sendProgress = useCallback(
    (nextTyped: string, finished = false) => {
      if (!room || !playerId) return;
      const ws = wsRef.current;
      const wsOpen = ws && ws.readyState === WebSocket.OPEN;
      const now = Date.now();
      const throttleMs = wsOpen ? 60 : 200;
      if (!finished && now - lastReportRef.current < throttleMs) return;
      lastReportRef.current = now;

      let correct = 0;
      for (let i = 0; i < Math.min(nextTyped.length, room.snippet.length); i++) {
        if (nextTyped[i] === room.snippet[i]) correct++;
      }
      const elapsedSec = Math.max(0.5, (now - (room.startedAt || now)) / 1000);
      const progressPct = Number(
        ((nextTyped.length / Math.max(1, room.snippet.length)) * 100).toFixed(2)
      );
      const wpm = Math.round(calcWpm(correct, elapsedSec));
      const accuracy = Math.round(
        calcAccuracy(
          Math.max(0, keystrokesRef.current - errorsRef.current),
          Math.max(1, keystrokesRef.current)
        )
      );

      if (wsOpen) {
        try {
          ws.send(
            JSON.stringify({
              type: "progress",
              progressPct,
              wpm,
              accuracy,
              finished,
            })
          );
          return;
        } catch {
          // fall back to HTTP POST below
        }
      }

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

  const processRaceBackspace = useCallback(() => {
    if (!room || room.status !== "racing" || myFinished) return;
    const cur = typedRef.current;
    if (!cur) return;
    const lastNewline = cur.lastIndexOf("\n");
    const next =
      prefs.autoIndent &&
      lastNewline !== -1 &&
      cur.slice(lastNewline + 1).trim() === "" &&
      cur.length > lastNewline + 1
        ? cur.slice(0, lastNewline)
        : cur.slice(0, -1);
    typedRef.current = next;
    setTyped(next);
  }, [myFinished, prefs.autoIndent, room]);

  const processRaceEnter = useCallback(() => {
    if (!room || room.status !== "racing" || myFinished) return;
    const target = room.snippet;
    const cur = typedRef.current;
    if (cur.length >= target.length) return;
    const isOk = target[cur.length] === "\n";
    keystrokesRef.current += 1;
    if (!isOk) errorsRef.current += 1;
    playKeySound(
      prefs.soundPack,
      isOk ? "enter" : "err",
      prefs.soundVolume,
      prefs.soundOnError
    );
    let next = cur + "\n";
    if (isOk && prefs.autoIndent) {
      let i = next.length;
      while (i < target.length && target[i] === " ") {
        next += " ";
        i++;
      }
    }
    typedRef.current = next;
    setTyped(next);
    sendProgress(next, next.length >= target.length);
  }, [myFinished, prefs.autoIndent, prefs.soundOnError, prefs.soundPack, prefs.soundVolume, room, sendProgress]);

  const processRaceChar = useCallback(
    (ch: string) => {
      if (!room || room.status !== "racing" || myFinished) return;
      const target = room.snippet;
      const cur = typedRef.current;
      if (cur.length >= target.length) return;
      if (target[cur.length] === "\n" && ch === " ") {
        processRaceEnter();
        return;
      }
      const isOk = ch === target[cur.length];
      keystrokesRef.current += 1;
      if (!isOk) errorsRef.current += 1;
      playKeySound(
        prefs.soundPack,
        isOk ? "ok" : "err",
        prefs.soundVolume,
        prefs.soundOnError
      );
      const next = cur + ch;
      typedRef.current = next;
      setTyped(next);
      sendProgress(next, next.length >= target.length);
    },
    [myFinished, prefs.soundOnError, prefs.soundPack, prefs.soundVolume, processRaceEnter, room, sendProgress]
  );

  // Compute live racers & ghost cursors
  const { racers, ghosts } = useMemo<{ racers: DuelRacer[]; ghosts: DuelGhostCursor[] }>(() => {
    if (!room) return { racers: [], ghosts: [] };
    const snippetLen = Math.max(1, room.snippet.length);
    const syncedNow = nowTick + serverOffsetRef.current;
    const elapsedSec = Math.max(0.5, (syncedNow - (room.startedAt || syncedNow)) / 1000);

    let localCorrect = 0;
    for (let i = 0; i < Math.min(typed.length, room.snippet.length); i++) {
      if (typed[i] === room.snippet[i]) localCorrect++;
    }
    const localProgressPct = (typed.length / snippetLen) * 100;
    const localWpm =
      room.status === "racing" && !myFinished
        ? Math.round(calcWpm(localCorrect, elapsedSec))
        : me?.wpm ?? 0;
    const localAcc =
      keystrokesRef.current > 0
        ? Math.round(
            calcAccuracy(
              Math.max(0, keystrokesRef.current - errorsRef.current),
              keystrokesRef.current
            )
          )
        : me?.accuracy ?? 100;

    let oppColorIdx = 0;
    const nextRacers: DuelRacer[] = [];
    const nextGhosts: DuelGhostCursor[] = [];

    for (const p of room.participants) {
      const isSelf = p.id === playerId;
      if (isSelf) {
        nextRacers.push({
          id: p.id,
          label: `${p.username} (you)`,
          isSelf: true,
          progressPct: myFinished ? 100 : Math.max(p.progressPct, localProgressPct),
          wpm: myFinished ? Math.max(p.wpm, localWpm) : localWpm,
          accuracy: localAcc,
          place: p.place,
          finished: Boolean(p.finishedAt || myFinished),
          color: "var(--main)",
        });
      } else {
        const color = OPPONENT_COLORS[oppColorIdx % OPPONENT_COLORS.length]!;
        oppColorIdx += 1;
        nextRacers.push({
          id: p.id,
          label: p.username,
          isSelf: false,
          progressPct: p.progressPct,
          wpm: p.wpm,
          accuracy: p.accuracy,
          place: p.place,
          finished: Boolean(p.finishedAt),
          color,
        });
        if (room.status === "racing") {
          nextGhosts.push({
            id: p.id,
            name: p.username,
            charIndex: Math.round((p.progressPct / 100) * room.snippet.length),
            color,
            finished: Boolean(p.finishedAt),
          });
        }
      }
    }

    return { racers: nextRacers, ghosts: nextGhosts };
  }, [me?.accuracy, me?.wpm, myFinished, nowTick, playerId, room, typed]);

  const handleExitRace = useCallback(async () => {
    if (exiting) return;
    setExiting(true);
    setTypingActive(false);
    try {
      if (playerId) {
        await fetch(`/api/race/${encodeURIComponent(code)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "leave", playerId }),
          keepalive: true,
        });
      }
    } catch {
      // ignore network errors during exit
    } finally {
      router.push("/race");
    }
  }, [code, exiting, playerId, router, setTypingActive]);

  if (error) {
    return (
      <div className="py-16 text-center flex flex-col items-center gap-4">
        <p className="text-sm text-[var(--error)]">{error}</p>
        <Link href="/race" className="tc-btn-subtle text-xs px-4 py-2">
          back to race lobby
        </Link>
      </div>
    );
  }
  if (!room) {
    return (
      <div className="py-16 text-center text-sm text-[var(--sub)]">
        connecting to room {code}...
      </div>
    );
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

  const waitingOverlay =
    room.status === "countdown" ? (
      <div className="text-center text-6xl font-semibold text-[var(--main)] tabular-nums">
        {countdownLeft > 0 ? countdownLeft : "go"}
      </div>
    ) : room.status === "waiting" ? (
      <div className="text-center text-xs text-[var(--text)]/85">
        {isHost ? "press start race when everyone has joined" : "waiting for host to start..."}
      </div>
    ) : null;

  return (
    <div className="w-full max-w-[1440px] mx-auto py-4 sm:py-6 flex flex-col gap-6">
      {/* Minimal frameless top action strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 transition-opacity duration-200 ${
          room.status === "racing" && !myFinished ? "opacity-45 hover:opacity-100" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          <Swords size={16} className="text-[var(--main)]" />
          <span className="text-[var(--sub)]">race</span>
          <span className="text-[var(--text)] font-medium tracking-wider">{room.code}</span>
          <span className="text-[var(--sub)]">{langName}</span>
          <span className="text-[0.7rem] text-[var(--sub)]/75 pl-1">
            {wsConnected ? "live ws" : "syncing"}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={toggleHideGhost}
            title="Hide live opponent ghost cursor and progress bar until you finish"
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hideGhost ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            {hideGhost ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{hideGhost ? "opponent hidden" : "hide opponent"}</span>
          </button>

          <button
            type="button"
            onClick={copyShareUrl}
            className="inline-flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            {copiedLink ? <Check size={13} className="text-[var(--main)]" /> : <Copy size={13} />}
            <span>{copiedLink ? "copied" : "copy invite"}</span>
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
              className="tc-btn-primary text-xs px-4 py-1.5"
            >
              <Play size={13} />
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
              className="inline-flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>rematch</span>
            </button>
          )}

          <button
            type="button"
            disabled={exiting}
            onClick={() => void handleExitRace()}
            className="inline-flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--error)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut size={13} />
            <span>{exiting ? "exiting..." : "exit"}</span>
          </button>
        </div>
      </div>

      {/* Frameless typing canvas matching regular TypingTest */}
      <DuelTypingCanvas
        code={room.snippet}
        language={room.language}
        typed={typed}
        active={room.status === "racing" && !myFinished}
        disabled={room.status !== "racing" || myFinished}
        racers={
          hideGhost && !myFinished && room.status !== "finished"
            ? racers.filter((r) => r.isSelf)
            : racers
        }
        ghosts={hideGhost && !myFinished && room.status !== "finished" ? [] : ghosts}
        opponentHiddenCount={
          hideGhost && !myFinished && room.status !== "finished"
            ? Math.max(0, racers.length - 1)
            : 0
        }
        ghostTransitionMs={wsConnected ? 90 : 240}
        inputRef={inputRef}
        onChar={processRaceChar}
        onBackspace={processRaceBackspace}
        onEnter={processRaceEnter}
        waitingOverlay={waitingOverlay}
        dimmed={room.status === "waiting" || room.status === "countdown"}
      />

      {/* Standings strip when finished */}
      {(room.status === "finished" || myFinished) && (
        <div className="pt-4 border-t border-[var(--sub-alt)]/55 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sub)]">
            <span>{room.status === "finished" ? "final standings" : "waiting for opponents to finish..."}</span>
            <div className="flex items-center gap-3">
              {isHost && (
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
                  className="tc-btn-primary text-xs px-4 py-1.5"
                >
                  <RotateCcw size={13} />
                  rematch
                </button>
              )}
              <button
                type="button"
                disabled={exiting}
                onClick={() => void handleExitRace()}
                className="tc-btn-subtle text-xs px-3.5 py-1.5 hover:text-[var(--error)]"
              >
                <LogOut size={13} />
                <span>{exiting ? "exiting..." : "exit race"}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-xs tabular-nums">
            {room.participants.map((p, idx) => (
              <div key={p.id} className="flex items-center gap-2">
                {p.place === 1 || (!p.place && idx === 0 && room.status === "finished") ? (
                  <Crown size={13} className="text-[var(--main)] fill-current" />
                ) : (
                  <span className="text-[var(--sub)]">#{p.place ?? idx + 1}</span>
                )}
                <span className={p.id === playerId ? "text-[var(--main)] font-medium" : "text-[var(--text)]"}>
                  {p.username}
                </span>
                <span className="text-[var(--sub)]">
                  {p.wpm} wpm · {p.accuracy}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
