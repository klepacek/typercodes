import { NextResponse } from "next/server";
import { DEFAULT_SITE_SETTINGS, getDb, getSiteSettings, invalidateSiteSettingsCache } from "@/lib/db";
import { logAdminAction, requireAdmin } from "@/lib/auth/session";
import { syncAllLinkedDiscordRoles } from "@/lib/discord";
import { isValidLanguage } from "@/lib/languages";
import { resolveEffectiveSeason, sanitizeSeasonalSettings } from "@/lib/seasons";
import { isThemeAccessible, THEMES } from "@/lib/themes";
import type { SiteSettingsDTO } from "@/lib/types";

const VALID_THEME_IDS = new Set(THEMES.map((t) => t.id));

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  return NextResponse.json(
    { settings: await getSiteSettings() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body: Partial<SiteSettingsDTO>;
  try {
    body = (await req.json()) as Partial<SiteSettingsDTO>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const current = await getSiteSettings();
  const enabledLanguages = Array.isArray(body.enabledLanguages)
    ? body.enabledLanguages.filter((l) => isValidLanguage(l))
    : current.enabledLanguages;

  let supporters = current.supporters;
  if (Array.isArray(body.supporters)) {
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const raw of body.supporters) {
      if (typeof raw !== "string") continue;
      const name = raw.trim().slice(0, 60);
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleaned.push(name);
      if (cleaned.length >= 200) break;
    }
    supporters = cleaned;
  }

  let donationUrl = current.donationUrl;
  if (typeof body.donationUrl === "string") {
    const rawUrl = body.donationUrl.trim().slice(0, 300);
    if (!rawUrl) {
      donationUrl = "";
    } else {
      let validDonation = false;
      try {
        const parsed = new URL(rawUrl);
        validDonation =
          parsed.protocol === "https:" ||
          parsed.protocol === "http:" ||
          parsed.protocol === "mailto:";
      } catch {
        validDonation = false;
      }
      if (validDonation) {
        donationUrl = rawUrl;
      } else {
        return NextResponse.json(
          { error: "Donation URL must start with https://, http://, or mailto:." },
          { status: 400 }
        );
      }
    }
  }

  const seasonal =
    body.seasonal !== undefined
      ? sanitizeSeasonalSettings(
          {
            ...current.seasonal,
            ...body.seasonal,
            schedule: body.seasonal.schedule
              ? { ...current.seasonal.schedule, ...body.seasonal.schedule }
              : current.seasonal.schedule,
          },
          current.seasonal
        )
      : current.seasonal;

  const candidateTheme = typeof body.defaultTheme === "string" ? body.defaultTheme.trim() : "";
  const defaultTheme =
    candidateTheme && VALID_THEME_IDS.has(candidateTheme) && isThemeAccessible(candidateTheme, seasonal)
      ? candidateTheme
      : isThemeAccessible(current.defaultTheme, seasonal)
      ? current.defaultTheme
      : "serika-dark";

  const next: SiteSettingsDTO = {
    siteName: typeof body.siteName === "string" && body.siteName.trim() ? body.siteName.trim().slice(0, 40) : current.siteName,
    tagline: typeof body.tagline === "string" ? body.tagline.trim().slice(0, 40) : current.tagline,
    maintenanceMode: typeof body.maintenanceMode === "boolean" ? body.maintenanceMode : current.maintenanceMode,
    registrationOpen: typeof body.registrationOpen === "boolean" ? body.registrationOpen : current.registrationOpen,
    bannerEnabled: typeof body.bannerEnabled === "boolean" ? body.bannerEnabled : current.bannerEnabled,
    githubFetcherEnabled: typeof body.githubFetcherEnabled === "boolean" ? body.githubFetcherEnabled : current.githubFetcherEnabled,
    defaultLanguage: isValidLanguage(body.defaultLanguage) ? body.defaultLanguage : current.defaultLanguage,
    defaultTheme,
    enabledLanguages: enabledLanguages.length > 0 ? enabledLanguages : DEFAULT_SITE_SETTINGS.enabledLanguages,
    supporters,
    donationUrl,
    generatorDefaults: {
      includeComments:
        typeof body.generatorDefaults?.includeComments === "boolean"
          ? body.generatorDefaults.includeComments
          : current.generatorDefaults.includeComments,
      includeTypes:
        typeof body.generatorDefaults?.includeTypes === "boolean"
          ? body.generatorDefaults.includeTypes
          : current.generatorDefaults.includeTypes,
      symbolBoost:
        typeof body.generatorDefaults?.symbolBoost === "boolean"
          ? body.generatorDefaults.symbolBoost
          : current.generatorDefaults.symbolBoost,
      defaultLines:
        body.generatorDefaults?.defaultLines !== undefined
          ? Math.max(6, Math.min(40, Math.floor(Number(body.generatorDefaults.defaultLines))))
          : current.generatorDefaults.defaultLines,
    },
    seasonal,
  };

  const db = await getDb();
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO site_settings (key, value_json, updated_at, updated_by)
     VALUES ('config', ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [JSON.stringify(next), now, auth.user.id]
  );

  invalidateSiteSettingsCache();

  const supportersChanged =
    JSON.stringify(current.supporters.map((s) => s.toLowerCase()).sort()) !==
    JSON.stringify(next.supporters.map((s) => s.toLowerCase()).sort());
  if (supportersChanged) {
    await Promise.race([
      syncAllLinkedDiscordRoles().catch(() => {}),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  }

  await logAdminAction(auth.user.id, "settings.update", "site_settings", "config", {
    maintenanceMode: next.maintenanceMode,
    registrationOpen: next.registrationOpen,
    bannerEnabled: next.bannerEnabled,
    githubFetcherEnabled: next.githubFetcherEnabled,
    supportersCount: next.supporters.length,
    hasDonationUrl: Boolean(next.donationUrl),
    activeSeason: next.seasonal.activeSeason,
    autoSchedule: next.seasonal.autoSchedule,
    effectiveSeason: resolveEffectiveSeason(next.seasonal),
  });

  return NextResponse.json(
    { settings: next },
    { headers: { "Cache-Control": "no-store" } }
  );
}
