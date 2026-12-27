CREATE TABLE IF NOT EXISTS result_replays (
  result_id TEXT PRIMARY KEY REFERENCES test_results(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  mode TEXT NOT NULL,
  sub_mode TEXT NOT NULL DEFAULT '',
  target_code TEXT NOT NULL,
  frames_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_result_replays_user_slot
  ON result_replays(user_id, language, mode, sub_mode);
