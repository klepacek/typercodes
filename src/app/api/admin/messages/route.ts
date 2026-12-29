import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import {
  clearUserNotificationsByAdmin,
  createUserNotification,
  deleteAdminUserNotification,
  deleteAdminUserNotificationsBulk,
  getAdminUserNotifications,
} from "@/lib/notifications";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const sp = new URL(req.url).searchParams;
    const userId = (sp.get("userId") || "").trim() || undefined;
    const q = (sp.get("q") || "").trim() || undefined;
    const rawCategory = (sp.get("category") || "all").toLowerCase();
    const category =
      rawCategory === "inbox" || rawCategory === "notification" ? rawCategory : "all";
    const limit = Number(sp.get("limit") || 60);

    const messages = await getAdminUserNotifications({ userId, q, category, limit });
    return NextResponse.json({ messages }, { headers: NO_STORE });
  } catch (err) {
    console.error("[api/admin/messages] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    userId?: string;
    targetGroup?: "all" | "admins" | "linked_discord";
    category?: "inbox" | "notification";
    title?: string;
    message?: string;
    tag?: string;
    linkText?: string;
    linkUrl?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const targetGroup =
    body.targetGroup === "all" ||
    body.targetGroup === "admins" ||
    body.targetGroup === "linked_discord"
      ? body.targetGroup
      : null;
  const category: "inbox" | "notification" =
    body.category === "notification" ? "notification" : "inbox";
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 90) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
  const tag =
    typeof body.tag === "string" && body.tag.trim()
      ? body.tag.trim().slice(0, 24)
      : "admin";
  const linkText = typeof body.linkText === "string" ? body.linkText.trim().slice(0, 40) : "";
  const rawLinkUrl = typeof body.linkUrl === "string" ? body.linkUrl.trim().slice(0, 300) : "";

  if (!targetGroup && !userId) {
    return NextResponse.json({ error: "Select a recipient user or broadcast group." }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "Message title is required." }, { status: 400 });
  }
  if (!message) {
    return NextResponse.json({ error: "Message body is required." }, { status: 400 });
  }
  if (rawLinkUrl && !rawLinkUrl.startsWith("/") && !rawLinkUrl.startsWith("https://")) {
    return NextResponse.json(
      { error: "Link URL must start with / or https://." },
      { status: 400 }
    );
  }

  const finalLinkText = linkText && rawLinkUrl ? linkText : null;
  const finalLinkUrl = linkText && rawLinkUrl ? rawLinkUrl : null;
  const db = await getDb();

  if (targetGroup) {
    const groupWhere =
      targetGroup === "admins"
        ? "WHERE role = 'admin' AND is_banned = 0"
        : targetGroup === "linked_discord"
        ? "WHERE discord_id != '' AND is_banned = 0"
        : "WHERE is_banned = 0";
    const recipients = await db.all<{ id: string }>(
      `SELECT id FROM users ${groupWhere} ORDER BY created_at DESC LIMIT 500`
    );

    let sentCount = 0;
    const chunkSize = 10;
    for (let i = 0; i < recipients.length; i += chunkSize) {
      const slice = recipients.slice(i, i + chunkSize);
      const settled = await Promise.allSettled(
        slice.map((r) =>
          createUserNotification({
            userId: r.id,
            category,
            tag,
            title,
            message,
            linkText: finalLinkText,
            linkUrl: finalLinkUrl,
          })
        )
      );
      sentCount += settled.filter((s) => s.status === "fulfilled" && Boolean(s.value)).length;
    }

    await logAdminAction(auth.user.id, "user.broadcast_message", "user", null, {
      targetGroup,
      category,
      title,
      sentCount,
    });

    return NextResponse.json({ ok: true, sentCount, targetGroup }, { status: 201 });
  }

  const target = await db.first<{ id: string; username: string }>(
    "SELECT id, username FROM users WHERE id = ? LIMIT 1",
    [userId]
  );
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const id = await createUserNotification({
    userId: target.id,
    category,
    tag,
    title,
    message,
    linkText: finalLinkText,
    linkUrl: finalLinkUrl,
  });

  await logAdminAction(auth.user.id, "user.direct_message", "user", target.id, {
    username: target.username,
    category,
    title,
  });

  return NextResponse.json(
    { ok: true, id, sentCount: 1, username: target.username },
    { status: 201 }
  );
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const sp = new URL(req.url).searchParams;
  const singleId = (sp.get("id") || "").trim();
  const clearUserId = (sp.get("userId") || "").trim();
  const clearAll = sp.get("clearAll") === "1";
  const rawCategory = (sp.get("category") || "").toLowerCase();
  const category =
    rawCategory === "inbox" || rawCategory === "notification" ? rawCategory : undefined;

  if (singleId) {
    const result = await deleteAdminUserNotification(singleId);
    if (!result.deleted) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    await logAdminAction(auth.user.id, "user.delete_message", "user", result.userId, {
      messageId: singleId,
    });
    return NextResponse.json({ ok: true, deleted: 1 });
  }

  if (clearUserId && clearAll) {
    const deleted = await clearUserNotificationsByAdmin(clearUserId, category);
    await logAdminAction(auth.user.id, "user.clear_messages", "user", clearUserId, {
      deleted,
      category: category || "all",
    });
    return NextResponse.json({ ok: true, deleted });
  }

  let ids: string[] = [];
  try {
    const body = (await req.json()) as { ids?: unknown };
    if (Array.isArray(body?.ids)) {
      ids = body.ids.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    }
  } catch {
    return NextResponse.json({ error: "Provide id, userId&clearAll=1, or ids array." }, { status: 400 });
  }

  if (ids.length === 0) {
    return NextResponse.json({ error: "No message ids provided." }, { status: 400 });
  }

  const deleted = await deleteAdminUserNotificationsBulk(ids);
  await logAdminAction(auth.user.id, "user.bulk_delete_messages", "user", null, { deleted });
  return NextResponse.json({ ok: true, deleted });
}
