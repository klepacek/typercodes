CREATE TABLE IF NOT EXISTS test_recordings (
  result_id TEXT PRIMARY KEY REFERENCES test_results(id) ON DELETE CASCADE,
  target_code TEXT NOT NULL,
  events_json TEXT NOT NULL,
  keystroke_count INTEGER NOT NULL DEFAULT 0,
  byte_size INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recordings_created ON test_recordings(created_at DESC);
