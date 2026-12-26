import { getDb } from "./db";
import { newId } from "./auth/crypto";
import type { UserNotificationDTO } from "./types";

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
): Promise<void> {
  if (!input.userId) return;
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
}

export async function getUserNotifications(
  userId: string,
  limit = 40
): Promise<UserNotificationDTO[]> {
  if (!userId) return [];
  const safeLimit = Math.max(1, Math.min(60, Math.floor(limit)));
  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    `SELECT id, category, tag, title, message, link_text, link_url, is_read, created_at
     FROM user_notifications
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    [userId, safeLimit]
  );
  return rows.map(mapNotification);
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
    return;
  }
  await db.run("UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [
    userId,
  ]);
}

export async function deleteUserNotification(userId: string, id: string): Promise<void> {
  if (!userId || !id) return;
  const db = await getDb();
  await db.run("DELETE FROM user_notifications WHERE user_id = ? AND id = ?", [userId, id]);
}

export async function clearReadUserNotifications(userId: string): Promise<void> {
  if (!userId) return;
  const db = await getDb();
  await db.run("DELETE FROM user_notifications WHERE user_id = ? AND is_read = 1", [userId]);
}
