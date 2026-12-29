import handler from "vinext/server/fetch-handler";
import type { RaceWorkerEnv } from "./raceRoomDO";

export { RaceRoomDO } from "./raceRoomDO";

const RACE_WS_RE = /^\/api\/race\/([A-Za-z0-9]{1,12})\/ws$/;
const GUEST_ID_RE = /^guest_[a-zA-Z0-9_-]{6,32}$/;
const SESSION_COOKIE_NAME = "tc_session";
const RACE_GUEST_COOKIE_NAME = "tc_race_guest";

function getCookieValue(cookieHeader: string | null, name: string): string {
  if (!cookieHeader) return "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      return "";
    }
  }
  return "";
}

function bufToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function resolveVerifiedPlayer(
  cookieHeader: string | null,
  env: RaceWorkerEnv
): Promise<{ playerId: string; username: string }> {
  // 1. Authenticated user session cookie (verified against D1)
  const sessionToken = getCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  if (sessionToken && env.DB) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sessionToken));
      const tokenHash = bufToHex(digest);
      const row = await env.DB.prepare(
        `SELECT u.id, u.username
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_banned = 0
         LIMIT 1`
      )
        .bind(tokenHash, new Date().toISOString())
        .first<{ id: string; username: string }>();
      if (row && row.id) {
        return { playerId: String(row.id), username: String(row.username || "racer") };
      }
    } catch {
      // fall through to guest cookie check
    }
  }

  // 2. Signed guest race cookie (HMAC-SHA256)
  const guestRaw = getCookieValue(cookieHeader, RACE_GUEST_COOKIE_NAME);
  if (guestRaw) {
    const dot = guestRaw.lastIndexOf(".");
    if (dot > 0) {
      const guestId = guestRaw.slice(0, dot);
      const sig = guestRaw.slice(dot + 1);
      if (GUEST_ID_RE.test(guestId) && /^[a-f0-9]{64}$/.test(sig)) {
        const secret =
          (env.SESSION_SECRET || "").trim() ||
          "typercodes-dev-race-secret-change-in-production";
        const key = await crypto.subtle.importKey(
          "raw",
          new TextEncoder().encode(`race_guest:${secret}`),
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"]
        );
        const expectedBuf = await crypto.subtle.sign(
          "HMAC",
          key,
          new TextEncoder().encode(guestId)
        );
        if (timingSafeEqualStr(sig, bufToHex(expectedBuf))) {
          return { playerId: guestId, username: "" };
        }
      }
    }
  }

  // Read-only spectator (cannot send mutating WS frames)
  return { playerId: "", username: "" };
}

const worker = {
  async fetch(
    request: Request,
    env: RaceWorkerEnv,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // Serve content-hashed static assets via ASSETS fast-path so valid chunks keep
    // immutable caching while missing chunks return 404 no-store (never cached 1y).
    if (url.pathname.startsWith("/_next/static/")) {
      if (env.ASSETS) {
        const assetRes = await env.ASSETS.fetch(request);
        if (assetRes.ok || assetRes.status === 304) {
          const headers = new Headers(assetRes.headers);
          headers.set("Cache-Control", "public, max-age=31536000, immutable");
          return new Response(assetRes.body, {
            status: assetRes.status,
            statusText: assetRes.statusText,
            headers,
          });
        }
      }
      return new Response("Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }

    const match = RACE_WS_RE.exec(url.pathname);
    if (match && request.headers.get("upgrade")?.toLowerCase() === "websocket") {
      if (!env.RACE_ROOMS) {
        return new Response("Race WebSockets unavailable", { status: 503 });
      }
      const origin = request.headers.get("origin");
      if (!origin || origin !== url.origin) {
        return new Response("Forbidden origin", { status: 403 });
      }
      const cleanCode = match[1]!.toUpperCase();
      const verified = await resolveVerifiedPlayer(request.headers.get("cookie"), env);
      const headers = new Headers(request.headers);
      headers.delete("x-tc-player-id");
      headers.delete("x-tc-username");
      headers.set("x-tc-player-id", verified.playerId);
      headers.set("x-tc-username", verified.username);

      const id = env.RACE_ROOMS.idFromName(cleanCode);
      const stub = env.RACE_ROOMS.get(id);
      return stub.fetch(new Request("https://race-do/ws", { headers }));
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;
