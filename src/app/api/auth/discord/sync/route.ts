import { NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth/session";
import { checkPersistentRateLimit } from "@/lib/auth/rateLimit";
import { syncUserDiscordRoles } from "@/lib/discord";

export async function POST(req: Request) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rl = await checkPersistentRateLimit(`discord_sync:${user.id}`, 6, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sync requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const result = await syncUserDiscordRoles(user.id);
  if (!result.ok) {
    const status = result.reason === "not_linked" ? 400 : result.reason === "unconfigured" ? 503 : 502;
    return NextResponse.json(
      {
        error:
          result.reason === "not_linked"
            ? "Connect your Discord account first."
            : result.reason === "unconfigured"
            ? "Discord role sync is not configured yet."
            : "Could not sync Discord roles right now.",
        ...result,
      },
      { status }
    );
  }
  return NextResponse.json(result);
}
