import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit, getClientIp } from "@/lib/auth/rateLimit";

const VALID_TYPES = new Set(["user", "result", "snippet"]);

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const targetType = typeof body.targetType === "string" && VALID_TYPES.has(body.targetType)
    ? (body.targetType as "user" | "result" | "snippet")
    : null;
  if (!targetType) {
    return NextResponse.json({ error: "Invalid report targetType." }, { status: 400 });
  }

  const user = await getCurrentUser();
  const ip = getClientIp(req);
  const rlKey = user ? `reports_user:${user.id}` : `reports_guest:${ip}`;
  const rl = await checkPersistentRateLimit(rlKey, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Report rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 120) : "";
  if (reason.length < 3) {
    return NextResponse.json({ error: "Please select or enter a report reason." }, { status: 400 });
  }

  const targetId = typeof body.targetId === "string" ? body.targetId.trim().slice(0, 120) : "";
  const targetUsername =
    typeof body.targetUsername === "string" ? body.targetUsername.trim().slice(0, 40) : "";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 500) : "";

  let metadataJson = "{}";
  if (body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)) {
    try {
      const raw = JSON.stringify(body.metadata);
      if (raw.length <= 2400) {
        metadataJson = raw;
      }
    } catch {
      metadataJson = "{}";
    }
  }

  const db = await getDb();
  const id = newId();
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO reports
     (id, reporter_user_id, target_type, target_id, target_username, reason, details, metadata_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
    [id, user?.id ?? null, targetType, targetId, targetUsername, reason, details, metadataJson, now]
  );

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
