import { NextResponse } from "next/server";
import { getDb, plainAll } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import {
  parseFlaggedTokens,
  sanitizePartnerColors,
  sanitizePartnerUrl,
} from "@/lib/partnerThemes";
import type { PartnerThemeDTO, PartnerThemeStatus } from "@/lib/types";

const VALID_STATUSES = new Set<PartnerThemeStatus>([
  "draft",
  "submitted",
  "changes_requested",
  "approved",
  "published",
  "archived",
]);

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

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const statusFilter = (url.searchParams.get("status") || "all").trim();
  const db = await getDb();

  const whereSql =
    statusFilter !== "all" && VALID_STATUSES.has(statusFilter as PartnerThemeStatus)
      ? "WHERE t.status = ?"
      : "";
  const params = whereSql ? [statusFilter] : [];

  const [themeRows, countRows, partnerRows] = await Promise.all([
    db.all<Record<string, unknown>>(
      `SELECT t.*, u.username AS creator_username, r.username AS reviewed_by_username
       FROM partner_themes t
       LEFT JOIN users u ON u.id = t.creator_user_id
       LEFT JOIN users r ON r.id = t.reviewed_by
       ${whereSql}
       ORDER BY
         CASE t.status
           WHEN 'submitted' THEN 0
           WHEN 'changes_requested' THEN 1
           WHEN 'approved' THEN 2
           WHEN 'published' THEN 3
           WHEN 'draft' THEN 4
           ELSE 5
         END ASC,
         t.updated_at DESC
       LIMIT 200`,
      params
    ),
    db.all<{ status: string; c: number }>(
      "SELECT status, COUNT(*) AS c FROM partner_themes GROUP BY status"
    ),
    db.all<Record<string, unknown>>(
      `SELECT u.id, u.username, u.email, u.avatar_url, u.is_partner, u.role, u.created_at,
              COUNT(t.id) AS theme_count,
              SUM(CASE WHEN t.status = 'published' THEN 1 ELSE 0 END) AS published_count
       FROM users u
       LEFT JOIN partner_themes t ON t.creator_user_id = u.id
       WHERE u.is_partner = 1
       GROUP BY u.id
       ORDER BY u.username ASC`
    ),
  ]);

  const counts: Record<string, number> = {
    all: 0,
    draft: 0,
    submitted: 0,
    changes_requested: 0,
    approved: 0,
    published: 0,
    archived: 0,
  };
  for (const r of countRows) {
    const n = Number(r.c ?? 0);
    counts[r.status] = n;
    counts.all += n;
  }

  return NextResponse.json({
    themes: plainAll<Record<string, unknown>>(themeRows).map(mapTheme),
    counts,
    partners: plainAll<Record<string, unknown>>(partnerRows).map((p) => ({
      id: String(p.id),
      username: String(p.username),
      email: String(p.email),
      avatarUrl: String(p.avatar_url ?? ""),
      isPartner: Boolean(p.is_partner),
      role: p.role === "admin" ? "admin" : "user",
      themeCount: Number(p.theme_count ?? 0),
      publishedCount: Number(p.published_count ?? 0),
      createdAt: String(p.created_at),
    })),
  });
}
