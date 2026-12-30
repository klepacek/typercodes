export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface DurableObjectStubLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

export interface RuntimeEnv {
  DB?: D1DatabaseLike;
  RACE_ROOMS?: DurableObjectNamespaceLike;
  SESSION_SECRET?: string;
  CRON_SECRET?: string;
  ADMIN_USERNAME?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_ALLOWED_USERNAMES?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  GITHUB_TOKEN?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_GUILD_ID?: string;
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_DAILY_CHANNEL_ID?: string;
  DISCORD_FLEX_CHANNEL_ID?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  APP_URL?: string;
  DATABASE_PATH?: string;
  SITE_URL?: string;
}

/**
 * Resolves Cloudflare Workers runtime `env` (when running under workerd / vinext)
 * and safely falls back to `process.env` under plain Node.js.
 */
export async function getRuntimeEnv(): Promise<RuntimeEnv> {
  // Check if Cloudflare Workers binding module is available
  try {
    const modName = "cloudflare:workers";
    const cf = (await import(/* @vite-ignore */ modName)) as { env?: RuntimeEnv };
    if (cf && cf.env) {
      return cf.env;
    }
  } catch {
    // Plain Node.js runtime — fall back to process.env below
  }

  return {
    DB: undefined,
    RACE_ROOMS: undefined,
    SESSION_SECRET: process.env.SESSION_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    ADMIN_USERNAME: process.env.ADMIN_USERNAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_ALLOWED_USERNAMES: process.env.ADMIN_ALLOWED_USERNAMES,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID,
    DISCORD_CLIENT_SECRET: process.env.DISCORD_CLIENT_SECRET,
    DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN,
    DISCORD_GUILD_ID: process.env.DISCORD_GUILD_ID,
    DISCORD_PUBLIC_KEY: process.env.DISCORD_PUBLIC_KEY,
    DISCORD_DAILY_CHANNEL_ID: process.env.DISCORD_DAILY_CHANNEL_ID,
    DISCORD_FLEX_CHANNEL_ID: process.env.DISCORD_FLEX_CHANNEL_ID,
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET: process.env.TURNSTILE_SECRET,
    TURNSTILE_HOSTNAMES: process.env.TURNSTILE_HOSTNAMES,
    APP_URL: process.env.APP_URL,
    DATABASE_PATH: process.env.DATABASE_PATH,
    SITE_URL: process.env.SITE_URL,
  };
}

export async function getEnvVar(key: keyof Omit<RuntimeEnv, "DB" | "RACE_ROOMS">): Promise<string> {
  const env = await getRuntimeEnv();
  const val = env[key] ?? process.env[key];
  return typeof val === "string" ? val.trim() : "";
}

export async function isGithubOAuthConfigured(): Promise<boolean> {
  const [clientId, clientSecret] = await Promise.all([
    getEnvVar("GITHUB_CLIENT_ID"),
    getEnvVar("GITHUB_CLIENT_SECRET"),
  ]);
  return Boolean(clientId && clientSecret);
}

export async function isGoogleOAuthConfigured(): Promise<boolean> {
  const [clientId, clientSecret] = await Promise.all([
    getEnvVar("GOOGLE_CLIENT_ID"),
    getEnvVar("GOOGLE_CLIENT_SECRET"),
  ]);
  return Boolean(clientId && clientSecret);
}

export async function runInBackground(promise: Promise<unknown>): Promise<void> {
  const safe = promise.catch(() => undefined);
  try {
    const modName = "cloudflare:workers";
    const cf = (await import(/* @vite-ignore */ modName)) as {
      waitUntil?: (p: Promise<unknown>) => void;
    };
    if (cf && typeof cf.waitUntil === "function") {
      cf.waitUntil(safe);
      return;
    }
  } catch {
    // Plain Node.js runtime — promise continues detached on the event loop
  }
  void safe;
}
