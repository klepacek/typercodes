export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_og INTEGER NOT NULL DEFAULT 0,
  is_partner INTEGER NOT NULL DEFAULT 0,
  is_banned INTEGER NOT NULL DEFAULT 0,
  is_shadowbanned INTEGER NOT NULL DEFAULT 0,
  ban_reason TEXT NOT NULL DEFAULT '',
  custom_tag TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  github_handle TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  level_override TEXT NOT NULL DEFAULT '',
  granted_achievements_json TEXT NOT NULL DEFAULT '[]',
  revoked_achievements_json TEXT NOT NULL DEFAULT '[]',
  preferences_json TEXT NOT NULL DEFAULT '{}',
  privacy_json TEXT NOT NULL DEFAULT '{}',
  profile_style_json TEXT NOT NULL DEFAULT '{}',
  troll_json TEXT NOT NULL DEFAULT '{}',
  streak_current INTEGER NOT NULL DEFAULT 0,
  streak_longest INTEGER NOT NULL DEFAULT 0,
  streak_last_day TEXT NOT NULL DEFAULT '',
  streak_reminders INTEGER NOT NULL DEFAULT 0,
  streak_reminded_day TEXT NOT NULL DEFAULT '',
  discord_id TEXT NOT NULL DEFAULT '',
  discord_username TEXT NOT NULL DEFAULT '',
  discord_linked_at TEXT NOT NULL DEFAULT '',
  discord_roles_synced_at TEXT NOT NULL DEFAULT '',
  totp_secret TEXT NOT NULL DEFAULT '',
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  totp_recovery_hashes_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  last_login_at TEXT,
  last_active_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  mfa_verified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS test_results (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  language TEXT NOT NULL,
  mode TEXT NOT NULL,
  sub_mode TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'procedural',
  wpm REAL NOT NULL,
  raw_wpm REAL NOT NULL,
  cpm REAL NOT NULL,
  accuracy REAL NOT NULL,
  consistency REAL NOT NULL,
  chars_correct INTEGER NOT NULL,
  chars_incorrect INTEGER NOT NULL,
  chars_extra INTEGER NOT NULL,
  chars_missed INTEGER NOT NULL,
  duration_sec REAL NOT NULL,
  syntax_dna_json TEXT NOT NULL DEFAULT '[]',
  bigrams_json TEXT NOT NULL DEFAULT '[]',
  is_flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  daily_date TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_text TEXT,
  link_url TEXT,
  placement TEXT NOT NULL DEFAULT 'both' CHECK (placement IN ('banner', 'inbox', 'both')),
  variant TEXT NOT NULL DEFAULT 'accent' CHECK (variant IN ('accent', 'info', 'warning', 'release')),
  category TEXT NOT NULL DEFAULT 'announcement',
  tag TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  dismissible INTEGER NOT NULL DEFAULT 1,
  priority INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT,
  ends_at TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS github_sources (
  id TEXT PRIMARY KEY,
  language TEXT NOT NULL,
  repo TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT 'main',
  path_prefix TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  last_fetched_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS snippet_cache (
  id TEXT PRIMARY KEY,
  language TEXT NOT NULL,
  repo TEXT NOT NULL,
  file_path TEXT NOT NULL,
  sha TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(provider, provider_user_id)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS analytics_events (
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
);

CREATE TABLE IF NOT EXISTS email_verification_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  username TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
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
);

CREATE TABLE IF NOT EXISTS challenge_attempts (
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
);

CREATE TABLE IF NOT EXISTS user_banners (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data_url TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS race_rooms (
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
);

CREATE TABLE IF NOT EXISTS race_participants (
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
);

CREATE TABLE IF NOT EXISTS user_notifications (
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
);

CREATE TABLE IF NOT EXISTS partner_themes (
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
);

CREATE TABLE IF NOT EXISTS partner_theme_reviews (
  id TEXT PRIMARY KEY,
  theme_id TEXT NOT NULL REFERENCES partner_themes(id) ON DELETE CASCADE,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('partner', 'admin')),
  action TEXT NOT NULL CHECK (action IN ('created', 'submitted', 'comment', 'changes_requested', 'approved', 'published', 'unpublished', 'archived', 'withdrawn')),
  message TEXT NOT NULL DEFAULT '',
  flagged_tokens_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discord_giveaways (
  id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL DEFAULT '',
  prize TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom_theme',
  note TEXT NOT NULL DEFAULT '',
  winner_count INTEGER NOT NULL DEFAULT 1,
  host_discord_id TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  winners_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discord_giveaway_entries (
  giveaway_id TEXT NOT NULL REFERENCES discord_giveaways(id) ON DELETE CASCADE,
  discord_user_id TEXT NOT NULL,
  discord_username TEXT NOT NULL DEFAULT '',
  entered_at TEXT NOT NULL,
  PRIMARY KEY (giveaway_id, discord_user_id)
);

CREATE TABLE IF NOT EXISTS reports (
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
);

CREATE INDEX IF NOT EXISTS idx_reports_status_type_created ON reports(status, target_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_lb_ranked ON test_results(is_flagged, mode, sub_mode, language, wpm DESC, accuracy DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_results_user_slot_wpm ON test_results(user_id, language, mode, sub_mode, is_flagged, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_results_user_created ON test_results(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friends_status_users ON user_friends(status, user_id, friend_id);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_leaderboard ON test_results(language, mode, sub_mode, is_flagged, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_results_user ON test_results(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_daily ON test_results(daily_date, language, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_results_created ON test_results(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_announcements_active ON announcements(is_active, placement, priority DESC);
CREATE INDEX IF NOT EXISTS idx_github_sources_lang ON github_sources(language, is_active);
CREATE INDEX IF NOT EXISTS idx_snippet_cache_lang ON snippet_cache(language, fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reset_tokens_hash ON password_reset_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_reset_tokens_user ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_visitor ON analytics_events(visitor_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_admin ON analytics_events(is_admin, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_verify_email ON email_verification_codes(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_challenges_created ON challenges(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_challenge_attempts_board ON challenge_attempts(challenge_id, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_race_rooms_updated ON race_rooms(updated_at);
CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_notifications_unread ON user_notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_partner_themes_creator ON partner_themes(creator_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_themes_status ON partner_themes(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_theme_reviews_theme ON partner_theme_reviews(theme_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_discord_giveaways_status ON discord_giveaways(status, ends_at);
CREATE INDEX IF NOT EXISTS idx_analytics_country ON analytics_events(country);
CREATE INDEX IF NOT EXISTS idx_results_flagged ON test_results(is_flagged, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_global_lb ON test_results(is_flagged, mode, sub_mode, wpm DESC, accuracy DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_results_user_ranked ON test_results(user_id, is_flagged, mode, sub_mode, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_users_discord ON users(discord_id);
`;
