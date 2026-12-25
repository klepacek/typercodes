import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "./schema";
import { hashPassword, newId } from "../auth/crypto";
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
];

const globalForDb = globalThis as typeof globalThis & {
  __typercodesDb?: DatabaseSync;
};

export function plain<T>(row: unknown): T | null {
  if (!row || typeof row !== "object") return null;
  return { ...(row as Record<string, unknown>) } as T;
}

export function plainAll<T>(rows: unknown[]): T[] {
  return rows.map((row) => ({ ...(row as Record<string, unknown>) }) as T);
}

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || "typercodes.db";
  if (path.isAbsolute(configured)) return configured;
  const base = path.basename(configured);
  return path.join(process.cwd(), "data", base);
}

function seedDatabase(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // Seed default site settings
  const countSettings = plain<{ c: number }>(
    db.prepare("SELECT COUNT(*) as c FROM site_settings").get()
  );
  if (!countSettings || countSettings.c === 0) {
    const insertSetting = db.prepare(
      "INSERT OR IGNORE INTO site_settings (key, value_json, updated_at, updated_by) VALUES (?, ?, ?, ?)"
    );
    insertSetting.run("config", JSON.stringify(DEFAULT_SITE_SETTINGS), now, "system");
  }

  // Seed initial GitHub sources (managed dynamically from Admin Panel)
  const countSources = plain<{ c: number }>(
    db.prepare("SELECT COUNT(*) as c FROM github_sources").get()
  );
  if (!countSources || countSources.c === 0) {
    const insertSource = db.prepare(
      `INSERT INTO github_sources (id, language, repo, branch, path_prefix, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    );
    for (const s of INITIAL_GITHUB_SOURCES) {
      insertSource.run(newId(), s.language, s.repo, s.branch, s.pathPrefix, now);
    }
  }

  // Seed admin user if none exists
  const adminCount = plain<{ c: number }>(
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get()
  );
  if (!adminCount || adminCount.c === 0) {
    const adminUsername = (process.env.ADMIN_USERNAME || "admin").trim();
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@typer.codes").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    if (adminPassword.length >= 8) {
      db.prepare(
        `INSERT OR IGNORE INTO users (id, username, email, password_hash, role, preferences_json, created_at)
         VALUES (?, ?, ?, ?, 'admin', ?, ?)`
      ).run(
        newId(),
        adminUsername,
        adminEmail,
        hashPassword(adminPassword),
        JSON.stringify(DEFAULT_PREFERENCES),
        now
      );
    }
  }

  // Seed welcome announcement on first run
  const annCount = plain<{ c: number }>(
    db.prepare("SELECT COUNT(*) as c FROM announcements").get()
  );
  if (!annCount || annCount.c === 0) {
    const adminRow = plain<{ id: string }>(
      db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get()
    );
    db.prepare(
      `INSERT INTO announcements
       (id, title, message, link_text, link_url, placement, variant, is_active, dismissible, priority, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'both', 'accent', 1, 1, 10, ?, ?, ?)`
    ).run(
      newId(),
      "welcome to typer.codes",
      "Procedural AST snippets across 14 languages, live GitHub code mode, and Syntax DNA tracking are live.",
      "read how it works",
      "/about",
      adminRow?.id ?? null,
      now,
      now
    );
  }
}

export function getDb(): DatabaseSync {
  if (globalForDb.__typercodesDb) {
    return globalForDb.__typercodesDb;
  }

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA_SQL);

  // Safe additive migration for existing SQLite databases
  try {
    db.exec("ALTER TABLE test_results ADD COLUMN bigrams_json TEXT NOT NULL DEFAULT '[]';");
  } catch {
    // Column already exists
  }

  seedDatabase(db);

  globalForDb.__typercodesDb = db;
  return db;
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

export function getSiteSettings(): SiteSettingsDTO {
  const db = getDb();
  const row = plain<{ value_json: string }>(
    db.prepare("SELECT value_json FROM site_settings WHERE key = 'config'").get()
  );
  if (!row) return { ...DEFAULT_SITE_SETTINGS };
  try {
    const parsed = JSON.parse(row.value_json) as Partial<SiteSettingsDTO>;
    const rawEnabled = parsed.enabledLanguages ?? DEFAULT_SITE_SETTINGS.enabledLanguages;
    const drillExtras: LanguageId[] = ["regex", "cli", "json"];
    const mergedEnabled = [...rawEnabled];
    for (const extra of drillExtras) {
      if (!mergedEnabled.includes(extra) && parsed.enabledLanguages && parsed.enabledLanguages.length >= 14) {
        mergedEnabled.push(extra);
      }
    }
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      enabledLanguages: mergedEnabled,
      generatorDefaults: {
        ...DEFAULT_SITE_SETTINGS.generatorDefaults,
        ...(parsed.generatorDefaults ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export function getActiveAnnouncements(): AnnouncementDTO[] {
  const db = getDb();
  const now = new Date().toISOString();
  const rows = plainAll<Record<string, unknown>>(
    db
      .prepare(
        `SELECT * FROM announcements
         WHERE is_active = 1
           AND (starts_at IS NULL OR starts_at = '' OR starts_at <= ?)
           AND (ends_at IS NULL OR ends_at = '' OR ends_at >= ?)
         ORDER BY priority DESC, created_at DESC`
      )
      .all(now, now)
  );
  return rows.map(rowToAnnouncement);
}
