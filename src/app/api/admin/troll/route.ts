import { NextResponse } from "next/server";
import { getDb, getGlobalTroll, invalidateGlobalTrollCache, parseTroll } from "@/lib/db";
import { invalidateSessionCache, logAdminAction, requireAdmin } from "@/lib/auth/session";
import { newId } from "@/lib/auth/crypto";
import type { TrollConfig } from "@/lib/types";

const VALID_FUNBOX = new Set(["", "nausea", "earthquake", "mirror", "crt", "all_caps", "nospace"]);

function sanitizeTroll(raw: Partial<TrollConfig>, durationMinutes?: number | null): TrollConfig | null {
  const forceFunbox =
    typeof raw.forceFunbox === "string" && VALID_FUNBOX.has(raw.forceFunbox)
      ? (raw.forceFunbox as TrollConfig["forceFunbox"])
      : "";
  const forceTheme =
    typeof raw.forceTheme === "string" ? raw.forceTheme.trim().slice(0, 40) : "";
  const upsideDown = Boolean(raw.upsideDown);
  const comicFont = Boolean(raw.comicFont);
  const tinyText = Boolean(raw.tinyText);
  const giantText = !tinyText && Boolean(raw.giantText);
  const runawayRestart = Boolean(raw.runawayRestart);
  const swapKeys = Boolean(raw.swapKeys);
  const flashbang = Boolean(raw.flashbang);
  const dvdLogo = Boolean(raw.dvdLogo);
  const blurPulse = Boolean(raw.blurPulse);
  const rainbowChaos = Boolean(raw.rainbowChaos);
  const fakeLag = Boolean(raw.fakeLag);
  const bannerText =
    typeof raw.bannerText === "string" ? raw.bannerText.trim().slice(0, 140) : "";
  const popupMessage =
    typeof raw.popupMessage === "string" ? raw.popupMessage.trim().slice(0, 400) : "";

  const hasEffect = Boolean(
    forceFunbox ||
      forceTheme ||
      upsideDown ||
      comicFont ||
      tinyText ||
      giantText ||
      runawayRestart ||
      swapKeys ||
      flashbang ||
      dvdLogo ||
      blurPulse ||
      rainbowChaos ||
      fakeLag ||
      bannerText ||
      popupMessage
  );
  if (!hasEffect) return null;

  const expiresAt =
    typeof durationMinutes === "number" && Number.isFinite(durationMinutes) && durationMinutes > 0
      ? new Date(Date.now() + Math.min(10080, durationMinutes) * 60_000).toISOString()
      : null;

  return {
    ...(forceFunbox ? { forceFunbox } : {}),
    ...(forceTheme ? { forceTheme } : {}),
    ...(upsideDown ? { upsideDown: true } : {}),
    ...(comicFont ? { comicFont: true } : {}),
    ...(tinyText ? { tinyText: true } : {}),
    ...(giantText ? { giantText: true } : {}),
    ...(runawayRestart ? { runawayRestart: true } : {}),
    ...(swapKeys ? { swapKeys: true } : {}),
    ...(flashbang ? { flashbang: true } : {}),
    ...(dvdLogo ? { dvdLogo: true } : {}),
    ...(blurPulse ? { blurPulse: true } : {}),
    ...(rainbowChaos ? { rainbowChaos: true } : {}),
    ...(fakeLag ? { fakeLag: true } : {}),
    ...(bannerText ? { bannerText } : {}),
    ...(popupMessage ? { popupMessage, popupNonce: newId().slice(0, 10) } : {}),
    expiresAt,
  };
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const [db, globalTroll] = await Promise.all([getDb(), getGlobalTroll()]);
    const userRows = await db.all<Record<string, unknown>>(
      `SELECT id, username, role, avatar_url, github_handle, troll_json
       FROM users
       ORDER BY username ASC
       LIMIT 300`
    );

    const activeUserTrolls: Array<{ id: string; username: string; troll: TrollConfig }> = [];
    const users: Array<{
      id: string;
      username: string;
      role: string;
      avatarUrl: string;
      githubHandle: string;
    }> = [];

    for (const r of userRows) {
      const id = String(r.id);
      const username = String(r.username);
      const role = String(r.role);
      const avatarUrl = String(r.avatar_url ?? "");
      const githubHandle = String(r.github_handle ?? "");
      users.push({ id, username, role, avatarUrl, githubHandle });
      const troll = parseTroll(typeof r.troll_json === "string" ? r.troll_json : null);
      if (troll) activeUserTrolls.push({ id, username, troll });
    }

    return NextResponse.json({ globalTroll, activeUserTrolls, users });
  } catch (err) {
    console.error("[api/admin/troll] GET failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: {
    target?: string;
    troll?: Partial<TrollConfig>;
    durationMinutes?: number | null;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const target = typeof body.target === "string" ? body.target.trim() : "global";
  const troll = sanitizeTroll(body.troll ?? {}, body.durationMinutes);
  if (!troll) {
    return NextResponse.json({ error: "Pick at least one troll effect first." }, { status: 400 });
  }

  try {
    const db = await getDb();
    const now = new Date().toISOString();

    if (target === "global") {
      await db.run(
        `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
         VALUES ('global_troll', ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
        [JSON.stringify(troll), now, auth.user.id]
      );
      invalidateGlobalTrollCache();
      await logAdminAction(auth.user.id, "troll.apply_global", "site_settings", "global_troll", troll as Record<string, unknown>);
      return NextResponse.json({ ok: true, target: "global", troll });
    }

    const userRow = await db.first<{ id: string; username: string }>(
      "SELECT id, username FROM users WHERE id = ?",
      [target]
    );
    if (!userRow) {
      return NextResponse.json({ error: "Target user not found." }, { status: 404 });
    }

    await db.run("UPDATE users SET troll_json = ? WHERE id = ?", [JSON.stringify(troll), target]);
    invalidateSessionCache(target);
    await logAdminAction(auth.user.id, "troll.apply_user", "user", target, {
      username: userRow.username,
      ...troll,
    });
    return NextResponse.json({ ok: true, target, username: userRow.username, troll });
  } catch (err) {
    console.error("[api/admin/troll] POST failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const sp = new URL(req.url).searchParams;
  const scope = sp.get("scope");
  const userId = sp.get("userId");

  try {
    const db = await getDb();

    if (scope === "all") {
      await db.run("DELETE FROM site_settings WHERE key = 'global_troll'");
      const res = await db.run("UPDATE users SET troll_json = '{}' WHERE troll_json != '{}'");
      invalidateGlobalTrollCache();
      invalidateSessionCache();
      await logAdminAction(auth.user.id, "troll.clear_all", "system", null, {
        clearedUsers: res.changes,
      });
      return NextResponse.json({ ok: true, clearedUsers: res.changes });
    }

    if (scope === "global") {
      await db.run("DELETE FROM site_settings WHERE key = 'global_troll'");
      invalidateGlobalTrollCache();
      await logAdminAction(auth.user.id, "troll.clear_global", "site_settings", "global_troll");
      return NextResponse.json({ ok: true });
    }

    if (userId) {
      await db.run("UPDATE users SET troll_json = '{}' WHERE id = ?", [userId]);
      invalidateSessionCache(userId);
      await logAdminAction(auth.user.id, "troll.clear_user", "user", userId);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Specify scope=global, scope=all, or userId." }, { status: 400 });
  } catch (err) {
    console.error("[api/admin/troll] DELETE failed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
