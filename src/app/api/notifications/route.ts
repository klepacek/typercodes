import { NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { touchUserActivity } from "@/lib/db";
import {
  clearReadUserNotifications,
  deleteUserNotification,
  getUserNotifications,
  markUserNotificationsRead,
} from "@/lib/notifications";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ notifications: [], unreadCount: 0 }, { headers: NO_STORE });
  }
  touchUserActivity(user.id);
  const notifications = await getUserNotifications(user.id, 40);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unreadCount }, { headers: NO_STORE });
}

export async function PATCH(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403, headers: NO_STORE });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401, headers: NO_STORE });
  }
  let ids: string[] | undefined;
  try {
    const body = (await req.json()) as { ids?: unknown };
    if (Array.isArray(body?.ids)) {
      ids = body.ids.filter((v): v is string => typeof v === "string" && v.length > 0);
    }
  } catch {
    // empty body marks all read
  }
  await markUserNotificationsRead(user.id, ids);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403, headers: NO_STORE });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401, headers: NO_STORE });
  }
  let body: { id?: unknown; clearRead?: unknown } = {};
  try {
    body = (await req.json()) as { id?: unknown; clearRead?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
  }

  if (body.clearRead === true) {
    await clearReadUserNotifications(user.id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  if (typeof body.id === "string" && body.id.trim()) {
    await deleteUserNotification(user.id, body.id.trim());
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  return NextResponse.json({ error: "Missing notification id" }, { status: 400, headers: NO_STORE });
}
