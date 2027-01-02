import { getDb } from "./db";
import { getEnvVar, getRuntimeEnv, type DurableObjectStubLike } from "./env";
import { timingSafeEqualStr } from "./auth/crypto";
import { generateProceduralSnippet } from "./generator";
import type { LanguageId } from "./types";

async function getRaceRoomStub(code: string): Promise<DurableObjectStubLike | null> {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const env = await getRuntimeEnv();
  if (!env.RACE_ROOMS) return null;
  const id = env.RACE_ROOMS.idFromName(clean);
  return env.RACE_ROOMS.get(id);
}

export const RACE_GUEST_COOKIE_NAME = "tc_race_guest";
export const MAX_ROOM_PARTICIPANTS = 12;
const GUEST_ID_RE = /^guest_[a-zA-Z0-9_-]{6,32}$/;

export function isValidGuestPlayerId(id: string): boolean {
  return GUEST_ID_RE.test(id);
}

export function sanitizeRaceUsername(raw: string, fallback = "racer"): string {
  const cleaned = (raw || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  return cleaned || fallback;
}

async function getRaceSigningKey(): Promise<CryptoKey> {
  const secret =
    (await getEnvVar("SESSION_SECRET")) ||
    "typercodes-dev-race-secret-change-in-production";
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(`race_guest:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

function bufToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

export async function signRaceGuestId(guestId: string): Promise<string> {
  const key = await getRaceSigningKey();
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(guestId));
  return `${guestId}.${bufToHex(sig)}`;
}

export async function verifyRaceGuestCookie(
  cookieHeader: string | null,
  expectedGuestId: string
): Promise<boolean> {
  if (!cookieHeader || !isValidGuestPlayerId(expectedGuestId)) return false;
  let value = "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === RACE_GUEST_COOKIE_NAME) {
      try {
        value = decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return false;
      }
      break;
    }
  }
  if (!value) return false;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return false;
  const guestId = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (guestId !== expectedGuestId || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const key = await getRaceSigningKey();
  const expectedSigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(guestId));
  const expectedSig = bufToHex(expectedSigBuf);
  return timingSafeEqualStr(sig, expectedSig);
}

export interface RaceParticipant {
  id: string;
  username: string;
  ready?: boolean;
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

const ROOM_TTL_MS = 1000 * 60 * 60 * 2; // 2 hours

function normalizeCode(code: string): string {
  return (code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i]! % chars.length]!;
  }
  return code;
}

async function hydrateRoom(row: Record<string, unknown>): Promise<RaceRoom> {
  const db = await getDb();
  const code = String(row.code);
  const now = Date.now();

  let status = String(row.status) as RaceRoom["status"];
  const countdownEndsAt =
    row.countdown_ends_at !== null && row.countdown_ends_at !== undefined
      ? Number(row.countdown_ends_at)
      : null;
  let startedAt =
    row.started_at !== null && row.started_at !== undefined ? Number(row.started_at) : null;

  if (status === "countdown" && countdownEndsAt && now >= countdownEndsAt) {
    status = "racing";
    startedAt = countdownEndsAt;
    await db.run(
      "UPDATE race_rooms SET status = 'racing', started_at = ?, updated_at = ? WHERE code = ? AND status = 'countdown'",
      [startedAt, now, code]
    );
  }

  const pRows = await db.all<Record<string, unknown>>(
    "SELECT * FROM race_participants WHERE room_code = ?",
    [code]
  );

  const participants: Record<string, RaceParticipant> = {};
  for (const p of pRows) {
    const pid = String(p.player_id);
    participants[pid] = {
      id: pid,
      username: String(p.username),
      ready: Boolean(p.ready),
      progressPct: Number(p.progress_pct ?? 0),
      wpm: Number(p.wpm ?? 0),
      accuracy: Number(p.accuracy ?? 100),
      finishedAt:
        p.finished_at !== null && p.finished_at !== undefined ? Number(p.finished_at) : null,
      place: p.place !== null && p.place !== undefined ? Number(p.place) : null,
      lastSeenAt: Number(p.last_seen_at ?? now),
    };
  }

  return {
    code,
    hostId: String(row.host_id),
    language: String(row.language) as LanguageId,
    lines: Number(row.lines ?? 10),
    seed: Number(row.seed ?? 0),
    snippet: String(row.snippet ?? ""),
    status,
    countdownEndsAt,
    startedAt,
    createdAt: Number(row.created_at ?? now),
    participants,
  };
}

export async function createRaceRoom(params: {
  hostId: string;
  hostUsername: string;
  language: LanguageId;
  lines?: number;
}): Promise<RaceRoom> {
  const env = await getRuntimeEnv();
  if (env.RACE_ROOMS) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = generateRoomCode();
      const stub = env.RACE_ROOMS.get(env.RACE_ROOMS.idFromName(code));
      const res = await stub.fetch("https://race-do/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          hostId: params.hostId,
          hostUsername: params.hostUsername,
          language: params.language,
          lines: params.lines,
        }),
      });
      if (res.status === 409) continue;
      if (!res.ok) {
        throw new Error(`Failed to create race room (status ${res.status})`);
      }
      const data = (await res.json()) as { room: RaceRoom };
      return data.room;
    }
    throw new Error("Could not allocate a unique race room code.");
  }

  const db = await getDb();
  const now = Date.now();
  const cutoff = now - ROOM_TTL_MS;

  // Opportunistically prune expired rooms
  await db.run("DELETE FROM race_rooms WHERE updated_at < ?", [cutoff]).catch(() => undefined);

  let code = generateRoomCode();
  for (let attempt = 0; attempt < 6; attempt++) {
    const existing = await db.first<{ code: string }>("SELECT code FROM race_rooms WHERE code = ?", [
      code,
    ]);
    if (!existing) break;
    code = generateRoomCode();
  }

  const lines = Math.max(6, Math.min(20, Math.floor(params.lines ?? 10)));
  const seed = Math.floor(Math.random() * 0xffffffff);
  const generated = generateProceduralSnippet({
    language: params.language,
    targetLines: lines,
    includeComments: false,
    includeTypes: true,
    seed,
  });

  await db.run(
    `INSERT INTO race_rooms
     (code, host_id, language, lines, seed, snippet, status, countdown_ends_at, started_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'waiting', NULL, NULL, ?, ?)`,
    [code, params.hostId, params.language, lines, seed, generated.code, now, now]
  );

  const isOpenDiscordRoom = params.hostId === "discord_open";
  if (!isOpenDiscordRoom) {
    await db.run(
      `INSERT OR REPLACE INTO race_participants
       (room_code, player_id, username, progress_pct, wpm, accuracy, finished_at, place, last_seen_at)
       VALUES (?, ?, ?, 0, 0, 100, NULL, NULL, ?)`,
      [code, params.hostId, params.hostUsername, now]
    );
  }

  return {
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
    participants: isOpenDiscordRoom
      ? {}
      : {
          [params.hostId]: {
            id: params.hostId,
            username: params.hostUsername,
            ready: false,
            progressPct: 0,
            wpm: 0,
            accuracy: 100,
            finishedAt: null,
            place: null,
            lastSeenAt: now,
          },
        },
  };
}

export async function getRaceRoom(code: string): Promise<RaceRoom | null> {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/state", { method: "GET" });
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const data = (await res.json()) as { room?: RaceRoom };
    return data.room ?? null;
  }
  const db = await getDb();
  const cutoff = Date.now() - ROOM_TTL_MS;
  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM race_rooms WHERE code = ? AND updated_at >= ? LIMIT 1",
    [clean, cutoff]
  );
  if (!row) return null;
  return hydrateRoom(row);
}

export async function joinRaceRoom(
  code: string,
  playerId: string,
  username: string
): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId, username }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Race room not found or expired.", status: res.status };
    }
    return { room: data.room };
  }
  const db = await getDb();
  const now = Date.now();
  const cutoff = now - ROOM_TTL_MS;

  const row = await db.first<Record<string, unknown>>(
    "SELECT * FROM race_rooms WHERE code = ? AND updated_at >= ? LIMIT 1",
    [clean, cutoff]
  );
  if (!row) return { room: null, error: "Race room not found or expired.", status: 404 };

  const existing = await db.first<{ player_id: string }>(
    "SELECT player_id FROM race_participants WHERE room_code = ? AND player_id = ? LIMIT 1",
    [clean, playerId]
  );
  if (!existing) {
    const countRow = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM race_participants WHERE room_code = ?",
      [clean]
    );
    if (Number(countRow?.c ?? 0) >= MAX_ROOM_PARTICIPANTS) {
      return { room: null, error: "Race room is full (max 12 players).", status: 409 };
    }
  }

  const safeName = sanitizeRaceUsername(username, "racer");
  const currentHostId = String(row.host_id);
  let nextHostId = currentHostId;
  if (currentHostId === "discord_open") {
    nextHostId = playerId;
  } else if (String(row.status) === "waiting") {
    const hostPresent = await db.first<{ player_id: string }>(
      "SELECT player_id FROM race_participants WHERE room_code = ? AND player_id = ? LIMIT 1",
      [clean, currentHostId]
    );
    if (!hostPresent) {
      nextHostId = playerId;
    }
  }
  await db.run(
    `INSERT INTO race_participants
     (room_code, player_id, username, progress_pct, wpm, accuracy, finished_at, place, last_seen_at)
     VALUES (?, ?, ?, 0, 0, 100, NULL, NULL, ?)
     ON CONFLICT(room_code, player_id)
     DO UPDATE SET username = excluded.username, last_seen_at = excluded.last_seen_at`,
    [clean, playerId, safeName, now]
  );
  await db.run("UPDATE race_rooms SET host_id = ?, updated_at = ? WHERE code = ?", [
    nextHostId,
    now,
    clean,
  ]);
  return { room: await hydrateRoom({ ...row, host_id: nextHostId }) };
}

export async function setRaceReady(
  code: string,
  playerId: string,
  ready: boolean
): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/ready", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId, ready }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Could not update ready state.", status: res.status };
    }
    return { room: data.room };
  }
  const room = await getRaceRoom(clean);
  if (!room) return { room: null, error: "Race room not found or expired.", status: 404 };
  if (!room.participants[playerId]) {
    return { room: null, error: "Player is not in this room.", status: 404 };
  }
  if (room.status !== "waiting") return { room };

  const db = await getDb();
  const now = Date.now();
  await db
    .run("UPDATE race_participants SET ready = ?, last_seen_at = ? WHERE room_code = ? AND player_id = ?", [
      ready ? 1 : 0,
      now,
      room.code,
      playerId,
    ])
    .catch(() => undefined);

  const refreshed = await getRaceRoom(room.code);
  if (!refreshed) return { room: null };
  const players = Object.values(refreshed.participants);
  if (players.length >= 2 && players.every((p) => Boolean(p.ready))) {
    return startRaceRoom(room.code, room.hostId);
  }
  return { room: refreshed };
}

export async function forfeitRaceParticipant(params: {
  code: string;
  playerId: string;
  progressPct?: number;
  wpm?: number;
  accuracy?: number;
}): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(params.code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/forfeit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: params.playerId,
        progressPct: params.progressPct,
        wpm: params.wpm,
        accuracy: params.accuracy,
      }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Could not end race early.", status: res.status };
    }
    return { room: data.room };
  }
  const room = await getRaceRoom(clean);
  if (!room) return { room: null, error: "Race room not found or expired.", status: 404 };
  const participant = room.participants[params.playerId];
  if (!participant) return { room: null, error: "Player is not in this room.", status: 404 };
  const db = await getDb();
  const now = Date.now();
  if (participant.finishedAt === null) {
    const doneRow = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM race_participants WHERE room_code = ? AND finished_at IS NOT NULL",
      [room.code]
    );
    const place = Number(doneRow?.c ?? 0) + 1;
    const pct = Math.max(0, Math.min(99.9, Number(params.progressPct ?? participant.progressPct ?? 0)));
    const wpm = Math.max(0, Math.min(300, Math.round(Number(params.wpm ?? participant.wpm ?? 0))));
    const acc = Math.max(0, Math.min(100, Math.round(Number(params.accuracy ?? participant.accuracy ?? 100))));
    await db.run(
      `UPDATE race_participants
       SET progress_pct = ?, wpm = ?, accuracy = ?, finished_at = ?, place = ?, last_seen_at = ?
       WHERE room_code = ? AND player_id = ? AND finished_at IS NULL`,
      [pct, wpm, acc, now, place, now, room.code, params.playerId]
    );
  }
  const remainingRow = await db.first<{ c: number }>(
    "SELECT COUNT(*) AS c FROM race_participants WHERE room_code = ? AND finished_at IS NULL",
    [room.code]
  );
  if (Number(remainingRow?.c ?? 0) === 0) {
    await db.run("UPDATE race_rooms SET status = 'finished', updated_at = ? WHERE code = ?", [now, room.code]);
  }
  return { room: await getRaceRoom(room.code) };
}

export async function startRaceRoom(
  code: string,
  playerId: string
): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Could not start race.", status: res.status };
    }
    return { room: data.room };
  }
  const room = await getRaceRoom(code);
  if (!room) return { room: null, error: "Race room not found or expired.", status: 404 };
  if (playerId !== room.hostId) {
    return { room: null, error: "Only the room host can start the race.", status: 403 };
  }

  const db = await getDb();
  const now = Date.now();
  const countdownEndsAt = now + 3000;

  await db.run(
    "UPDATE race_rooms SET status = 'countdown', countdown_ends_at = ?, started_at = NULL, updated_at = ? WHERE code = ?",
    [countdownEndsAt, now, room.code]
  );
  await db.run(
    "UPDATE race_participants SET progress_pct = 0, wpm = 0, accuracy = 100, finished_at = NULL, place = NULL, last_seen_at = ? WHERE room_code = ?",
    [now, room.code]
  );

  return { room: await getRaceRoom(room.code) };
}

export async function updateRaceProgress(params: {
  code: string;
  playerId: string;
  progressPct: number;
  wpm: number;
  accuracy: number;
  finished: boolean;
}): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(params.code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: params.playerId,
        progressPct: params.progressPct,
        wpm: params.wpm,
        accuracy: params.accuracy,
        finished: params.finished,
      }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Could not update progress.", status: res.status };
    }
    return { room: data.room };
  }
  const room = await getRaceRoom(params.code);
  if (!room) return { room: null, error: "Race room not found or expired.", status: 404 };
  const participant = room.participants[params.playerId];
  if (!participant) {
    return { room: null, error: "Player is not in this room.", status: 404 };
  }

  const db = await getDb();
  const now = Date.now();
  const rawPct = Number(params.progressPct);
  const rawWpm = Number(params.wpm);
  const rawAcc = Number(params.accuracy);
  const progressPct = params.finished
    ? 100
    : Math.max(0, Math.min(100, Number.isFinite(rawPct) ? rawPct : 0));
  const wpm = Math.max(0, Math.min(300, Math.round(Number.isFinite(rawWpm) ? rawWpm : 0)));
  const accuracy = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawAcc) ? rawAcc : 100)));

  if (params.finished && participant.finishedAt === null) {
    const doneRow = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM race_participants WHERE room_code = ? AND finished_at IS NOT NULL",
      [room.code]
    );
    const place = Number(doneRow?.c ?? 0) + 1;
    await db.run(
      `UPDATE race_participants
       SET progress_pct = 100, wpm = ?, accuracy = ?, finished_at = ?, place = ?, last_seen_at = ?
       WHERE room_code = ? AND player_id = ? AND finished_at IS NULL`,
      [wpm, accuracy, now, place, now, room.code, params.playerId]
    );

    const remainingRow = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM race_participants WHERE room_code = ? AND finished_at IS NULL",
      [room.code]
    );
    if (Number(remainingRow?.c ?? 0) === 0) {
      await db.run("UPDATE race_rooms SET status = 'finished', updated_at = ? WHERE code = ?", [
        now,
        room.code,
      ]);
    } else {
      await db.run("UPDATE race_rooms SET updated_at = ? WHERE code = ?", [now, room.code]);
    }
  } else {
    await db.run(
      `UPDATE race_participants
       SET progress_pct = ?, wpm = ?, accuracy = ?, last_seen_at = ?
       WHERE room_code = ? AND player_id = ?`,
      [progressPct, wpm, accuracy, now, room.code, params.playerId]
    );
    await db.run("UPDATE race_rooms SET updated_at = ? WHERE code = ?", [now, room.code]);
  }

  return { room: await getRaceRoom(room.code) };
}

export async function rematchRaceRoom(
  code: string,
  playerId: string
): Promise<{ room: RaceRoom | null; error?: string; status?: number }> {
  const clean = normalizeCode(code);
  if (!clean) return { room: null, error: "Race room not found or expired.", status: 404 };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/rematch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId }),
    });
    const data = (await res.json()) as { room?: RaceRoom; error?: string };
    if (!res.ok || !data.room) {
      return { room: null, error: data.error || "Could not start rematch.", status: res.status };
    }
    return { room: data.room };
  }
  const room = await getRaceRoom(code);
  if (!room) return { room: null, error: "Race room not found or expired.", status: 404 };
  if (playerId !== room.hostId) {
    return { room: null, error: "Only the room host can start a rematch.", status: 403 };
  }

  const db = await getDb();
  const now = Date.now();
  const seed = Math.floor(Math.random() * 0xffffffff);
  const next = generateProceduralSnippet({
    language: room.language,
    targetLines: room.lines,
    includeComments: false,
    includeTypes: true,
    seed,
  });

  await db.run(
    `UPDATE race_rooms
     SET seed = ?, snippet = ?, status = 'waiting', countdown_ends_at = NULL, started_at = NULL, updated_at = ?
     WHERE code = ?`,
    [seed, next.code, now, room.code]
  );
  await db.run(
    "UPDATE race_participants SET progress_pct = 0, wpm = 0, accuracy = 100, finished_at = NULL, place = NULL, last_seen_at = ? WHERE room_code = ?",
    [now, room.code]
  );

  return { room: await getRaceRoom(room.code) };
}

export async function leaveRaceRoom(
  code: string,
  playerId: string
): Promise<{ ok: boolean; deleted: boolean }> {
  const clean = normalizeCode(code);
  if (!clean) return { ok: true, deleted: true };
  const stub = await getRaceRoomStub(clean);
  if (stub) {
    const res = await stub.fetch("https://race-do/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId }),
    });
    if (!res.ok) return { ok: false, deleted: false };
    const data = (await res.json()) as { ok?: boolean; deleted?: boolean };
    return { ok: Boolean(data.ok ?? true), deleted: Boolean(data.deleted) };
  }
  const room = await getRaceRoom(clean);
  if (!room) return { ok: true, deleted: true };

  const db = await getDb();
  const now = Date.now();
  await db.run("DELETE FROM race_participants WHERE room_code = ? AND player_id = ?", [
    room.code,
    playerId,
  ]);

  const remaining = await db.all<{ player_id: string; finished_at: number | null }>(
    "SELECT player_id, finished_at FROM race_participants WHERE room_code = ? ORDER BY last_seen_at ASC",
    [room.code]
  );

  if (remaining.length === 0) {
    await db.run("DELETE FROM race_rooms WHERE code = ?", [room.code]);
    return { ok: true, deleted: true };
  }

  const nextHostId = room.hostId === playerId ? String(remaining[0]!.player_id) : room.hostId;
  const allRemainingFinished =
    room.status === "racing" && remaining.every((p) => p.finished_at !== null);
  const nextStatus = allRemainingFinished ? "finished" : room.status;

  await db.run(
    "UPDATE race_rooms SET host_id = ?, status = ?, updated_at = ? WHERE code = ?",
    [nextHostId, nextStatus, now, room.code]
  );

  return { ok: true, deleted: false };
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
