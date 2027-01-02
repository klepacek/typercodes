import { SCHEMA_SQL } from "./schema";
import { hashPassword, newId } from "../auth/crypto";
import { getRuntimeEnv, runInBackground, type D1DatabaseLike } from "../env";
import type {
  AnnouncementDTO,
  GithubSourceDTO,
  LanguageId,
  ProfileAvatarRing,
  ProfileBannerPreset,
  ProfileCustomization,
  ProfilePrivacy,
  PublicUser,
  PublishedPartnerThemeDTO,
  SiteSettingsDTO,
  TrollConfig,
  UserPreferences,
} from "../types";
import {
  DEFAULT_CUSTOM_THEME,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE_CUSTOMIZATION,
  DEFAULT_PROFILE_PRIVACY,
  DEFAULT_SEASONAL_SETTINGS,
} from "../types";
import { sanitizeHexColor } from "../themes";
import { coreCodeLanguagesSql } from "../languages";
import { rankedResultsSql } from "../scoring";
import { getPartnerThemeId, sanitizePartnerColors, sanitizePartnerUrl } from "../partnerThemes";
import { sanitizeSeasonalSettings } from "../seasons";
import { LANGUAGES, isValidLanguage } from "../languages";

export const DEFAULT_SITE_SETTINGS: SiteSettingsDTO = {
  siteName: "typer.codes",
  tagline: "code fast",
  maintenanceMode: false,
  registrationOpen: true,
  bannerEnabled: true,
  githubFetcherEnabled: true,
  defaultLanguage: "typescript",
  defaultTheme: "typer-dark",
  enabledLanguages: LANGUAGES.map((l) => l.id),
  supporters: ["Pacewoven", "My girlfriend"],
  donationUrl: "",
  generatorDefaults: {
    includeComments: true,
    includeTypes: true,
    symbolBoost: false,
    defaultLines: 12,
  },
  seasonal: { ...DEFAULT_SEASONAL_SETTINGS },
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
  { language: "r", repo: "tidyverse/dplyr", branch: "main", pathPrefix: "R" },
  { language: "julia", repo: "JuliaLang/julia", branch: "master", pathPrefix: "base" },
  { language: "ocaml", repo: "ocaml/ocaml", branch: "trunk", pathPrefix: "stdlib" },
  { language: "fsharp", repo: "dotnet/fsharp", branch: "main", pathPrefix: "src/FSharp.Core" },
  { language: "clojure", repo: "clojure/clojure", branch: "master", pathPrefix: "src/clj/clojure" },
  { language: "perl", repo: "mojolicious/mojo", branch: "main", pathPrefix: "lib/Mojo" },
  { language: "groovy", repo: "apache/groovy", branch: "master", pathPrefix: "src/main/groovy" },
  { language: "solidity", repo: "OpenZeppelin/openzeppelin-contracts", branch: "master", pathPrefix: "contracts/token" },
  { language: "dockerfile", repo: "docker-library/official-images", branch: "master", pathPrefix: "library" },
  { language: "terraform", repo: "hashicorp/terraform", branch: "main", pathPrefix: "internal" },
  { language: "toml", repo: "toml-lang/toml", branch: "main", pathPrefix: "" },
  { language: "powershell", repo: "PowerShell/PowerShell", branch: "master", pathPrefix: "test" },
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
  "r",
  "julia",
  "ocaml",
  "fsharp",
  "clojure",
  "perl",
  "groovy",
  "solidity",
  "dockerfile",
  "terraform",
  "toml",
  "powershell",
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

const SCHEMA_MIGRATION_VERSION = 19;

const CACHE_TTL_MS = 300_000;
const TROLL_CACHE_TTL_MS = 180_000;
const CHAMPION_CACHE_TTL_MS = 120_000;
const PARTNER_THEME_CACHE_TTL_MS = 300_000;

const globalForDb = globalThis as typeof globalThis & {
  __typercodesSqlite?: NodeSqliteDb;
  __typercodesSeedPromise?: Promise<void>;
  __typercodesSchemaVersion?: number;
  __typercodesMigrationPromise?: Promise<void>;
  __typercodesSettingsCache?: { data: SiteSettingsDTO; expiresAt: number };
  __typercodesAnnCache?: { data: AnnouncementDTO[]; expiresAt: number };
  __typercodesTrollCache?: { data: TrollConfig | null; expiresAt: number };
  __typercodesChampionCache?: { data: string | null; expiresAt: number };
  __typercodesPartnerThemeCache?: { data: PublishedPartnerThemeDTO[]; expiresAt: number };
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
    "ALTER TABLE users ADD COLUMN privacy_json TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE users ADD COLUMN profile_style_json TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE users ADD COLUMN troll_json TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE users ADD COLUMN streak_current INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN streak_longest INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN streak_last_day TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN streak_reminders INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN streak_reminded_day TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE announcements ADD COLUMN category TEXT NOT NULL DEFAULT 'announcement'",
    "ALTER TABLE announcements ADD COLUMN tag TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN discord_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN discord_username TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN discord_linked_at TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN discord_roles_synced_at TEXT NOT NULL DEFAULT ''",
    "CREATE INDEX IF NOT EXISTS idx_users_discord_id ON users(discord_id)",
    "ALTER TABLE users ADD COLUMN last_active_at TEXT",
    "CREATE INDEX IF NOT EXISTS idx_users_last_active_at ON users(last_active_at)",
    "ALTER TABLE users ADD COLUMN is_partner INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN xp INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN is_shadowbanned INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN leaderboard_override TEXT NOT NULL DEFAULT 'auto'",
    "CREATE INDEX IF NOT EXISTS idx_users_leaderboard_override ON users(leaderboard_override)",
    "ALTER TABLE race_participants ADD COLUMN ready INTEGER NOT NULL DEFAULT 0",
  ];
  for (const sql of statements) {
    try {
      await client.run(sql);
    } catch {
      // Column already exists — safe to ignore
    }
  }

  // One-time OG column migration + backfill for accounts created before Feb 1, 2027 UTC
  try {
    await client.run("ALTER TABLE users ADD COLUMN is_og INTEGER NOT NULL DEFAULT 0");
    await client.run(
      "UPDATE users SET is_og = 1 WHERE created_at < '2027-02-01T00:00:00.000Z'"
    );
  } catch {
    // Column already exists — preserve any admin revocations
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
    "DROP TABLE IF EXISTS test_recordings",
    `CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      target_type TEXT NOT NULL CHECK (target_type IN ('user', 'result', 'snippet')),
      target_id TEXT NOT NULL DEFAULT '',
      target_username TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      resolution_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_reports_status_type_created ON reports(status, target_type, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(target_type, target_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_results_lb_ranked ON test_results(is_flagged, mode, sub_mode, language, wpm DESC, accuracy DESC, created_at ASC)",
    "CREATE INDEX IF NOT EXISTS idx_results_user_slot_wpm ON test_results(user_id, language, mode, sub_mode, is_flagged, wpm DESC)",
    "CREATE INDEX IF NOT EXISTS idx_results_user_created ON test_results(user_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC)",
    `CREATE TABLE IF NOT EXISTS email_verification_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE,
      username TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_email_verify_email ON email_verification_codes(email, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_results_created ON test_results(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)",
    `CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      creator_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      creator_name TEXT NOT NULL,
      language TEXT NOT NULL,
      mode TEXT NOT NULL,
      sub_mode TEXT NOT NULL DEFAULT '',
      target_lines INTEGER NOT NULL DEFAULT 12,
      seed INTEGER,
      include_comments INTEGER NOT NULL DEFAULT 1,
      include_types INTEGER NOT NULL DEFAULT 1,
      symbol_boost INTEGER NOT NULL DEFAULT 0,
      custom_code TEXT,
      creator_wpm REAL NOT NULL,
      creator_raw_wpm REAL NOT NULL,
      creator_accuracy REAL NOT NULL,
      creator_consistency REAL NOT NULL DEFAULT 0,
      creator_duration_sec REAL NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS challenge_attempts (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      player_name TEXT NOT NULL,
      wpm REAL NOT NULL,
      raw_wpm REAL NOT NULL,
      accuracy REAL NOT NULL,
      consistency REAL NOT NULL DEFAULT 0,
      duration_sec REAL NOT NULL,
      created_at TEXT NOT NULL
    )`,
    "DROP TABLE IF EXISTS collection_items",
    "DROP TABLE IF EXISTS snippet_collections",
    "CREATE INDEX IF NOT EXISTS idx_challenges_created ON challenges(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_challenge_attempts_board ON challenge_attempts(challenge_id, wpm DESC)",
    `CREATE TABLE IF NOT EXISTS user_banners (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data_url TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS race_rooms (
      code TEXT PRIMARY KEY,
      host_id TEXT NOT NULL,
      language TEXT NOT NULL,
      lines INTEGER NOT NULL DEFAULT 10,
      seed INTEGER NOT NULL,
      snippet TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'countdown', 'racing', 'finished')),
      countdown_ends_at INTEGER,
      started_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS race_participants (
      room_code TEXT NOT NULL REFERENCES race_rooms(code) ON DELETE CASCADE,
      player_id TEXT NOT NULL,
      username TEXT NOT NULL,
      progress_pct REAL NOT NULL DEFAULT 0,
      wpm INTEGER NOT NULL DEFAULT 0,
      accuracy INTEGER NOT NULL DEFAULT 100,
      finished_at INTEGER,
      place INTEGER,
      last_seen_at INTEGER NOT NULL,
      PRIMARY KEY (room_code, player_id)
    )`,
    "CREATE INDEX IF NOT EXISTS idx_race_rooms_updated ON race_rooms(updated_at)",
    `CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (category IN ('inbox', 'notification')),
      tag TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_text TEXT,
      link_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications(user_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_user_notifications_unread ON user_notifications(user_id, is_read)",
    `CREATE TABLE IF NOT EXISTS result_replays (
      result_id TEXT PRIMARY KEY REFERENCES test_results(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      language TEXT NOT NULL,
      mode TEXT NOT NULL,
      sub_mode TEXT NOT NULL DEFAULT '',
      target_code TEXT NOT NULL,
      frames_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_result_replays_user_slot ON result_replays(user_id, language, mode, sub_mode)",
    `CREATE TABLE IF NOT EXISTS partner_themes (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      creator_label TEXT NOT NULL DEFAULT '',
      creator_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      is_light INTEGER NOT NULL DEFAULT 0,
      colors_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'changes_requested', 'approved', 'published', 'archived')),
      version INTEGER NOT NULL DEFAULT 1,
      review_notes TEXT NOT NULL DEFAULT '',
      requested_tokens_json TEXT NOT NULL DEFAULT '[]',
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      submitted_at TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS partner_theme_reviews (
      id TEXT PRIMARY KEY,
      theme_id TEXT NOT NULL REFERENCES partner_themes(id) ON DELETE CASCADE,
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      author_role TEXT NOT NULL CHECK (author_role IN ('partner', 'admin')),
      action TEXT NOT NULL CHECK (action IN ('created', 'submitted', 'comment', 'changes_requested', 'approved', 'published', 'unpublished', 'archived', 'withdrawn')),
      message TEXT NOT NULL DEFAULT '',
      flagged_tokens_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS idx_partner_themes_creator ON partner_themes(creator_user_id, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_partner_themes_status ON partner_themes(status, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_partner_theme_reviews_theme ON partner_theme_reviews(theme_id, created_at ASC)",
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
  globalForDb.__typercodesTrollCache = undefined;
  globalForDb.__typercodesChampionCache = undefined;
  globalForDb.__typercodesPartnerThemeCache = undefined;
}

export function invalidatePartnerThemeCache(): void {
  globalForDb.__typercodesPartnerThemeCache = undefined;
}

export function invalidateGlobalTrollCache(): void {
  globalForDb.__typercodesTrollCache = undefined;
}

export function invalidateChampionCache(): void {
  globalForDb.__typercodesChampionCache = undefined;
  const g = globalThis as typeof globalThis & { __typercodesLeaderboardCache?: Map<string, unknown> };
  g.__typercodesLeaderboardCache?.clear();
}

export async function getLeaderboardChampionUserId(): Promise<string | null> {
  const nowMs = Date.now();
  const cached = globalForDb.__typercodesChampionCache;
  if (cached && cached.expiresAt > nowMs) {
    return cached.data;
  }
  const db = await getDb();
  const row = await db.first<{ user_id: string }>(
    `SELECT r.user_id
     FROM test_results r
     JOIN users u ON u.id = r.user_id
     WHERE ${rankedResultsSql("r")}
       AND ${coreCodeLanguagesSql("r")}
       AND r.user_id IS NOT NULL
       AND u.is_banned = 0
       AND COALESCE(u.is_shadowbanned, 0) = 0
       AND COALESCE(u.leaderboard_override, 'auto') != 'exclude'
       AND (
         COALESCE(u.leaderboard_override, 'auto') = 'include'
         OR (
           u.privacy_json NOT LIKE '%"showOnLeaderboard":false%'
           AND r.user_id IN (
             SELECT er.user_id
             FROM test_results er
             WHERE ${rankedResultsSql("er")} AND er.user_id IS NOT NULL
             GROUP BY er.user_id
             HAVING SUM(er.duration_sec) >= 600
           )
         )
       )
     ORDER BY r.wpm DESC, r.accuracy DESC, r.created_at ASC
     LIMIT 1`
  );
  const userId = row?.user_id ? String(row.user_id) : null;
  globalForDb.__typercodesChampionCache = { data: userId, expiresAt: nowMs + CHAMPION_CACHE_TTL_MS };
  return userId;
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

function sanitizeCustomColors(
  rawCustom: Partial<UserPreferences["customTheme"]> | undefined
): UserPreferences["customTheme"] {
  const err = sanitizeHexColor(rawCustom?.error, DEFAULT_CUSTOM_THEME.error);
  const errExtra = sanitizeHexColor(
    rawCustom?.errorExtra,
    DEFAULT_CUSTOM_THEME.errorExtra ?? "#7a2934"
  );
  return {
    bg: sanitizeHexColor(rawCustom?.bg, DEFAULT_CUSTOM_THEME.bg),
    bgAlt: sanitizeHexColor(rawCustom?.bgAlt, DEFAULT_CUSTOM_THEME.bgAlt),
    main: sanitizeHexColor(rawCustom?.main, DEFAULT_CUSTOM_THEME.main),
    caret: sanitizeHexColor(rawCustom?.caret, DEFAULT_CUSTOM_THEME.caret),
    sub: sanitizeHexColor(rawCustom?.sub, DEFAULT_CUSTOM_THEME.sub),
    subAlt: sanitizeHexColor(rawCustom?.subAlt, DEFAULT_CUSTOM_THEME.subAlt),
    text: sanitizeHexColor(rawCustom?.text, DEFAULT_CUSTOM_THEME.text),
    error: err,
    errorExtra: errExtra,
    colorfulError: sanitizeHexColor(rawCustom?.colorfulError, err),
    colorfulErrorExtra: sanitizeHexColor(rawCustom?.colorfulErrorExtra, errExtra),
  };
}

export function parsePreferences(raw: string | null | undefined): UserPreferences {
  if (!raw) return { ...DEFAULT_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const customTheme = sanitizeCustomColors(parsed.customTheme);
    const favoriteThemes = Array.isArray(parsed.favoriteThemes)
      ? parsed.favoriteThemes
          .filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{1,56}$/.test(x))
          .slice(0, 30)
      : [];
    const savedCustomThemes = Array.isArray(parsed.savedCustomThemes)
      ? parsed.savedCustomThemes
          .filter(
            (item): item is NonNullable<UserPreferences["savedCustomThemes"]>[number] =>
              Boolean(item) &&
              typeof item === "object" &&
              typeof item.name === "string" &&
              item.name.trim().length > 0 &&
              Boolean(item.colors)
          )
          .slice(0, 25)
          .map((item, idx) => ({
            id:
              typeof item.id === "string" && /^[a-zA-Z0-9_-]{2,48}$/.test(item.id)
                ? item.id
                : `custom-${idx + 1}`,
            name: item.name.trim().slice(0, 40),
            colors: sanitizeCustomColors(item.colors),
          }))
      : [];
    const rawBg = parsed.customBackground;
    const rawBgUrl = typeof rawBg?.url === "string" ? rawBg.url.trim().slice(0, 500) : "";
    const safeBgUrl = /^https?:\/\//i.test(rawBgUrl) ? rawBgUrl : "";
    const rawBgFit = rawBg?.fit;
    const safeBgFit =
      rawBgFit === "contain" || rawBgFit === "max" || rawBgFit === "cover"
        ? rawBgFit
        : "cover";
    const safeBgOpacity =
      typeof rawBg?.opacity === "number" && Number.isFinite(rawBg.opacity)
        ? Math.min(1, Math.max(0.05, Math.round(rawBg.opacity * 100) / 100))
        : 0.25;
    const safeBgBlur =
      typeof rawBg?.blur === "number" && Number.isFinite(rawBg.blur)
        ? Math.min(12, Math.max(0, Math.round(rawBg.blur)))
        : 0;
    const rawCf = parsed.customFont;
    const safeCfName =
      typeof rawCf?.name === "string"
        ? rawCf.name.replace(/["'<>\\;{}]/g, "").trim().slice(0, 64)
        : "";
    const rawCfUrl = typeof rawCf?.url === "string" ? rawCf.url.trim().slice(0, 500) : "";
    const safeCfUrl = /^https:\/\//i.test(rawCfUrl) ? rawCfUrl : "";
    const safeCfSource =
      rawCf?.source === "local" ||
      rawCf?.source === "url" ||
      rawCf?.source === "system" ||
      rawCf?.source === "none"
        ? rawCf.source
        : "none";
    const safeFontWeight =
      parsed.fontWeight === 400 || parsed.fontWeight === 500 || parsed.fontWeight === 600
        ? parsed.fontWeight
        : 500;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      customTheme,
      favoriteThemes,
      savedCustomThemes,
      fontWeight: safeFontWeight,
      customFont: {
        name: safeCfName,
        source: safeCfSource,
        url: safeCfUrl,
      },
      customBackground: {
        url: safeBgUrl,
        fit: safeBgFit,
        opacity: safeBgOpacity,
        blur: safeBgBlur,
      },
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function parsePrivacy(raw: string | null | undefined): ProfilePrivacy {
  if (!raw) return { ...DEFAULT_PROFILE_PRIVACY };
  try {
    const p = JSON.parse(raw) as Partial<ProfilePrivacy>;
    return {
      isPrivate: Boolean(p.isPrivate),
      showStats: p.showStats !== false,
      showActivity: p.showActivity !== false,
      showAchievements: p.showAchievements !== false,
      showGithub: p.showGithub !== false,
      showOnLeaderboard: p.showOnLeaderboard !== false,
      showOgTag: p.showOgTag !== false,
    };
  } catch {
    return { ...DEFAULT_PROFILE_PRIVACY };
  }
}

const VALID_AVATAR_RINGS = new Set<ProfileAvatarRing>(["subtle", "accent", "double", "none"]);

export function parseProfileStyle(raw: string | null | undefined): ProfileCustomization {
  if (!raw) return { ...DEFAULT_PROFILE_CUSTOMIZATION };
  try {
    const s = JSON.parse(raw) as Partial<ProfileCustomization>;
    if (!s || typeof s !== "object") return { ...DEFAULT_PROFILE_CUSTOMIZATION };
    const bannerPreset: ProfileBannerPreset = "none";
    const avatarRing: ProfileAvatarRing =
      typeof s.avatarRing === "string" && VALID_AVATAR_RINGS.has(s.avatarRing as ProfileAvatarRing)
        ? (s.avatarRing as ProfileAvatarRing)
        : "subtle";
    const rawAccent = typeof s.accentColor === "string" ? s.accentColor.trim() : "";
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent.toLowerCase() : "";
    const keyboard = typeof s.keyboard === "string" ? s.keyboard.trim().slice(0, 60) : "";
    const rawWebsite = typeof s.website === "string" ? s.website.trim().slice(0, 120) : "";
    const website = /^https?:\/\/.+/i.test(rawWebsite) ? rawWebsite : "";
    const rawTwitter = typeof s.twitterHandle === "string" ? s.twitterHandle.trim().replace(/^@/, "") : "";
    const twitterHandle = /^[a-zA-Z0-9_]{1,32}$/.test(rawTwitter) ? rawTwitter : "";
    const favoriteLang: LanguageId | "" =
      typeof s.favoriteLang === "string" && s.favoriteLang && isValidLanguage(s.favoriteLang)
        ? (s.favoriteLang as LanguageId)
        : "";
    const featuredBadgeId =
      typeof s.featuredBadgeId === "string" ? s.featuredBadgeId.trim().slice(0, 40) : "";
    const pinnedQuote = typeof s.pinnedQuote === "string" ? s.pinnedQuote.trim().slice(0, 80) : "";

    return {
      bannerPreset,
      accentColor,
      avatarRing,
      keyboard,
      website,
      twitterHandle,
      favoriteLang,
      featuredBadgeId,
      pinnedQuote,
    };
  } catch {
    return { ...DEFAULT_PROFILE_CUSTOMIZATION };
  }
}

export function parseTroll(raw: string | null | undefined): TrollConfig | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as TrollConfig;
    if (!t || typeof t !== "object") return null;
    if (t.expiresAt && new Date(t.expiresAt).getTime() <= Date.now()) {
      return null;
    }
    const hasEffect = Boolean(
      t.forceFunbox ||
        t.forceTheme ||
        t.upsideDown ||
        t.comicFont ||
        t.tinyText ||
        t.giantText ||
        t.runawayRestart ||
        t.swapKeys ||
        t.flashbang ||
        t.dvdLogo ||
        t.blurPulse ||
        t.rainbowChaos ||
        t.fakeLag ||
        t.bannerText ||
        t.popupMessage
    );
    return hasEffect ? t : null;
  } catch {
    return null;
  }
}

export async function getGlobalTroll(): Promise<TrollConfig | null> {
  const nowMs = Date.now();
  const cached = globalForDb.__typercodesTrollCache;
  if (cached && cached.expiresAt > nowMs) {
    if (cached.data?.expiresAt && new Date(cached.data.expiresAt).getTime() <= nowMs) {
      globalForDb.__typercodesTrollCache = { data: null, expiresAt: nowMs + TROLL_CACHE_TTL_MS };
      return null;
    }
    return cached.data;
  }
  const db = await getDb();
  const row = await db.first<{ value_json: string }>(
    "SELECT value_json FROM site_settings WHERE key = 'global_troll'"
  );
  const parsed = row ? parseTroll(row.value_json) : null;
  globalForDb.__typercodesTrollCache = { data: parsed, expiresAt: nowMs + TROLL_CACHE_TTL_MS };
  return parsed;
}

export function rowToPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    role: row.role === "admin" ? "admin" : "user",
    isOg: Boolean(row.is_og),
    isPartner: Boolean(row.is_partner),
    bio: String(row.bio ?? ""),
    githubHandle: String(row.github_handle ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    customTag: String(row.custom_tag ?? ""),
    preferences: parsePreferences(typeof row.preferences_json === "string" ? row.preferences_json : null),
    privacy: parsePrivacy(typeof row.privacy_json === "string" ? row.privacy_json : null),
    profileStyle: parseProfileStyle(
      typeof row.profile_style_json === "string" ? row.profile_style_json : null
    ),
    troll: parseTroll(typeof row.troll_json === "string" ? row.troll_json : null),
    streakCurrent: Math.max(0, Number(row.streak_current ?? 0)),
    streakLongest: Math.max(0, Number(row.streak_longest ?? 0)),
    streakLastDay: String(row.streak_last_day ?? ""),
    streakReminders: Boolean(row.streak_reminders),
    discordId: String(row.discord_id ?? ""),
    discordUsername: String(row.discord_username ?? ""),
    discordLinkedAt: String(row.discord_linked_at ?? ""),
    discordRolesSyncedAt: String(row.discord_roles_synced_at ?? ""),
    totpEnabled: Boolean(row.totp_enabled),
    xp: Math.max(0, Number(row.xp ?? 0)),
    createdAt: String(row.created_at),
  };
}

export function rowToAnnouncement(row: Record<string, unknown>): AnnouncementDTO {
  const rawCat = String(row.category || "announcement");
  const category: AnnouncementDTO["category"] =
    rawCat === "inbox" || rawCat === "notification" ? rawCat : "announcement";
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    linkText: row.link_text ? String(row.link_text) : null,
    linkUrl: row.link_url ? String(row.link_url) : null,
    placement: (row.placement as AnnouncementDTO["placement"]) || "both",
    variant: (row.variant as AnnouncementDTO["variant"]) || "accent",
    category,
    tag: String(row.tag ?? ""),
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
  const db = await getDb();

  // D1 is shared across Cloudflare Worker isolates, but this module-level cache is not.
  // Caching D1 settings can therefore serve different snapshots depending on which
  // isolate handles a request. Keep the short-lived cache only for local SQLite.
  if (db.driver === "sqlite") {
    const cached = globalForDb.__typercodesSettingsCache;
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }
  }
  const row = await db.first<{ value_json: string }>(
    "SELECT value_json FROM site_settings WHERE key = 'config'"
  );
  if (!row) {
    const fallback = { ...DEFAULT_SITE_SETTINGS };
    if (db.driver === "sqlite") {
      globalForDb.__typercodesSettingsCache = { data: fallback, expiresAt: nowMs + CACHE_TTL_MS };
    }
    return fallback;
  }
  try {
    const parsed = JSON.parse(row.value_json) as Partial<SiteSettingsDTO>;
    const storedLangs = Array.isArray(parsed.enabledLanguages)
      ? parsed.enabledLanguages
      : DEFAULT_SITE_SETTINGS.enabledLanguages;
    const mergedLangs = Array.from(new Set([...storedLangs, ...NEW_LANGUAGES])) as LanguageId[];
    const supporters = Array.isArray(parsed.supporters)
      ? parsed.supporters.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      : DEFAULT_SITE_SETTINGS.supporters;
    const donationUrl = typeof parsed.donationUrl === "string" ? parsed.donationUrl.trim() : "";
    const result: SiteSettingsDTO = {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      enabledLanguages: mergedLangs,
      supporters,
      donationUrl,
      generatorDefaults: {
        ...DEFAULT_SITE_SETTINGS.generatorDefaults,
        ...(parsed.generatorDefaults ?? {}),
      },
      seasonal: sanitizeSeasonalSettings(parsed.seasonal, DEFAULT_SEASONAL_SETTINGS),
    };
    if (db.driver === "sqlite") {
      globalForDb.__typercodesSettingsCache = { data: result, expiresAt: nowMs + CACHE_TTL_MS };
    }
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

export async function getPublishedPartnerThemes(): Promise<PublishedPartnerThemeDTO[]> {
  const nowMs = Date.now();
  try {
    const db = await getDb();
    // D1 is shared across Worker isolates; keep the in-memory TTL cache only for local SQLite
    // so publishing/unpublishing a theme takes effect immediately across all edge isolates.
    if (db.driver === "sqlite") {
      const cached = globalForDb.__typercodesPartnerThemeCache;
      if (cached && cached.expiresAt > nowMs) {
        return cached.data;
      }
    }
    const rows = await db.all<Record<string, unknown>>(
      `SELECT id, slug, name, creator_label, creator_url, description, is_light, colors_json, published_at
       FROM partner_themes
       WHERE status = 'published'
       ORDER BY published_at DESC, name ASC`
    );
    const result: PublishedPartnerThemeDTO[] = rows.map((row) => {
      const slug = String(row.slug ?? "");
      return {
        id: getPartnerThemeId(slug),
        slug,
        name: String(row.name ?? slug),
        creatorLabel: String(row.creator_label ?? ""),
        creatorUrl: sanitizePartnerUrl(row.creator_url),
        description: String(row.description ?? ""),
        isLight: Boolean(row.is_light),
        colors: sanitizePartnerColors(row.colors_json),
        publishedAt: row.published_at ? String(row.published_at) : null,
      };
    });
    if (db.driver === "sqlite") {
      globalForDb.__typercodesPartnerThemeCache = {
        data: result,
        expiresAt: nowMs + PARTNER_THEME_CACHE_TTL_MS,
      };
    }
    return result;
  } catch {
    return [];
  }
}

const ACTIVITY_THROTTLE_MS = 60_000;
const ACTIVITY_CACHE_MAX = 500;
const globalForActivity = globalThis as typeof globalThis & {
  __typercodesActivityTouchMap?: Map<string, number>;
};

export function touchUserActivity(userId: string): void {
  if (!userId) return;
  if (!globalForActivity.__typercodesActivityTouchMap) {
    globalForActivity.__typercodesActivityTouchMap = new Map();
  }
  const map = globalForActivity.__typercodesActivityTouchMap;
  const nowMs = Date.now();
  const prev = map.get(userId);
  if (prev && nowMs - prev < ACTIVITY_THROTTLE_MS) {
    return;
  }
  if (map.size >= ACTIVITY_CACHE_MAX) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(userId, nowMs);

  const iso = new Date(nowMs).toISOString();
  void runInBackground(
    (async () => {
      const db = await getDb();
      await db.run("UPDATE users SET last_active_at = ? WHERE id = ?", [iso, userId]);
    })().catch(() => undefined)
  );
}
