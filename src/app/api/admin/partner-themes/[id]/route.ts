import { NextResponse } from "next/server";
import { getDb, invalidatePartnerThemeCache, plainAll } from "@/lib/db";
import { newId } from "@/lib/auth/crypto";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { createUserNotification } from "@/lib/notifications";
import { isLightHex } from "@/lib/themes";
import {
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

async function fetchFull(themeId: string) {
  const db = await getDb();
  const row = await db.first<Record<string, unknown>>(
    `SELECT t.*, u.username AS creator_username, r.username AS reviewed_by_username
     FROM partner_themes t
     LEFT JOIN users u ON u.id = t.creator_user_id
     LEFT JOIN users r ON r.id = t.reviewed_by
     WHERE t.id = ?`,
    [themeId]
  );
  if (!row) return null;
  const reviewRows = await db.all<Record<string, unknown>>(
    `SELECT rv.*, u.username AS author_username
     FROM partner_theme_reviews rv
     LEFT JOIN users u ON u.id = rv.author_id
     WHERE rv.theme_id = ?
     ORDER BY rv.created_at ASC`,
    [themeId]
  );
  return {
    theme: mapTheme(row),
    reviews: plainAll<Record<string, unknown>>(reviewRows).map(mapReview),
  };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const data = await fetchFull(id);
  if (!data) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await fetchFull(id);
  if (!existing) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }

  let body: {
    action?:
      | "request_changes"
      | "approve"
      | "publish"
      | "unpublish"
      | "archive"
      | "edit"
      | "comment";
    message?: string;
    flaggedTokens?: unknown;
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

  const action = body.action || "comment";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 800) : "";
  const flaggedTokens = parseFlaggedTokens(body.flaggedTokens);
  const db = await getDb();
  const now = new Date().toISOString();
  const current = existing.theme;

  if (action === "comment") {
    if (!message) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'comment', ?, ?, ?)`,
      [newId(), id, auth.user.id, message, JSON.stringify(flaggedTokens), now]
    );
    await db.run("UPDATE partner_themes SET updated_at = ? WHERE id = ?", [now, id]);
    if (current.creatorUserId !== auth.user.id) {
      await createUserNotification({
        userId: current.creatorUserId,
        category: "inbox",
        tag: "partner",
        title: `feedback on ${current.name}`,
        message,
        linkText: "open studio",
        linkUrl: "/theme-studio",
      }).catch(() => undefined);
    }
  } else if (action === "request_changes") {
    if (!message && flaggedTokens.length === 0) {
      return NextResponse.json(
        { error: "Add a review note or flag at least one color token." },
        { status: 400 }
      );
    }
    await db.run(
      `UPDATE partner_themes
       SET status = 'changes_requested', review_notes = ?, requested_tokens_json = ?,
           reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`,
      [message, JSON.stringify(flaggedTokens), auth.user.id, now, now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'changes_requested', ?, ?, ?)`,
      [
        newId(),
        id,
        auth.user.id,
        message || `Requested changes on: ${flaggedTokens.join(", ")}`,
        JSON.stringify(flaggedTokens),
        now,
      ]
    );
    invalidatePartnerThemeCache();
    await createUserNotification({
      userId: current.creatorUserId,
      category: "inbox",
      tag: "partner",
      title: `changes requested: ${current.name}`,
      message: message || `Please adjust: ${flaggedTokens.join(", ")}`,
      linkText: "revise theme",
      linkUrl: "/theme-studio",
    }).catch(() => undefined);
    await logAdminAction(auth.user.id, "partner_theme.request_changes", "partner_theme", id, {
      slug: current.slug,
      flaggedTokens,
    });
  } else if (action === "approve") {
    await db.run(
      `UPDATE partner_themes
       SET status = 'approved', review_notes = ?, requested_tokens_json = '[]',
           reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`,
      [message, auth.user.id, now, now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'approved', ?, '[]', ?)`,
      [newId(), id, auth.user.id, message || "Approved for publishing", now]
    );
    await createUserNotification({
      userId: current.creatorUserId,
      category: "inbox",
      tag: "partner",
      title: `theme approved: ${current.name}`,
      message: message || `Your theme "${current.name}" passed review and is approved.`,
      linkText: "open studio",
      linkUrl: "/theme-studio",
    }).catch(() => undefined);
    await logAdminAction(auth.user.id, "partner_theme.approve", "partner_theme", id, {
      slug: current.slug,
    });
  } else if (action === "publish") {
    await db.run(
      `UPDATE partner_themes
       SET status = 'published', review_notes = ?, requested_tokens_json = '[]',
           reviewed_by = ?, reviewed_at = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
      [message, auth.user.id, now, now, now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'published', ?, '[]', ?)`,
      [newId(), id, auth.user.id, message || "Published live on typer.codes", now]
    );
    invalidatePartnerThemeCache();
    await createUserNotification({
      userId: current.creatorUserId,
      category: "inbox",
      tag: "partner",
      title: `theme published: ${current.name}`,
      message: message || `Your theme "${current.name}" is now live in Settings and Command Palette.`,
      linkText: "view themes",
      linkUrl: "/settings#theme",
    }).catch(() => undefined);
    await logAdminAction(auth.user.id, "partner_theme.publish", "partner_theme", id, {
      slug: current.slug,
    });
  } else if (action === "unpublish") {
    await db.run(
      `UPDATE partner_themes
       SET status = 'approved', published_at = NULL, updated_at = ?
       WHERE id = ?`,
      [now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'unpublished', ?, '[]', ?)`,
      [newId(), id, auth.user.id, message || "Unpublished from site selector", now]
    );
    invalidatePartnerThemeCache();
    await logAdminAction(auth.user.id, "partner_theme.unpublish", "partner_theme", id, {
      slug: current.slug,
    });
  } else if (action === "archive") {
    await db.run(
      `UPDATE partner_themes SET status = 'archived', published_at = NULL, updated_at = ? WHERE id = ?`,
      [now, id]
    );
    await db.run(
      `INSERT INTO partner_theme_reviews
       (id, theme_id, author_id, author_role, action, message, flagged_tokens_json, created_at)
       VALUES (?, ?, ?, 'admin', 'archived', ?, '[]', ?)`,
      [newId(), id, auth.user.id, message || "Archived by admin", now]
    );
    invalidatePartnerThemeCache();
    await logAdminAction(auth.user.id, "partner_theme.archive", "partner_theme", id, {
      slug: current.slug,
    });
  } else if (action === "edit") {
    const nextName =
      typeof body.name === "string" ? body.name.trim().slice(0, 40) : current.name;
    if (nextName.length < 2) {
      return NextResponse.json({ error: "Theme name must be at least 2 characters." }, { status: 400 });
    }
    const nextSlug =
      typeof body.slug === "string" ? normalizePartnerSlug(body.slug) : current.slug;
    if (!isValidPartnerSlug(nextSlug)) {
      return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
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
    const nextCreatorUrl =
      typeof body.creatorUrl === "string"
        ? body.creatorUrl.trim()
          ? sanitizePartnerUrl(body.creatorUrl)
          : ""
        : current.creatorUrl;
    const nextDescription =
      typeof body.description === "string"
        ? body.description.trim().slice(0, 160)
        : current.description;
    const nextColors =
      body.colors !== undefined
        ? sanitizePartnerColors(body.colors, current.colors)
        : current.colors;
    const nextIsLight = isLightHex(nextColors.bg) ? 1 : 0;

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
    invalidatePartnerThemeCache();
    await logAdminAction(auth.user.id, "partner_theme.edit", "partner_theme", id, {
      slug: nextSlug,
    });
  } else {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  const refreshed = await fetchFull(id);
  return NextResponse.json(refreshed);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = await getDb();
  const row = await db.first<{ id: string; slug: string; status: string }>(
    "SELECT id, slug, status FROM partner_themes WHERE id = ?",
    [id]
  );
  if (!row) {
    return NextResponse.json({ error: "Theme not found" }, { status: 404 });
  }
  await db.run("DELETE FROM partner_themes WHERE id = ?", [id]);
  invalidatePartnerThemeCache();
  await logAdminAction(auth.user.id, "partner_theme.delete", "partner_theme", id, {
    slug: row.slug,
  });
  return NextResponse.json({ ok: true });
}
