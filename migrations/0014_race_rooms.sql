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

CREATE INDEX IF NOT EXISTS idx_race_rooms_updated ON race_rooms(updated_at);
