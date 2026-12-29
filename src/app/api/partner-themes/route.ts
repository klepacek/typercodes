import { NextResponse } from "next/server";
import { getDb, plainAll } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { requireUser } from "@/lib/auth/session";
import { isLightHex } from "@/lib/themes";
import {
  isValidPartnerSlug,
  MAX_THEMES_PER_PARTNER,
  normalizePartnerSlug,
  parseFlaggedTokens,
  PARTNER_THEME_DEFAULT_COLORS,
  sanitizePartnerColors,
  sanitizePartnerUrl,
} from "@/lib/partnerThemes";
import type { PartnerThemeDTO, PartnerThemeStatus } from "@/lib/types";

function mapPartnerThemeRow(row: Record<string, unknown>): PartnerThemeDTO {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    creatorUserId: String(row.creator_user_id),
    creatorUsername: row.creator_username ? String(row.creator_username) : undefined,
    creatorLabel: String(row.creator_label ?? ""),
    creatorUrl: sanitizePartnerUrl(row.creator_url),
    description: String(row.description ?? ""),
    isLight: Boolean(row.is_light),
    colors: sanitizePartnerColors(row.colors_json),
    status: String(row.status) as PartnerThemeStatus,
    version: Math.max(1, Number(row.version ?? 1)),
    reviewNotes: String(row.review_notes ?? ""),
    requestedTokens: parseFlaggedTokens(row.requested_tokens_json),
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewedByUsername: row.reviewed_by_username ? String(row.reviewed_by_username) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "admin";
  const isPartner = Boolean(auth.user.isPartner);
  if (!isPartner && !isAdmin) {
    return NextResponse.json({ isPartner: false, isAdmin: false, themes: [] });
  }

  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    `SELECT t.*, u.username AS creator_username, r.username AS reviewed_by_username
     FROM partner_themes t
     LEFT JOIN users u ON u.id = t.creator_user_id
     LEFT JOIN users r ON r.id = t.reviewed_by
     WHERE t.creator_user_id = ?
     ORDER BY t.updated_at DESC`,
    [auth.user.id]
  );

  return NextResponse.json({
    isPartner,
    isAdmin,
    maxThemes: isAdmin ? 50 : MAX_THEMES_PER_PARTNER,
    themes: plainAll<Record<string, unknown>>(rows).map(mapPartnerThemeRow),
  });
}

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "admin";
  const isPartner = Boolean(auth.user.isPartner);
  if (!isPartner && !isAdmin) {
    return NextResponse.json(
      { error: "Partner access is required to create themes." },
      { status: 403 }
    );
  }

  let body: {
    name?: string;
    slug?: string;
    creatorLabel?: string;
    creatorUrl?: string;
    description?: string;
    colors?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
  if (name.length < 2) {
    return NextResponse.json(
      { error: "Theme name must be at least 2 characters." },
      { status: 400 }
    );
  }

  const slug = normalizePartnerSlug(body.slug || name);
  if (!isValidPartnerSlug(slug)) {
    return NextResponse.json(
      { error: "Slug must be 2-40 lowercase letters, numbers, or hyphens." },
      { status: 400 }
    );
  }

  const db = await getDb();
  if (!isAdmin) {
    const countRow = await db.first<{ c: number }>(
      "SELECT COUNT(*) AS c FROM partner_themes WHERE creator_user_id = ? AND status != 'archived'",
      [auth.user.id]
    );
    if (Number(countRow?.c ?? 0) >= MAX_THEMES_PER_PARTNER) {
      return NextResponse.json(
        { error: `You can have up to ${MAX_THEMES_PER_PARTNER} active partner themes.` },
        { status: 400 }
      );
    }
  }

  const conflict = await db.first<{ id: string }>(
    "SELECT id FROM partner_themes WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (conflict) {
    return NextResponse.json(
      { error: "That theme slug is already in use." },
      { status: 409 }
    );
  }

  const creatorLabel =
    typeof body.creatorLabel === "string" && body.creatorLabel.trim()
      ? body.creatorLabel.trim().slice(0, 40)
      : auth.user.username;
  const rawUrl = typeof body.creatorUrl === "string" ? body.creatorUrl.trim() : "";
  const creatorUrl = sanitizePartnerUrl(rawUrl);
  if (rawUrl && !creatorUrl) {
    return NextResponse.json(
      { error: "Creator URL must start with https://" },
      { status: 400 }
    );
  }
  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 160) : "";
  const colors = sanitizePartnerColors(body.colors, PARTNER_THEME_DEFAULT_COLORS);
  const isLight = isLightHex(colors.bg) ? 1 : 0;

  const id = newId();
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO partner_themes
     (id, slug, name, creator_user_id, creator_label, creator_url, description, is_light, colors_json, status, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)`,
    [
      id,
      slug,
      name,
      auth.user.id,
      creatorLabel,
      creatorUrl,
      description,
      isLight,
      JSON.stringify(colors),
      now,
      now,
    ]
  );

  await db.run(
    `INSERT INTO partner_theme_reviews
     (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
     VALUES (?, ?, ?, ?, 'created', ?, '[]', ?)`,
    [newId(), id, auth.user.id, isAdmin ? "admin" : "partner", "Created draft theme", now]
  );

  const created = await db.first<Record<string, unknown>>(
    `SELECT t.*, u.username AS creator_username
     FROM partner_themes t
     LEFT JOIN users u ON u.id = t.creator_user_id
     WHERE t.id = ?`,
    [id]
  );

  return NextResponse.json(
    { theme: created ? mapPartnerThemeRow(created) : null },
    { status: 201 }
  );
}
