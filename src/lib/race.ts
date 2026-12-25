import { generateProceduralSnippet } from "./generator";
import type { LanguageId } from "./types";

export interface RaceParticipant {
  id: string;
  username: string;
  progressPct: number;
  wpm: number;
  accuracy: number;
  finishedAt: number | null;
  place: number | null;
  lastSeenAt: number;
}

export interface RaceRoom {
  code: string;
  hostId: string;
  language: LanguageId;
  lines: number;
  seed: number;
  snippet: string;
  status: "waiting" | "countdown" | "racing" | "finished";
  countdownEndsAt: number | null;
  startedAt: number | null;
  createdAt: number;
  participants: Record<string, RaceParticipant>;
}

const ROOM_TTL_MS = 1000 * 60 * 60; // 1 hour

type Listener = (room: RaceRoom) => void;

const globalForRace = globalThis as typeof globalThis & {
  __typercodesRaces?: Map<string, RaceRoom>;
  __typercodesRaceListeners?: Map<string, Set<Listener>>;
};

const rooms = globalForRace.__typercodesRaces ?? new Map<string, RaceRoom>();
const listeners = globalForRace.__typercodesRaceListeners ?? new Map<string, Set<Listener>>();
globalForRace.__typercodesRaces = rooms;
globalForRace.__typercodesRaceListeners = listeners;

function pruneRooms(): void {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [code, room] of rooms.entries()) {
    if (room.createdAt < cutoff) {
      rooms.delete(code);
      listeners.delete(code);
    }
  }
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]!;
  }
  return code;
}

export function notifyRoom(code: string): void {
  const room = rooms.get(code.toUpperCase());
  if (!room) return;
  const subs = listeners.get(code.toUpperCase());
  if (!subs) return;
  for (const fn of subs) {
    try {
      fn(room);
    } catch {
      // ignore disconnected listener
    }
  }
}

export function subscribeRoom(code: string, fn: Listener): () => void {
  const key = code.toUpperCase();
  const set = listeners.get(key) ?? new Set<Listener>();
  set.add(fn);
  listeners.set(key, set);
  return () => {
    const existing = listeners.get(key);
    if (!existing) return;
    existing.delete(fn);
    if (existing.size === 0) listeners.delete(key);
  };
}

export function createRaceRoom(params: {
  hostId: string;
  hostUsername: string;
  language: LanguageId;
  lines?: number;
}): RaceRoom {
  pruneRooms();
  let code = generateRoomCode();
  while (rooms.has(code)) code = generateRoomCode();
  const lines = Math.max(6, Math.min(20, params.lines ?? 10));
  const seed = Math.floor(Math.random() * 0xffffffff);
  const generated = generateProceduralSnippet({
    language: params.language,
    targetLines: lines,
    includeComments: false,
    includeTypes: true,
    seed,
  });

  const now = Date.now();
  const room: RaceRoom = {
    code,
    hostId: params.hostId,
    language: params.language,
    lines,
    seed,
    snippet: generated.code,
    status: "waiting",
    countdownEndsAt: null,
    startedAt: null,
    createdAt: now,
    participants: {
      [params.hostId]: {
        id: params.hostId,
        username: params.hostUsername,
        progressPct: 0,
        wpm: 0,
        accuracy: 100,
        finishedAt: null,
        place: null,
        lastSeenAt: now,
      },
    },
  };
  rooms.set(code, room);
  return room;
}

export function getRaceRoom(code: string): RaceRoom | null {
  pruneRooms();
  const room = rooms.get(code.toUpperCase());
  if (!room) return null;
  if (room.status === "countdown" && room.countdownEndsAt && Date.now() >= room.countdownEndsAt) {
    room.status = "racing";
    room.startedAt = room.countdownEndsAt;
  }
  return room;
}

export function serializeRoom(room: RaceRoom) {
  const sorted = Object.values(room.participants).sort((a, b) => {
    if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
    if (a.finishedAt) return -1;
    if (b.finishedAt) return 1;
    return b.progressPct - a.progressPct || b.wpm - a.wpm;
  });
  return {
    code: room.code,
    hostId: room.hostId,
    language: room.language,
    lines: room.lines,
    seed: room.seed,
    snippet: room.snippet,
    status: room.status,
    countdownEndsAt: room.countdownEndsAt,
    startedAt: room.startedAt,
    serverNow: Date.now(),
    participants: sorted,
  };
}
