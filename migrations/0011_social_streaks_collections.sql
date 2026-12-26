ALTER TABLE users ADD COLUMN streak_current INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN streak_longest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN streak_last_day TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN streak_reminders INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN streak_reminded_day TEXT NOT NULL DEFAULT '';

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

CREATE TABLE IF NOT EXISTS snippet_collections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  play_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_items (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL REFERENCES snippet_collections(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  code TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_challenges_created ON challenges(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_challenge_attempts_board ON challenge_attempts(challenge_id, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_collections_public ON snippet_collections(is_public, play_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_collections_owner ON snippet_collections(owner_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_collection_items_order ON collection_items(collection_id, position ASC);
