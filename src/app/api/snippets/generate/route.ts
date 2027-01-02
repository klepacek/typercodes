import { NextResponse } from "next/server";
import { isValidLanguage } from "@/lib/languages";
import { generateProceduralSnippet } from "@/lib/generator";
import { getSiteSettings } from "@/lib/db";
import { resolveEffectiveSeason } from "@/lib/seasons";
import { resolveValidatedLocalDate } from "@/lib/timezone";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const settings = await getSiteSettings();
  const rawLang = url.searchParams.get("lang") || settings.defaultLanguage;
  const language = isValidLanguage(rawLang) ? rawLang : settings.defaultLanguage;

  const linesParam = Number(url.searchParams.get("lines") || settings.generatorDefaults.defaultLines || 12);
  const targetLines = Number.isFinite(linesParam) ? Math.max(4, Math.min(60, Math.floor(linesParam))) : 12;

  const commentsParam = url.searchParams.get("comments");
  const typesParam = url.searchParams.get("types");
  const symbolsParam = url.searchParams.get("symbols");
  const daily = url.searchParams.get("daily") === "1" || url.searchParams.get("daily") === "true";
  const dailyDate = daily ? resolveValidatedLocalDate(url.searchParams.get("date")) : undefined;

  const seedRaw = url.searchParams.get("seed");
  const seed = seedRaw && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined;

  const weakRaw = url.searchParams.get("weak") || "";
  const weakSymbols = weakRaw
    .split(",")
    .filter((s) => s.length > 0 && s.length <= 4 && s.trim().length > 0)
    .slice(0, 10);

  const excludeArchRaw = url.searchParams.get("excludeArch") || "";
  const excludeArchetypes = excludeArchRaw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 40)
    .slice(0, 24);

  const excludeDomRaw = url.searchParams.get("excludeDom") || "";
  const excludeDomains = excludeDomRaw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 40)
    .slice(0, 16);

  const modeParam = url.searchParams.get("mode");
  const snippet = generateProceduralSnippet({
    language,
    targetLines,
    strictLineCount: modeParam === "lines",
    includeComments: commentsParam === null ? settings.generatorDefaults.includeComments : commentsParam === "1" || commentsParam === "true",
    includeTypes: typesParam === null ? settings.generatorDefaults.includeTypes : typesParam === "1" || typesParam === "true",
    symbolBoost: symbolsParam === null ? settings.generatorDefaults.symbolBoost : symbolsParam === "1" || symbolsParam === "true",
    weakSymbols,
    excludeArchetypes,
    excludeDomains,
    seed,
    daily,
    dailyDate,
    season: (() => {
      const activeSeason = resolveEffectiveSeason(settings.seasonal);
      return activeSeason !== "none" && settings.seasonal.seasonalSnippets
        ? activeSeason
        : "none";
    })(),
  });

  return NextResponse.json(snippet, {
    headers: {
      "Cache-Control":
        seed !== undefined || daily
          ? "public, max-age=300, stale-while-revalidate=600"
          : "no-store",
    },
  });
}
