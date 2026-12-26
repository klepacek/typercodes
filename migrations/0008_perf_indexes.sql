CREATE INDEX IF NOT EXISTS idx_results_created ON test_results(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
