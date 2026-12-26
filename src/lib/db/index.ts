import { SCHEMA_SQL } from "./schema";
import { hashPassword, newId } from "../auth/crypto";
import { getRuntimeEnv, type D1DatabaseLike } from "../env";
import type {
  AnnouncementDTO,
  GithubSourceDTO,
  LanguageId,
  PublicUser,
  SiteSettingsDTO,
  UserPreferences,
} from "../types";
import { DEFAULT_PREFERENCES } from "../types";
import { LANGUAGES } from "../languages";

export const DEFAULT_SITE_SETTINGS: SiteSettingsDTO = {
  siteName: "typer.codes",
  tagline: "code fast",
  maintenanceMode: false,
  registrationOpen: true,
  bannerEnabled: true,
  githubFetcherEnabled: true,
  defaultLanguage: "typescript",
  defaultTheme: "serika-dark",
  enabledLanguages: LANGUAGES.map((l) => l.id),
  generatorDefaults: {
    includeComments: true,
    includeTypes: true,
    symbolBoost: false,
    defaultLines: 12,
  },
};

const INITIAL_GITHUB_SOURCES: Array<{
  language: LanguageId;
  repo: string;
  branch: string;
  pathPrefix: string;
}> = [
  { language: "typescript", repo: "sindresorhus/ky", branch: "main", pathPrefix: "source" },
  { language: "typescript", repo: "colinhacks/zod", branch: "main", pathPrefix: "packages/zod/src" },
  { language: "javascript", repo: "expressjs/express", branch: "master", pathPrefix: "lib" },
  { language: "javascript", repo: "chalk/chalk", branch: "main", pathPrefix: "source" },
  { language: "python", repo: "encode/httpx", branch: "master", pathPrefix: "httpx" },
  { language: "python", repo: "tiangolo/fastapi", branch: "master", pathPrefix: "fastapi" },
  { language: "rust", repo: "BurntSushi/ripgrep", branch: "master", pathPrefix: "crates" },
  { language: "go", repo: "go-chi/chi", branch: "master", pathPrefix: "" },
  { language: "cpp", repo: "nlohmann/json", branch: "develop", pathPrefix: "include/nlohmann" },
  { language: "java", repo: "google/gson", branch: "main", pathPrefix: "gson/src/main/java" },
  { language: "csharp", repo: "DapperLib/Dapper", branch: "main", pathPrefix: "Dapper" },
  { language: "php", repo: "guzzle/guzzle", branch: "7.9", pathPrefix: "src" },
  { language: "ruby", repo: "rack/rack", branch: "main", pathPrefix: "lib" },
  { language: "swift", repo: "Alamofire/Alamofire", branch: "master", pathPrefix: "Source" },
  { language: "kotlin", repo: "Kotlin/kotlinx.coroutines", branch: "master", pathPrefix: "kotlinx-coroutines-core/common/src" },
  { language: "sql", repo: "supabase/postgres-meta", branch: "master", pathPrefix: "src" },
  { language: "bash", repo: "dylanaraps/pure-bash-bible", branch: "master", pathPrefix: "" },
  { language: "c", repo: "redis/redis", branch: "unstable", pathPrefix: "src" },
  { language: "dart", repo: "flutter/packages", branch: "main", pathPrefix: "packages" },
  { language: "elixir", repo: "phoenixframework/phoenix", branch: "main", pathPrefix: "lib" },
  { language: "zig", repo: "ziglang/zig", branch: "master", pathPrefix: "lib/std" },
  { language: "scala", repo: "typelevel/cats", branch: "main", pathPrefix: "core/src/main/scala" },
  { language: "lua", repo: "neovim/neovim", branch: "master", pathPrefix: "runtime/lua" },
  { language: "haskell", repo: "jgm/pandoc", branch: "main", pathPrefix: "src" },
  { language: "css", repo: "tailwindlabs/tailwindcss", branch: "main", pathPrefix: "packages" },
  { language: "graphql", repo: "graphql/graphql-spec", branch: "main", pathPrefix: "spec" },
];

const NEW_LANGUAGES: LanguageId[] = [
  "c",
  "dart",
  "elixir",
  "zig",
  "scala",
  "lua",
  "haskell",
  "html",
  "css",
  "yaml",
  "graphql",
];

export interface DbClient {
  driver: "d1" | "sqlite";
  first<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
}

export function plain<T>(row: unknown): T | null {
  if (!row || typeof row !== "object") return null;
  return { ...(row as Record<string, unknown>) } as T;
}

export function plainAll<T>(rows: unknown[]): T[] {
  return rows.map((row) => ({ ...(row as Record<string, unknown>) }) as T);
}

function wrapD1(d1: D1DatabaseLike): DbClient {
  return {
    driver: "d1",
    async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const row = await stmt.first<T>();
      return plain<T>(row);
    },
    async all<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.all<T>();
      return plainAll<T>(res.results ?? []);
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.run();
      return { changes: Number(res.meta?.changes ?? 0) };
    },
  };
}

interface NodeSqliteDb {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): { changes?: number };
  };
}

const SCHEMA_MIGRATION_VERSION = 8;

const CACHE_TTL_MS = 60_000;

const globalForDb = globalThis as typeof globalThis & {
  __typercodesSqlite?: NodeSqliteDb;
  __typercodesSeedPromise?: Promise<void>;
  __typercodesSchemaVersion?: number;
  __typercodesMigrationPromise?: Promise<void>;
  __typercodesSettingsCache?: { data: SiteSettingsDTO; expiresAt: number };
  __typercodesAnnCache?: { data: AnnouncementDTO[]; expiresAt: number };
};

async function getLocalSqlite(): Promise<DbClient> {
  if (!globalForDb.__typercodesSqlite) {
    const fsMod = "node:fs";
    const pathMod = "node:path";
    const sqliteMod = "node:sqlite";
    const fs = (await import(/* @vite-ignore */ fsMod)) as typeof import("node:fs");
    const path = (await import(/* @vite-ignore */ pathMod)) as typeof import("node:path");
    const { DatabaseSync } = (await import(/* @vite-ignore */ sqliteMod)) as {
      DatabaseSync: new (filePath: string) => NodeSqliteDb;
    };

    const configured = process.env.DATABASE_PATH?.trim() || "typercodes.db";
    const dbPath = path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), "data", path.basename(configured));
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });

    const db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec(SCHEMA_SQL);
    globalForDb.__typercodesSqlite = db;
  }

  const db = globalForDb.__typercodesSqlite;
  return {
    driver: "sqlite",
    async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      const row = db.prepare(sql).get(...params);
      return plain<T>(row);
    },
    async all<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const rows = db.prepare(sql).all(...params);
      return plainAll<T>(rows);
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const res = db.prepare(sql).run(...params);
      return { changes: Number(res.changes ?? 0) };
    },
  };
}

async function ensureUserColumns(client: DbClient): Promise<void> {
  const statements = [
    "ALTER TABLE users ADD COLUMN ban_reason TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN custom_tag TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN level_override TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN granted_achievements_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE users ADD COLUMN revoked_achievements_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE analytics_events ADD COLUMN session_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE analytics_events ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0",
  ];
  for (const sql of statements) {
    try {
      await client.run(sql);
    } catch {
      // Column already exists — safe to ignore
    }
  }

  const securityTables = [
    `CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_reset_tokens_hash ON password_reset_tokens(token_hash)",
    "CREATE INDEX IF NOT EXISTS idx_reset_tokens_user ON password_reset_tokens(user_id)",
    `CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'test_start', 'test_complete')),
      visitor_hash TEXT NOT NULL,
      session_id TEXT NOT NULL DEFAULT '',
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      path TEXT NOT NULL DEFAULT '/',
      referrer_host TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL DEFAULT 'desktop',
      browser TEXT NOT NULL DEFAULT 'other',
      country TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_visitor ON analytics_events(visitor_hash, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_analytics_admin ON analytics_events(is_admin, created_at DESC)",
    "UPDATE analytics_events SET is_admin = 1 WHERE is_admin = 0 AND user_id IN (SELECT id FROM users WHERE role = 'admin')",
    `CREATE TABLE IF NOT EXISTS test_recordings (
      result_id TEXT PRIMARY KEY REFERENCES test_results(id) ON DELETE CASCADE,
      target_code TEXT NOT NULL,
      events_json TEXT NOT NULL,
      keystroke_count INTEGER NOT NULL DEFAULT 0,
      byte_size INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_recordings_created ON test_recordings(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_results_created ON test_results(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)",
  ];
  for (const sql of securityTables) {
    try {
      await client.run(sql);
    } catch {
      // Safe to ignore if already created
    }
  }
}

async function seedDatabase(client: DbClient): Promise<void> {
  await ensureUserColumns(client);
  const now = new Date().toISOString();
  const env = await getRuntimeEnv();

  // Seed default site settings
  const countSettings = await client.first<{ c: number }>("SELECT COUNT(*) as c FROM site_settings");
  if (!countSettings || Number(countSettings.c) === 0) {
    await client.run(
      "INSERT OR IGNORE INTO site_settings (key, value_json, updated_at, updated_by) VALUES (?, ?, ?, ?)",
      ["config", JSON.stringify(DEFAULT_SITE_SETTINGS), now, "system"]
    );
  }

  // Seed initial GitHub sources
  const countSources = await client.first<{ c: number }>("SELECT COUNT(*) as c FROM github_sources");
  if (!countSources || Number(countSources.c) === 0) {
    for (const s of INITIAL_GITHUB_SOURCES) {
      await client.run(
        `INSERT INTO github_sources (id, language, repo, branch, path_prefix, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [newId(), s.language, s.repo, s.branch, s.pathPrefix, now]
      );
    }
  }

  // Seed initial admin user if none exists (reads Workers secrets or process.env)
  const adminCount = await client.first<{ c: number }>("SELECT COUNT(*) as c FROM users WHERE role = 'admin'");
  if (!adminCount || Number(adminCount.c) === 0) {
    const adminUsername = (env.ADMIN_USERNAME || process.env.ADMIN_USERNAME || "admin").trim();
    const adminEmail = (env.ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@typer.codes").trim().toLowerCase();
    const adminPassword = env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "";
    if (adminPassword.length >= 8) {
      const passwordHash = await hashPassword(adminPassword);
      await client.run(
        `INSERT OR IGNORE INTO users (id, username, email, password_hash, role, preferences_json, created_at)
         VALUES (?, ?, ?, ?, 'admin', ?, ?)`,
        [newId(), adminUsername, adminEmail, passwordHash, JSON.stringify(DEFAULT_PREFERENCES), now]
      );
    }
  }

  // Seed initial welcome announcement
  const annCount = await client.first<{ c: number }>("SELECT COUNT(*) as c FROM announcements");
  if (!annCount || Number(annCount.c) === 0) {
    const adminRow = await client.first<{ id: string }>("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    await client.run(
      `INSERT INTO announcements
       (id, title, message, link_text, link_url, placement, variant, is_active, dismissible, priority, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'both', 'accent', 1, 1, 10, ?, ?, ?)`,
      [
        newId(),
        "welcome to typer.codes",
        "Procedural AST snippets across 28 languages, live GitHub code mode, and Syntax DNA tracking are live.",
        "read how it works",
        "/about",
        adminRow?.id ?? null,
        now,
        now,
      ]
    );
  }
}

export async function getDb(): Promise<DbClient> {
  const env = await getRuntimeEnv();
  if (env.DB) {
    // Production Cloudflare D1: schema migrations & seeds are managed via wrangler d1 execute,
    // so skip per-isolate DDL/seed checks to eliminate ~2s cold-start latency.
    return wrapD1(env.DB);
  }

  const client = await getLocalSqlite();

  if (!globalForDb.__typercodesSeedPromise) {
    globalForDb.__typercodesSeedPromise = seedDatabase(client).catch((err) => {
      globalForDb.__typercodesSeedPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__typercodesSeedPromise;

  if (globalForDb.__typercodesSchemaVersion !== SCHEMA_MIGRATION_VERSION) {
    if (!globalForDb.__typercodesMigrationPromise) {
      globalForDb.__typercodesMigrationPromise = ensureUserColumns(client)
        .then(() => {
          globalForDb.__typercodesSchemaVersion = SCHEMA_MIGRATION_VERSION;
          globalForDb.__typercodesMigrationPromise = undefined;
        })
        .catch((err) => {
          globalForDb.__typercodesMigrationPromise = undefined;
          throw err;
        });
    }
    await globalForDb.__typercodesMigrationPromise;
  }

  return client;
}

export function invalidateSiteSettingsCache(): void {
  globalForDb.__typercodesSettingsCache = undefined;
}

export function invalidateAnnouncementsCache(): void {
  globalForDb.__typercodesAnnCache = undefined;
}

export function invalidateAllDbCaches(): void {
  globalForDb.__typercodesSettingsCache = undefined;
  globalForDb.__typercodesAnnCache = undefined;
}

export function getDbCacheStatus(): {
  settingsCached: boolean;
  announcementsCached: boolean;
  ttlSec: number;
} {
  const now = Date.now();
  return {
    settingsCached: Boolean(
      globalForDb.__typercodesSettingsCache && globalForDb.__typercodesSettingsCache.expiresAt > now
    ),
    announcementsCached: Boolean(
      globalForDb.__typercodesAnnCache && globalForDb.__typercodesAnnCache.expiresAt > now
    ),
    ttlSec: Math.round(CACHE_TTL_MS / 1000),
  };
}

export async function getDbDriver(): Promise<"d1" | "sqlite"> {
  const env = await getRuntimeEnv();
  return env.DB ? "d1" : "sqlite";
}

export function parsePreferences(raw: string | null | undefined): UserPreferences {
  if (!raw) return { ...DEFAULT_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function rowToPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    role: row.role === "admin" ? "admin" : "user",
    bio: String(row.bio ?? ""),
    githubHandle: String(row.github_handle ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    customTag: String(row.custom_tag ?? ""),
    preferences: parsePreferences(typeof row.preferences_json === "string" ? row.preferences_json : null),
    createdAt: String(row.created_at),
  };
}

export function rowToAnnouncement(row: Record<string, unknown>): AnnouncementDTO {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    linkText: row.link_text ? String(row.link_text) : null,
    linkUrl: row.link_url ? String(row.link_url) : null,
    placement: (row.placement as AnnouncementDTO["placement"]) || "both",
    variant: (row.variant as AnnouncementDTO["variant"]) || "accent",
    isActive: Boolean(row.is_active),
    dismissible: Boolean(row.dismissible),
    priority: Number(row.priority ?? 0),
    startsAt: row.starts_at ? String(row.starts_at) : null,
    endsAt: row.ends_at ? String(row.ends_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function rowToGithubSource(row: Record<string, unknown>): GithubSourceDTO {
  return {
    id: String(row.id),
    language: String(row.language) as LanguageId,
    repo: String(row.repo),
    branch: String(row.branch || "main"),
    pathPrefix: String(row.path_prefix ?? ""),
    isActive: Boolean(row.is_active),
    lastFetchedAt: row.last_fetched_at ? String(row.last_fetched_at) : null,
    createdAt: String(row.created_at),
  };
}

export async function getSiteSettings(): Promise<SiteSettingsDTO> {
  const nowMs = Date.now();
  const cached = globalForDb.__typercodesSettingsCache;
  if (cached && cached.expiresAt > nowMs) {
    return cached.data;
  }

  const db = await getDb();
  const row = await db.first<{ value_json: string }>(
    "SELECT value_json FROM site_settings WHERE key = 'config'"
  );
  if (!row) {
    const fallback = { ...DEFAULT_SITE_SETTINGS };
    globalForDb.__typercodesSettingsCache = { data: fallback, expiresAt: nowMs + CACHE_TTL_MS };
    return fallback;
  }
  try {
    const parsed = JSON.parse(row.value_json) as Partial<SiteSettingsDTO>;
    const storedLangs = Array.isArray(parsed.enabledLanguages)
      ? parsed.enabledLanguages
      : DEFAULT_SITE_SETTINGS.enabledLanguages;
    const mergedLangs = Array.from(new Set([...storedLangs, ...NEW_LANGUAGES])) as LanguageId[];
    const result: SiteSettingsDTO = {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      enabledLanguages: mergedLangs,
      generatorDefaults: {
        ...DEFAULT_SITE_SETTINGS.generatorDefaults,
        ...(parsed.generatorDefaults ?? {}),
      },
    };
    globalForDb.__typercodesSettingsCache = { data: result, expiresAt: nowMs + CACHE_TTL_MS };
    return result;
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function getActiveAnnouncements(): Promise<AnnouncementDTO[]> {
  const nowMs = Date.now();
  const cached = globalForDb.__typercodesAnnCache;
  if (cached && cached.expiresAt > nowMs) {
    return cached.data;
  }

  const db = await getDb();
  const now = new Date(nowMs).toISOString();
  const rows = await db.all<Record<string, unknown>>(
    `SELECT * FROM announcements
     WHERE is_active = 1
       AND (starts_at IS NULL OR starts_at = '' OR starts_at <= ?)
       AND (ends_at IS NULL OR ends_at = '' OR ends_at >= ?)
     ORDER BY priority DESC, created_at DESC`,
    [now, now]
  );
  const result = rows.map(rowToAnnouncement);
  globalForDb.__typercodesAnnCache = { data: result, expiresAt: nowMs + CACHE_TTL_MS };
  return result;
}
