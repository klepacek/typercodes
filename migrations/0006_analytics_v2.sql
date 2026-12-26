ALTER TABLE analytics_events ADD COLUMN session_id TEXT NOT NULL DEFAULT '';
ALTER TABLE analytics_events ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_admin ON analytics_events(is_admin, created_at DESC);
UPDATE analytics_events
  SET is_admin = 1
  WHERE user_id IN (SELECT id FROM users WHERE role = 'admin');
