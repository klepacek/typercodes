import { NextResponse } from "next/server";
import { getDb, invalidatePartnerThemeCache, plainAll } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { requireUser } from "@/lib/auth/session";
import { createUserNotification } from "@/lib/notifications";
import { isLightHex } from "@/lib/themes";
import {
  auditThemeContrast,
  canPartnerEditStatus,
  isValidPartnerSlug,
  normalizePartnerSlug,
  parseFlaggedTokens,
  sanitizePartnerColors,
  sanitizePartnerUrl,
} from "@/lib/partnerThemes";
import type {
  PartnerThemeDTO,
  PartnerThemeReviewAction,
  PartnerThemeReviewDTO,
  PartnerThemeStatus,
} from "@/lib/types";

function mapTheme(row: Record<string, unknown>): PartnerThemeDTO {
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

function mapReview(row: Record<string, unknown>): PartnerThemeReviewDTO {
  return {
    id: String(row.id),
    themeId: String(row.theme_id),
    authorId: row.author_id ? String(row.author_id) : null,
    authorUsername: row.author_username ? String(row.author_username) : null,
    authorRole: row.author_role === "admin" ? "admin" : "partner",
    action: String(row.action) as PartnerThemeReviewAction,
    message: String(row.message ?? ""),
    flaggedTokens: parseFlaggedTokens(row.flagged_tokens_json),
    createdAt: String(row.created_at),
  };
}

async function fetchThemeWithReviews(themeId: string) {
  const db = await getDb();
  const themeRow = await db.first<Record<string, unknown>>(
    `SELECT t.*, u.username AS creator_username, r.username AS reviewed_by_username
     FROM partner_themes t
     LEFT JOIN users u ON u.id = t.creator_user_id
     LEFT JOIN users r ON r.id = t.reviewed_by
     WHERE t.id = ?`,
    [themeId]
  );
  if (!themeRow) return null;
  const reviewRows = await db.all<Record<string, unknown>>(
    `SELECT rv.*, u.username AS author_username
     FROM partner_theme_reviews rv
     LEFT JOIN users u ON u.id = rv.author_id
     WHERE rv.theme_id = ?
     ORDER BY rv.created_at ASC`,
    [themeId]
  );
  return {
    themeRow,
    theme: mapTheme(themeRow),
    reviews: plainAll<Record<string, unknown>>(reviewRows).map(mapReview),
  };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const data = await fetchThemeWithReviews(id);
  if (!data) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }
  const isAdmin = auth.user.role === "admin";
  if (!isAdmin && data.theme.creatorUserId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ theme: data.theme, reviews: data.reviews });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await fetchThemeWithReviews(id);
  if (!existing) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }

  const isAdmin = auth.user.role === "admin";
  const isOwner = existing.theme.creatorUserId === auth.user.id;
  if (!isAdmin && (!isOwner || !auth.user.isPartner)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    action?: "save" | "submit" | "withdraw" | "comment";
    name?: string;
    slug?: string;
    creatorLabel?: string;
    creatorUrl?: string;
    description?: string;
    colors?: unknown;
    message?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const action = body.action || "save";
  const db = await getDb();
  const now = new Date().toISOString();
  const current = existing.theme;

  if (action === "comment") {
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 800) : "";
    if (!message) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, ?, 'comment', ?, '[]', ?)`,
      [newId(), id, auth.user.id, isAdmin ? "admin" : "partner", message, now]
    );
    await db.run("UPDATE partner_themes SET updated_at = ? WHERE id = ?", [now, id]);
    const refreshed = await fetchThemeWithReviews(id);
    return NextResponse.json({ theme: refreshed?.theme, reviews: refreshed?.reviews });
  }

  if (action === "withdraw") {
    if (current.status !== "submitted") {
      return NextResponse.json(
        { error: "Only submitted themes can be withdrawn." },
        { status: 400 }
      );
    }
    await db.run(
      "UPDATE partner_themes SET status = 'draft', updated_at = ? WHERE id = ?",
      [now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, ?, 'withdrawn', ?, '[]', ?)`,
      [newId(), id, auth.user.id, isAdmin ? "admin" : "partner", "Withdrawn back to draft", now]
    );
    const refreshed = await fetchThemeWithReviews(id);
    return NextResponse.json({ theme: refreshed?.theme, reviews: refreshed?.reviews });
  }

  if (!canPartnerEditStatus(current.status) && !isAdmin) {
    return NextResponse.json(
      { error: "Withdraw or request changes before editing this theme." },
      { status: 400 }
    );
  }

  const nextName =
    typeof body.name === "string" ? body.name.trim().slice(0, 40) : current.name;
  if (nextName.length < 2) {
    return NextResponse.json(
      { error: "Theme name must be at least 2 characters." },
      { status: 400 }
    );
  }

  const nextSlug =
    typeof body.slug === "string" ? normalizePartnerSlug(body.slug) : current.slug;
  if (!isValidPartnerSlug(nextSlug)) {
    return NextResponse.json(
      { error: "Slug must be 2-40 lowercase letters, numbers, or hyphens." },
      { status: 400 }
    );
  }
  if (nextSlug !== current.slug) {
    const conflict = await db.first<{ id: string }>(
      "SELECT id FROM partner_themes WHERE slug = ? AND id != ? LIMIT 1",
      [nextSlug, id]
    );
    if (conflict) {
      return NextResponse.json({ error: "That theme slug is already in use." }, { status: 409 });
    }
  }

  const nextCreatorLabel =
    typeof body.creatorLabel === "string"
      ? body.creatorLabel.trim().slice(0, 40)
      : current.creatorLabel;
  let nextCreatorUrl = current.creatorUrl;
  if (typeof body.creatorUrl === "string") {
    const trimmedUrl = body.creatorUrl.trim();
    if (!trimmedUrl) {
      nextCreatorUrl = "";
    } else {
      const sanitized = sanitizePartnerUrl(trimmedUrl);
      if (!sanitized) {
        return NextResponse.json(
          { error: "Creator URL must start with https://" },
          { status: 400 }
        );
      }
      nextCreatorUrl = sanitized;
    }
  }
  const nextDescription =
    typeof body.description === "string"
      ? body.description.trim().slice(0, 160)
      : current.description;
  const nextColors =
    body.colors !== undefined
      ? sanitizePartnerColors(body.colors, current.colors)
      : current.colors;
  const nextIsLight = isLightHex(nextColors.bg) ? 1 : 0;

  if (action === "submit") {
    if (!canPartnerEditStatus(current.status)) {
      return NextResponse.json(
        { error: "Only draft or changes-requested themes can be submitted." },
        { status: 400 }
      );
    }
    const audit = auditThemeContrast(nextColors);
    if (audit.fails > 0) {
      const failingLabels = audit.checks
        .filter((c) => c.level === "fail")
        .map((c) => `${c.label} (${c.ratio}:1)`)
        .join(", ");
      return NextResponse.json(
        { error: `Fix low-contrast colors before submitting: ${failingLabels}.` },
        { status: 400 }
      );
    }
    const nextVersion =
      current.status === "changes_requested" ? current.version + 1 : current.version;
    const note = typeof body.message === "string" ? body.message.trim().slice(0, 600) : "";

    await db.run(
      `UPDATE partner_themes
       SET name = ?, slug = ?, creator_label = ?, creator_url = ?, description = ?,
           is_light = ?, colors_json = ?, status = 'submitted', version = ?,
           submitted_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        nextName,
        nextSlug,
        nextCreatorLabel,
        nextCreatorUrl,
        nextDescription,
        nextIsLight,
        JSON.stringify(nextColors),
        nextVersion,
        now,
        now,
        id,
      ]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, ?, 'submitted', ?, '[]', ?)`,
      [
        newId(),
        id,
        auth.user.id,
        isAdmin ? "admin" : "partner",
        note || `Submitted v${nextVersion} for review`,
        now,
      ]
    );

    const admins = await db.all<{ id: string }>("SELECT id FROM users WHERE role = 'admin' AND is_banned = 0");
    for (const adm of admins) {
      if (adm.id === auth.user.id) continue;
      await createUserNotification({
        userId: adm.id,
        category: "inbox",
        tag: "partner",
        title: `theme submitted: ${nextName}`,
        message: `${auth.user.username} submitted v${nextVersion} of "${nextName}" for review.`,
        linkText: "review theme",
        linkUrl: "/admin?tab=partner-themes",
      }).catch(() => undefined);
    }

    const refreshed = await fetchThemeWithReviews(id);
    return NextResponse.json({ theme: refreshed?.theme, reviews: refreshed?.reviews });
  }

  await db.run(
    `UPDATE partner_themes
     SET name = ?, slug = ?, creator_label = ?, creator_url = ?, description = ?,
         is_light = ?, colors_json = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextName,
      nextSlug,
      nextCreatorLabel,
      nextCreatorUrl,
      nextDescription,
      nextIsLight,
      JSON.stringify(nextColors),
      now,
      id,
    ]
  );
  if (current.status === "published") {
    invalidatePartnerThemeCache();
  }
  const refreshed = await fetchThemeWithReviews(id);
  return NextResponse.json({ theme: refreshed?.theme, reviews: refreshed?.reviews });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = await getDb();
  const row = await db.first<{ id: string; creator_user_id: string; status: string }>(
    "SELECT id, creator_user_id, status FROM partner_themes WHERE id = ?",
    [id]
  );
  if (!row) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }
  const isAdmin = auth.user.role === "admin";
  if (!isAdmin && row.creator_user_id !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isAdmin && row.status === "published") {
    return NextResponse.json(
      { error: "Ask an admin to unpublish a live theme before deleting it." },
      { status: 400 }
    );
  }
  await db.run("DELETE FROM partner_themes WHERE id = ?", [id]);
  if (row.status === "published") {
    invalidatePartnerThemeCache();
  }
  return NextResponse.json({ ok: true });
}
