ALTER TABLE users ADD COLUMN last_active_at TEXT;
CREATE INDEX IF NOT EXISTS idx_users_last_active_at ON users(last_active_at);
