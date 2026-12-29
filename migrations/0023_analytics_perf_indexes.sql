CREATE INDEX IF NOT EXISTS idx_analytics_country ON analytics_events(country);
CREATE INDEX IF NOT EXISTS idx_results_flagged ON test_results(is_flagged, created_at DESC);
