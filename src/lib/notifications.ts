import { getDb } from "./db";
import { newId } from "./auth/crypto";
import type { UserNotificationDTO } from "./types";

const NOTIF_CACHE_TTL_MS = 60_000;
const NOTIF_CACHE_MAX = 200;

const globalForNotifs = globalThis as typeof globalThis & {
  __typercodesNotifCache?: Map<string, { items: UserNotificationDTO[]; expiresAt: number }>;
};

function getNotifCache() {
  if (!globalForNotifs.__typercodesNotifCache) {
    globalForNotifs.__typercodesNotifCache = new Map();
  }
  return globalForNotifs.__typercodesNotifCache;
}

export function invalidateUserNotificationsCache(userId?: string): void {
  const cache = getNotifCache();
  if (userId) {
    cache.delete(userId);
  } else {
    cache.clear();
  }
}

export interface CreateUserNotificationInput {
  userId: string;
  category: "inbox" | "notification";
  tag?: string;
  title: string;
  message: string;
  linkText?: string | null;
  linkUrl?: string | null;
}

function mapNotification(row: Record<string, unknown>): UserNotificationDTO {
  return {
    id: String(row.id),
    category: row.category === "inbox" ? "inbox" : "notification",
    tag: String(row.tag ?? ""),
    title: String(row.title ?? ""),
    message: String(row.message ?? ""),
    linkText: row.link_text ? String(row.link_text) : null,
    linkUrl: row.link_url ? String(row.link_url) : null,
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at ?? ""),
  };
}

export async function createUserNotification(
  input: CreateUserNotificationInput
): Promise<string> {
  if (!input.userId) return "";
  const db = await getDb();
  const id = newId();
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO user_notifications
     (id, user_id, category, tag, title, message, link_text, link_url, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      id,
      input.userId,
      input.category,
      (input.tag || "").trim().slice(0, 32),
      input.title.trim().slice(0, 120),
      input.message.trim().slice(0, 400),
      input.linkText ? input.linkText.trim().slice(0, 60) : null,
      input.linkUrl ? input.linkUrl.trim().slice(0, 200) : null,
      now,
    ]
  );

  invalidateUserNotificationsCache(input.userId);

  // Keep each user's notification list bounded to the latest 60 items
  await db
    .run(
      `DELETE FROM user_notifications
       WHERE user_id = ?
         AND id NOT IN (
           SELECT id FROM user_notifications
           WHERE user_id = ?
           ORDER BY created_at DESC
           LIMIT 60
         )`,
      [input.userId, input.userId]
    )
    .catch(() => undefined);

  return id;
}

export async function getUserNotifications(
  userId: string,
  limit = 40
): Promise<UserNotificationDTO[]> {
  if (!userId) return [];
  const safeLimit = Math.max(1, Math.min(60, Math.floor(limit)));
  const cache = getNotifCache();
  const nowMs = Date.now();
  const cached = cache.get(userId);
  if (cached && cached.expiresAt > nowMs) {
    return cached.items.slice(0, safeLimit);
  }

  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    `SELECT id, category, tag, title, message, link_text, link_url, is_read, created_at
     FROM user_notifications
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    [userId, Math.max(safeLimit, 40)]
  );
  const items = rows.map(mapNotification);
  if (cache.size >= NOTIF_CACHE_MAX) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(userId, { items, expiresAt: nowMs + NOTIF_CACHE_TTL_MS });
  return items.slice(0, safeLimit);
}

export async function markUserNotificationsRead(
  userId: string,
  ids?: string[]
): Promise<void> {
  if (!userId) return;
  const db = await getDb();
  if (Array.isArray(ids) && ids.length > 0) {
    const clean = ids.filter((id) => typeof id === "string" && id.length > 0).slice(0, 60);
    if (clean.length === 0) return;
    const placeholders = clean.map(() => "?").join(", ");
    await db.run(
      `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND id IN (${placeholders})`,
      [userId, ...clean]
    );
  } else {
    await db.run("UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [
      userId,
    ]);
  }
  invalidateUserNotificationsCache(userId);
}

export async function deleteUserNotification(userId: string, id: string): Promise<void> {
  if (!userId || !id) return;
  const db = await getDb();
  await db.run("DELETE FROM user_notifications WHERE user_id = ? AND id = ?", [userId, id]);
  invalidateUserNotificationsCache(userId);
}

export async function clearReadUserNotifications(userId: string): Promise<void> {
  if (!userId) return;
  const db = await getDb();
  await db.run("DELETE FROM user_notifications WHERE user_id = ? AND is_read = 1", [userId]);
  invalidateUserNotificationsCache(userId);
}

export interface AdminNotificationRow extends UserNotificationDTO {
  userId: string;
  username: string;
  avatarUrl: string;
  role: "user" | "admin";
}

export async function getAdminUserNotifications(opts?: {
  userId?: string;
  q?: string;
  category?: "all" | "inbox" | "notification";
  limit?: number;
}): Promise<AdminNotificationRow[]> {
  const db = await getDb();
  const safeLimit = Math.max(1, Math.min(150, Math.floor(opts?.limit ?? 60)));
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (opts?.userId?.trim()) {
    where.push("n.user_id = ?");
    params.push(opts.userId.trim());
  }
  if (opts?.category === "inbox" || opts?.category === "notification") {
    where.push("n.category = ?");
    params.push(opts.category);
  }
  if (opts?.q?.trim()) {
    const like = `%${opts.q.trim().slice(0, 64)}%`;
    where.push("(n.title LIKE ? OR n.message LIKE ? OR n.tag LIKE ? OR u.username LIKE ?)");
    params.push(like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await db.all<Record<string, unknown>>(
    `SELECT n.id, n.user_id, n.category, n.tag, n.title, n.message,
            n.link_text, n.link_url, n.is_read, n.created_at,
            u.username, u.avatar_url, u.role
     FROM user_notifications n
     LEFT JOIN users u ON u.id = n.user_id
     ${whereSql}
     ORDER BY n.created_at DESC
     LIMIT ?`,
    [...params, safeLimit]
  );

  return rows.map((row) => ({
    ...mapNotification(row),
    userId: String(row.user_id ?? ""),
    username: row.username ? String(row.username) : "deleted user",
    avatarUrl: String(row.avatar_url ?? ""),
    role: row.role === "admin" ? "admin" : "user",
  }));
}

export async function deleteAdminUserNotification(
  id: string
): Promise<{ deleted: boolean; userId: string | null }> {
  if (!id) return { deleted: false, userId: null };
  const db = await getDb();
  const row = await db.first<{ user_id: string }>(
    "SELECT user_id FROM user_notifications WHERE id = ? LIMIT 1",
    [id]
  );
  if (!row) return { deleted: false, userId: null };
  const res = await db.run("DELETE FROM user_notifications WHERE id = ?", [id]);
  if (row.user_id) invalidateUserNotificationsCache(row.user_id);
  return { deleted: res.changes > 0, userId: row.user_id || null };
}

export async function deleteAdminUserNotificationsBulk(ids: string[]): Promise<number> {
  const clean = ids.filter((id) => typeof id === "string" && id.trim().length > 0).slice(0, 100);
  if (clean.length === 0) return 0;
  const db = await getDb();
  const placeholders = clean.map(() => "?").join(", ");
  const owners = await db.all<{ user_id: string }>(
    `SELECT DISTINCT user_id FROM user_notifications WHERE id IN (${placeholders})`,
    clean
  );
  const res = await db.run(
    `DELETE FROM user_notifications WHERE id IN (${placeholders})`,
    clean
  );
  for (const owner of owners) {
    if (owner.user_id) invalidateUserNotificationsCache(owner.user_id);
  }
  return res.changes;
}

export async function clearUserNotificationsByAdmin(
  userId: string,
  category?: "inbox" | "notification"
): Promise<number> {
  if (!userId) return 0;
  const db = await getDb();
  const res = category
    ? await db.run("DELETE FROM user_notifications WHERE user_id = ? AND category = ?", [
        userId,
        category,
      ])
    : await db.run("DELETE FROM user_notifications WHERE user_id = ?", [userId]);
  invalidateUserNotificationsCache(userId);
  return res.changes;
}
