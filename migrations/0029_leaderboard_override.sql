-- Admin override to force-include or exclude users on leaderboards ('auto' | 'include' | 'exclude')
ALTER TABLE users ADD COLUMN leaderboard_override TEXT NOT NULL DEFAULT 'auto';
CREATE INDEX IF NOT EXISTS idx_users_leaderboard_override ON users(leaderboard_override);
