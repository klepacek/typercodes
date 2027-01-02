-- Reporting system, shadowbanning, race readiness, and composite D1 performance indexes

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

ALTER TABLE users ADD COLUMN is_shadowbanned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE race_participants ADD COLUMN ready INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_reports_status_type_created ON reports(status, target_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_results_lb_ranked ON test_results(is_flagged, mode, sub_mode, language, wpm DESC, accuracy DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_results_user_slot_wpm ON test_results(user_id, language, mode, sub_mode, is_flagged, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_results_user_created ON test_results(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friends_status_users ON user_friends(status, user_id, friend_id);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);
