import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEnvVar } from "@/lib/env";
import { newId, sha256 } from "@/lib/auth/crypto";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rateLimit";
import { isValidLanguage } from "@/lib/languages";

const VALID_EVENTS = new Set(["page_view", "test_start", "test_complete"]);
const VALID_MODES = new Set(["time", "lines", "snippet", "github", "daily", "zen", "custom"]);
const VALID_SOURCES = new Set(["procedural", "github", "custom"]);
const BOT_UA_RE = /bot|crawl|spider|slurp|bingpreview|lighthouse|pingdom|uptime|headlesschrome|monitor/i;

function parseDevice(ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return "mobile";
  return "desktop";
}

function parseBrowser(ua: string): string {
  if (/edg\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/firefox\//i.test(ua)) return "Firefox";
  if (/chrome\/|crios\//i.test(ua)) return "Chrome";
  if (/safari\//i.test(ua)) return "Safari";
  return "Other";
}

function parseReferrerHost(raw: string, reqHost: string): string {
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const selfHost = reqHost.toLowerCase().split(":")[0]!.replace(/^www\./, "");
    if (!host || host === selfHost || host === "typer.codes" || host === "localhost" || host === "127.0.0.1") {
      return "";
    }
    return host.slice(0, 80);
  } catch {
    return "";
  }
}

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ua = req.headers.get("user-agent") || "";
  if (BOT_UA_RE.test(ua)) {
    return NextResponse.json({ ok: true, skipped: "bot" });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`analytics:${ip}`, 120, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let body: {
    eventType?: string;
    path?: string;
    referrer?: string;
    language?: string;
    mode?: string;
    source?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const eventType = typeof body.eventType === "string" ? body.eventType : "";
  if (!VALID_EVENTS.has(eventType)) {
    return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
  }

  const rawPath = typeof body.path === "string" && body.path.startsWith("/") ? body.path : "/";
  const path = rawPath.split("?")[0]!.slice(0, 100) || "/";
  if (path.startsWith("/admin")) {
    return NextResponse.json({ ok: true, skipped: "admin" });
  }

  const reqHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const referrerHost = parseReferrerHost(typeof body.referrer === "string" ? body.referrer : "", reqHost);
  const language = typeof body.language === "string" && isValidLanguage(body.language) ? body.language : "";
  const mode = typeof body.mode === "string" && VALID_MODES.has(body.mode) ? body.mode : "";
  const source = typeof body.source === "string" && VALID_SOURCES.has(body.source) ? body.source : "";
  const device = parseDevice(ua);
  const browser = parseBrowser(ua);
  const rawCountry = (req.headers.get("cf-ipcountry") || "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== "XX" && rawCountry !== "T1" ? rawCountry : "";

  try {
    const today = new Date().toISOString().slice(0, 10);
    const salt = (await getEnvVar("SESSION_SECRET")) || "typercodes-analytics";
    const fullHash = await sha256(`${today}:${ip}:${ua.slice(0, 120)}:${salt}`);
    const visitorHash = fullHash.slice(0, 16);

    const [db, user] = await Promise.all([getDb(), getCurrentUser().catch(() => null)]);
    await db.run(
      `INSERT INTO analytics_events
       (id, event_type, visitor_hash, user_id, path, referrer_host, language, mode, source, device, browser, country, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        eventType,
        visitorHash,
        user ? user.id : null,
        path,
        referrerHost,
        language,
        mode,
        source,
        device,
        browser,
        country,
        new Date().toISOString(),
      ]
    );
  } catch (err) {
    console.error("[api/analytics/event] insert failed:", err);
  }

  return NextResponse.json({ ok: true });
}
