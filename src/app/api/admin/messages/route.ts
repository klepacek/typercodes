import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { createUserNotification } from "@/lib/notifications";

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    userId?: string;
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
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 90) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
  const tag = typeof body.tag === "string" && body.tag.trim()
    ? body.tag.trim().slice(0, 24)
    : "admin";
  const linkText = typeof body.linkText === "string" ? body.linkText.trim().slice(0, 40) : "";
  const rawLinkUrl = typeof body.linkUrl === "string" ? body.linkUrl.trim().slice(0, 300) : "";

  if (!userId) {
    return NextResponse.json({ error: "Select a recipient user." }, { status: 400 });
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

  const db = await getDb();
  const target = await db.first<{ id: string; username: string }>(
    "SELECT id, username FROM users WHERE id = ? LIMIT 1",
    [userId]
  );
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const id = await createUserNotification({
    userId: target.id,
    category: "inbox",
    tag,
    title,
    message,
    linkText: linkText && rawLinkUrl ? linkText : null,
    linkUrl: linkText && rawLinkUrl ? rawLinkUrl : null,
  });

  await logAdminAction(auth.user.id, "user.direct_message", "user", target.id, {
    username: target.username,
    title,
  });

  return NextResponse.json({ ok: true, id, username: target.username }, { status: 201 });
}
