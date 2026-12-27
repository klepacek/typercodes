import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser, invalidateSessionCache, verifyCsrfOrigin } from "@/lib/auth/session";
import { clearUserDiscordManagedRoles } from "@/lib/discord";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = await getDb();
  const row = await db.first<{ discord_id: string }>(
    "SELECT discord_id FROM users WHERE id = ? LIMIT 1",
    [user.id]
  );
  const oldDiscordId = row?.discord_id ? String(row.discord_id) : "";

  await db.run(
    `UPDATE users
     SET discord_id = '', discord_username = '', discord_linked_at = '', discord_roles_synced_at = ''
     WHERE id = ?`,
    [user.id]
  );
  invalidateSessionCache(user.id);

  if (oldDiscordId) {
    await clearUserDiscordManagedRoles(oldDiscordId);
  }

  return NextResponse.json({ ok: true });
}
