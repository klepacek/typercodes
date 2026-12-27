import { NextResponse } from "next/server";
import { isValidLanguage } from "@/lib/languages";
import { fetchGithubSnippet } from "@/lib/generator/github";
import { getSiteSettings } from "@/lib/db";
import { checkPersistentRateLimit, checkRateLimit, getClientIp } from "@/lib/auth/rateLimit";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`github:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `GitHub fetch rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const url = new URL(req.url);
  const settings = await getSiteSettings();
  const rawLang = url.searchParams.get("lang") || settings.defaultLanguage;
  const language = isValidLanguage(rawLang) ? rawLang : settings.defaultLanguage;
  const linesParam = Number(url.searchParams.get("lines") || 14);
  const targetLines = Number.isFinite(linesParam) ? Math.max(6, Math.min(40, Math.floor(linesParam))) : 14;
  const customUrl = url.searchParams.get("url")?.trim() || undefined;
  const includeComments = url.searchParams.get("comments") !== "0";

  if (customUrl) {
    const customRl = await checkPersistentRateLimit(`github_custom:${ip}`, 15, 5 * 60 * 1000);
    if (!customRl.allowed) {
      return NextResponse.json(
        { error: `Custom GitHub fetch rate limit reached. Retry in ${customRl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
  }

  const snippet = await fetchGithubSnippet({
    language,
    targetLines,
    customUrl,
    includeComments,
  });

  return NextResponse.json(snippet, {
    headers: { "Cache-Control": "no-store" },
  });
}
