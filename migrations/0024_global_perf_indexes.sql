CREATE INDEX IF NOT EXISTS idx_results_global_lb ON test_results(is_flagged, mode, sub_mode, wpm DESC, accuracy DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_results_user_ranked ON test_results(user_id, is_flagged, mode, sub_mode, wpm DESC);
CREATE INDEX IF NOT EXISTS idx_users_discord ON users(discord_id);
