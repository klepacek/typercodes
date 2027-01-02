import { DurableObject } from "cloudflare:workers";
import { generateProceduralSnippet } from "../src/lib/generator";
import type { LanguageId } from "../src/lib/types";

export const MAX_ROOM_PARTICIPANTS = 12;
const ROOM_TTL_MS = 1000 * 60 * 60 * 2; // 2 hours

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
  updatedAt?: number;
  participants: Record<string, RaceParticipant>;
}

interface WsAttachment {
  playerId: string;
  username: string;
}

export interface RaceWorkerEnv {
  ASSETS?: Fetcher;
  RACE_ROOMS?: DurableObjectNamespace<RaceRoomDO>;
  DB?: D1Database;
  SESSION_SECRET?: string;
}

function sanitizeUsername(raw: string, fallback = "racer"): string {
  const cleaned = (raw || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  return cleaned || fallback;
}

function serializeRoomForClient(room: RaceRoom) {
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

export class RaceRoomDO extends DurableObject<RaceWorkerEnv> {
  private room: RaceRoom | null = null;
  private loaded = false;

  constructor(ctx: DurableObjectState, env: RaceWorkerEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);
    });
  }

  private loadRoom(): RaceRoom | null {
    if (this.loaded) {
      if (this.room && Date.now() - (this.room.updatedAt ?? this.room.createdAt) >= ROOM_TTL_MS) {
        this.room = null;
      }
      return this.room;
    }
    this.loaded = true;
    const rows = this.ctx.storage.sql
      .exec<{ json: string; updated_at: number }>("SELECT json, updated_at FROM room_state WHERE id = 1")
      .toArray();
    if (rows.length === 0) {
      this.room = null;
      return null;
    }
    const row = rows[0]!;
    if (Date.now() - row.updated_at >= ROOM_TTL_MS) {
      this.ctx.storage.sql.exec("DELETE FROM room_state WHERE id = 1");
      this.room = null;
      return null;
    }
    try {
      const parsed = JSON.parse(row.json) as RaceRoom;
      parsed.updatedAt = row.updated_at;
      this.room = parsed;
    } catch {
      this.room = null;
    }
    return this.room;
  }

  private async persistRoom(room: RaceRoom): Promise<void> {
    const now = Date.now();
    room.updatedAt = now;
    const json = JSON.stringify(room);
    // Persist to SQLite first, cache in memory second
    this.ctx.storage.sql.exec(
      `INSERT INTO room_state (id, json, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
      json,
      now
    );
    this.room = room;
    this.loaded = true;

    const alarmTarget =
      room.status === "countdown" && room.countdownEndsAt
        ? Math.max(now + 50, room.countdownEndsAt)
        : now + ROOM_TTL_MS;
    await this.ctx.storage.setAlarm(alarmTarget);
  }

  private async clearRoom(): Promise<void> {
    this.room = null;
    this.loaded = true;
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(1000, "room_closed");
      } catch {
        // ignore closed sockets
      }
    }
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private async advanceIfCountdownElapsed(room: RaceRoom): Promise<RaceRoom> {
    const now = Date.now();
    if (room.status === "countdown" && room.countdownEndsAt && now >= room.countdownEndsAt) {
      room.status = "racing";
      room.startedAt = room.countdownEndsAt;
      await this.persistRoom(room);
    }
    return room;
  }

  private broadcastState(room: RaceRoom): void {
    const payload = JSON.stringify({
      type: "state",
      room: serializeRoomForClient(room),
    });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        try {
          ws.close(1011, "send_failed");
        } catch {
          // ignore
        }
      }
    }
  }

  private async applyJoin(
    room: RaceRoom,
    playerId: string,
    username: string
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    const existing = room.participants[playerId];
    if (!existing && Object.keys(room.participants).length >= MAX_ROOM_PARTICIPANTS) {
      return { room, error: "Race room is full (max 12 players).", status: 409 };
    }
    const now = Date.now();
    const safeName = sanitizeUsername(username, "racer");
    if (
      room.hostId === "discord_open" ||
      (room.status === "waiting" && !room.participants[room.hostId])
    ) {
      room.hostId = playerId;
    }
    if (existing) {
      existing.username = safeName;
      existing.lastSeenAt = now;
    } else {
      room.participants[playerId] = {
        id: playerId,
        username: safeName,
        ready: false,
        progressPct: 0,
        wpm: 0,
        accuracy: 100,
        finishedAt: null,
        place: null,
        lastSeenAt: now,
      };
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyStart(
    room: RaceRoom,
    playerId: string
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    if (playerId !== room.hostId) {
      return { room, error: "Only the room host can start the race.", status: 403 };
    }
    const now = Date.now();
    room.status = "countdown";
    room.countdownEndsAt = now + 3000;
    room.startedAt = null;
    for (const p of Object.values(room.participants)) {
      p.ready = false;
      p.progressPct = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.finishedAt = null;
      p.place = null;
      p.lastSeenAt = now;
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyReady(
    room: RaceRoom,
    playerId: string,
    ready: boolean
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    const participant = room.participants[playerId];
    if (!participant) {
      return { room, error: "Player is not in this room.", status: 404 };
    }
    if (room.status !== "waiting") {
      return { room };
    }
    const now = Date.now();
    participant.ready = ready;
    participant.lastSeenAt = now;

    const players = Object.values(room.participants);
    if (players.length >= 2 && players.every((p) => Boolean(p.ready))) {
      room.status = "countdown";
      room.countdownEndsAt = now + 3000;
      room.startedAt = null;
      for (const p of players) {
        p.progressPct = 0;
        p.wpm = 0;
        p.accuracy = 100;
        p.finishedAt = null;
        p.place = null;
      }
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyForfeit(
    room: RaceRoom,
    playerId: string,
    params: { progressPct?: number; wpm?: number; accuracy?: number }
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    await this.advanceIfCountdownElapsed(room);
    const participant = room.participants[playerId];
    if (!participant) {
      return { room, error: "Player is not in this room.", status: 404 };
    }
    const now = Date.now();
    if (participant.finishedAt === null) {
      const doneCount = Object.values(room.participants).filter((p) => p.finishedAt !== null).length;
      if (Number.isFinite(Number(params.progressPct))) {
        participant.progressPct = Math.max(0, Math.min(99.9, Number(params.progressPct)));
      }
      if (Number.isFinite(Number(params.wpm))) {
        participant.wpm = Math.max(0, Math.min(300, Math.round(Number(params.wpm))));
      }
      if (Number.isFinite(Number(params.accuracy))) {
        participant.accuracy = Math.max(0, Math.min(100, Math.round(Number(params.accuracy))));
      }
      participant.finishedAt = now;
      participant.place = doneCount + 1;
      participant.lastSeenAt = now;
    }
    if (Object.values(room.participants).every((p) => p.finishedAt !== null)) {
      room.status = "finished";
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyProgress(
    room: RaceRoom,
    playerId: string,
    params: { progressPct?: number; wpm?: number; accuracy?: number; finished?: boolean }
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    await this.advanceIfCountdownElapsed(room);
    const participant = room.participants[playerId];
    if (!participant) {
      return { room, error: "Player is not in this room.", status: 404 };
    }

    const now = Date.now();
    const rawPct = Number(params.progressPct);
    const rawWpm = Number(params.wpm);
    const rawAcc = Number(params.accuracy);
    const finished = Boolean(params.finished);
    const progressPct = finished
      ? 100
      : Math.max(0, Math.min(100, Number.isFinite(rawPct) ? rawPct : 0));
    const wpm = Math.max(0, Math.min(300, Math.round(Number.isFinite(rawWpm) ? rawWpm : 0)));
    const accuracy = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawAcc) ? rawAcc : 100)));

    participant.wpm = wpm;
    participant.accuracy = accuracy;
    participant.lastSeenAt = now;

    if (finished && participant.finishedAt === null) {
      const doneCount = Object.values(room.participants).filter((p) => p.finishedAt !== null).length;
      participant.progressPct = 100;
      participant.finishedAt = now;
      participant.place = doneCount + 1;

      const allDone = Object.values(room.participants).every((p) => p.finishedAt !== null);
      if (allDone) {
        room.status = "finished";
      }
    } else if (participant.finishedAt === null) {
      participant.progressPct = progressPct;
    }

    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyRematch(
    room: RaceRoom,
    playerId: string
  ): Promise<{ room: RaceRoom; error?: string; status?: number }> {
    if (playerId !== room.hostId) {
      return { room, error: "Only the room host can start a rematch.", status: 403 };
    }
    const now = Date.now();
    const seed = Math.floor(Math.random() * 0xffffffff);
    const next = generateProceduralSnippet({
      language: room.language,
      targetLines: room.lines,
      includeComments: false,
      includeTypes: true,
      seed,
    });
    room.seed = seed;
    room.snippet = next.code;
    room.status = "waiting";
    room.countdownEndsAt = null;
    room.startedAt = null;
    for (const p of Object.values(room.participants)) {
      p.ready = false;
      p.progressPct = 0;
      p.wpm = 0;
      p.accuracy = 100;
      p.finishedAt = null;
      p.place = null;
      p.lastSeenAt = now;
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { room };
  }

  private async applyLeave(room: RaceRoom, playerId: string): Promise<{ deleted: boolean }> {
    if (!room.participants[playerId]) {
      return { deleted: false };
    }
    delete room.participants[playerId];
    const remaining = Object.values(room.participants).sort((a, b) => a.lastSeenAt - b.lastSeenAt);
    if (remaining.length === 0) {
      await this.clearRoom();
      return { deleted: true };
    }
    if (room.hostId === playerId) {
      room.hostId = remaining[0]!.id;
    }
    if (room.status === "racing" && remaining.every((p) => p.finishedAt !== null)) {
      room.status = "finished";
    }
    await this.persistRoom(room);
    this.broadcastState(room);
    return { deleted: false };
  }

  async alarm(): Promise<void> {
    const room = this.loadRoom();
    if (!room) {
      await this.clearRoom();
      return;
    }
    const now = Date.now();
    const updatedAt = room.updatedAt ?? room.createdAt;
    if (now - updatedAt >= ROOM_TTL_MS) {
      await this.clearRoom();
      return;
    }
    if (room.status === "countdown" && room.countdownEndsAt) {
      if (now >= room.countdownEndsAt) {
        room.status = "racing";
        room.startedAt = room.countdownEndsAt;
        await this.persistRoom(room);
        this.broadcastState(room);
        return;
      }
      await this.ctx.storage.setAlarm(Math.max(now + 50, room.countdownEndsAt));
      return;
    }
    await this.ctx.storage.setAlarm(updatedAt + ROOM_TTL_MS);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // WebSocket upgrade (authenticated & origin-checked by worker/index.ts)
    if (path === "/ws" && request.headers.get("upgrade")?.toLowerCase() === "websocket") {
      const playerId = (request.headers.get("x-tc-player-id") || "").trim().slice(0, 64);
      const username = sanitizeUsername(request.headers.get("x-tc-username") || "", "");
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      const attachment: WsAttachment = { playerId, username };
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(attachment);

      const room = this.loadRoom();
      if (room) {
        await this.advanceIfCountdownElapsed(room);
        try {
          server.send(
            JSON.stringify({
              type: "state",
              room: serializeRoomForClient(room),
            })
          );
        } catch {
          // ignore
        }
      } else {
        try {
          server.send(JSON.stringify({ type: "error", error: "Race room not found or expired." }));
        } catch {
          // ignore
        }
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    if (path === "/state" && request.method === "GET") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      await this.advanceIfCountdownElapsed(room);
      return Response.json({ room });
    }

    if (path === "/create" && request.method === "POST") {
      const existing = this.loadRoom();
      if (existing) {
        return Response.json({ error: "Room code already exists." }, { status: 409 });
      }
      const body = (await request.json()) as {
        code: string;
        hostId: string;
        hostUsername: string;
        language: LanguageId;
        lines?: number;
      };
      const now = Date.now();
      const lines = Math.max(6, Math.min(20, Math.floor(body.lines ?? 10)));
      const seed = Math.floor(Math.random() * 0xffffffff);
      const generated = generateProceduralSnippet({
        language: body.language,
        targetLines: lines,
        includeComments: false,
        includeTypes: true,
        seed,
      });
      const isOpenDiscordRoom = body.hostId === "discord_open";
      const safeName = sanitizeUsername(body.hostUsername, "host");
      const room: RaceRoom = {
        code: body.code,
        hostId: body.hostId,
        language: body.language,
        lines,
        seed,
        snippet: generated.code,
        status: "waiting",
        countdownEndsAt: null,
        startedAt: null,
        createdAt: now,
        updatedAt: now,
        participants: isOpenDiscordRoom
          ? {}
          : {
              [body.hostId]: {
                id: body.hostId,
                username: safeName,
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
      await this.persistRoom(room);
      return Response.json({ room }, { status: 201 });
    }

    if (path === "/join" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      await this.advanceIfCountdownElapsed(room);
      const body = (await request.json()) as { playerId: string; username: string };
      const res = await this.applyJoin(room, body.playerId, body.username);
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/start" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      const body = (await request.json()) as { playerId: string };
      const res = await this.applyStart(room, body.playerId);
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/progress" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      const body = (await request.json()) as {
        playerId: string;
        progressPct?: number;
        wpm?: number;
        accuracy?: number;
        finished?: boolean;
      };
      const res = await this.applyProgress(room, body.playerId, body);
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/rematch" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      const body = (await request.json()) as { playerId: string };
      const res = await this.applyRematch(room, body.playerId);
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/ready" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      const body = (await request.json()) as { playerId: string; ready?: boolean };
      const res = await this.applyReady(room, body.playerId, Boolean(body.ready));
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/forfeit" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ error: "Race room not found or expired." }, { status: 404 });
      }
      const body = (await request.json()) as {
        playerId: string;
        progressPct?: number;
        wpm?: number;
        accuracy?: number;
      };
      const res = await this.applyForfeit(room, body.playerId, body);
      if (res.error) {
        return Response.json({ error: res.error }, { status: res.status || 400 });
      }
      return Response.json({ room: res.room });
    }

    if (path === "/leave" && request.method === "POST") {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ ok: true, deleted: true });
      }
      const body = (await request.json()) as { playerId: string };
      const res = await this.applyLeave(room, body.playerId);
      return Response.json({ ok: true, deleted: res.deleted });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string") return;
    let msg: {
      type?: string;
      ready?: boolean;
      progressPct?: number;
      wpm?: number;
      accuracy?: number;
      finished?: boolean;
    };
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }

    if (msg.type === "ping") {
      try {
        ws.send(JSON.stringify({ type: "pong", serverNow: Date.now() }));
      } catch {
        // ignore
      }
      return;
    }

    const attachment = (ws.deserializeAttachment() as WsAttachment | null) ?? {
      playerId: "",
      username: "",
    };
    if (!attachment.playerId) {
      try {
        ws.send(JSON.stringify({ type: "error", error: "Unauthorized" }));
      } catch {
        // ignore
      }
      return;
    }

    const room = this.loadRoom();
    if (!room) {
      try {
        ws.send(JSON.stringify({ type: "error", error: "Race room not found or expired." }));
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === "progress") {
      await this.applyProgress(room, attachment.playerId, msg);
      return;
    }
    if (msg.type === "ready") {
      await this.applyReady(room, attachment.playerId, Boolean(msg.ready));
      return;
    }
    if (msg.type === "forfeit") {
      await this.applyForfeit(room, attachment.playerId, msg);
      return;
    }
    if (msg.type === "start") {
      await this.applyStart(room, attachment.playerId);
      return;
    }
    if (msg.type === "rematch") {
      await this.applyRematch(room, attachment.playerId);
      return;
    }
    if (msg.type === "leave") {
      await this.applyLeave(room, attachment.playerId);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // ignore
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, "socket_error");
    } catch {
      // ignore
    }
  }
}
