import { NextResponse } from "next/server";
import { getDb, invalidateAnnouncementsCache, rowToAnnouncement } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import type { AnnouncementCategory, AnnouncementPlacement, AnnouncementVariant } from "@/lib/types";

const VALID_PLACEMENTS = new Set<AnnouncementPlacement>(["banner", "inbox", "both"]);
const VALID_VARIANTS = new Set<AnnouncementVariant>(["accent", "info", "warning", "release"]);
const VALID_CATEGORIES = new Set<AnnouncementCategory>(["inbox", "announcement", "notification"]);

function cleanLinkUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM announcements ORDER BY priority DESC, created_at DESC"
  );
  return NextResponse.json({ announcements: rows.map(rowToAnnouncement) });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 600) : "";
  if (!title || !message) {
    return NextResponse.json({ error: "Title and message are required." }, { status: 400 });
  }

  const linkText = typeof body.linkText === "string" && body.linkText.trim() ? body.linkText.trim().slice(0, 60) : null;
  const linkUrl = cleanLinkUrl(body.linkUrl);
  const placement = VALID_PLACEMENTS.has(body.placement as AnnouncementPlacement)
    ? (body.placement as AnnouncementPlacement)
    : "both";
  const variant = VALID_VARIANTS.has(body.variant as AnnouncementVariant)
    ? (body.variant as AnnouncementVariant)
    : "accent";
  const category = VALID_CATEGORIES.has(body.category as AnnouncementCategory)
    ? (body.category as AnnouncementCategory)
    : "announcement";
  const tag = typeof body.tag === "string" ? body.tag.trim().slice(0, 24) : "";
  const isActive = body.isActive !== false ? 1 : 0;
  const dismissible = body.dismissible !== false ? 1 : 0;
  const priority = Number.isFinite(Number(body.priority)) ? Math.floor(Number(body.priority)) : 0;
  const startsAt = typeof body.startsAt === "string" && body.startsAt.trim() ? body.startsAt.trim() : null;
  const endsAt = typeof body.endsAt === "string" && body.endsAt.trim() ? body.endsAt.trim() : null;

  const id = newId();
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `INSERT INTO announcements
     (id, title, message, link_text, link_url, placement, variant, category, tag, is_active, dismissible, priority, starts_at, ends_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, title, message, linkText, linkUrl, placement, variant, category, tag, isActive, dismissible, priority, startsAt, endsAt, auth.user.id, now, now]
  );

  invalidateAnnouncementsCache();
  await logAdminAction(auth.user.id, "announcement.create", "announcement", id, { title, placement, variant, category, tag });
  const row = await db.first<Record<string, unknown>>("SELECT * FROM announcements WHERE id = ?", [id]);
  return NextResponse.json({ announcement: rowToAnnouncement(row!) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Announcement id is required." }, { status: 400 });

  const db = await getDb();
  const existing = await db.first<Record<string, unknown>>("SELECT * FROM announcements WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Announcement not found." }, { status: 404 });

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : String(existing.title);
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 600) : String(existing.message);
  const linkText =
    body.linkText === null ? null :
    typeof body.linkText === "string" ? (body.linkText.trim().slice(0, 60) || null) :
    (existing.link_text as string | null);
  const linkUrl =
    body.linkUrl === null ? null :
    typeof body.linkUrl === "string" ? cleanLinkUrl(body.linkUrl) :
    (existing.link_url as string | null);
  const placement = VALID_PLACEMENTS.has(body.placement as AnnouncementPlacement)
    ? (body.placement as AnnouncementPlacement)
    : (existing.placement as AnnouncementPlacement);
  const variant = VALID_VARIANTS.has(body.variant as AnnouncementVariant)
    ? (body.variant as AnnouncementVariant)
    : (existing.variant as AnnouncementVariant);
  const category = VALID_CATEGORIES.has(body.category as AnnouncementCategory)
    ? (body.category as AnnouncementCategory)
    : (String(existing.category || "announcement") as AnnouncementCategory);
  const tag =
    typeof body.tag === "string" ? body.tag.trim().slice(0, 24) : String(existing.tag ?? "");
  const isActive = typeof body.isActive === "boolean" ? (body.isActive ? 1 : 0) : Number(existing.is_active);
  const dismissible = typeof body.dismissible === "boolean" ? (body.dismissible ? 1 : 0) : Number(existing.dismissible);
  const priority = body.priority !== undefined && Number.isFinite(Number(body.priority))
    ? Math.floor(Number(body.priority))
    : Number(existing.priority);
  const startsAt = body.startsAt === null ? null : typeof body.startsAt === "string" ? (body.startsAt.trim() || null) : (existing.starts_at as string | null);
  const endsAt = body.endsAt === null ? null : typeof body.endsAt === "string" ? (body.endsAt.trim() || null) : (existing.ends_at as string | null);

  const now = new Date().toISOString();
  await db.run(
    `UPDATE announcements
     SET title = ?, message = ?, link_text = ?, link_url = ?, placement = ?, variant = ?,
         category = ?, tag = ?, is_active = ?, dismissible = ?, priority = ?, starts_at = ?, ends_at = ?, updated_at = ?
     WHERE id = ?`,
    [title, message, linkText, linkUrl, placement, variant, category, tag, isActive, dismissible, priority, startsAt, endsAt, now, id]
  );

  invalidateAnnouncementsCache();
  await logAdminAction(auth.user.id, "announcement.update", "announcement", id, { title, isActive: Boolean(isActive) });
  const row = await db.first<Record<string, unknown>>("SELECT * FROM announcements WHERE id = ?", [id]);
  return NextResponse.json({ announcement: rowToAnnouncement(row!) });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Announcement id is required." }, { status: 400 });

  const db = await getDb();
  const res = await db.run("DELETE FROM announcements WHERE id = ?", [id]);
  if (res.changes === 0) return NextResponse.json({ error: "Announcement not found." }, { status: 404 });

  invalidateAnnouncementsCache();
  await logAdminAction(auth.user.id, "announcement.delete", "announcement", id, {});
  return NextResponse.json({ ok: true });
}
