ALTER TABLE users ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;

UPDATE users
SET xp = COALESCE((
  SELECT CAST(SUM(MAX(5, ROUND(r.duration_sec * 2) - ROUND(MAX(0, 100 - r.accuracy) * 2.2))) AS INTEGER)
  FROM test_results r
  WHERE r.user_id = users.id AND r.is_flagged = 0 AND r.mode NOT IN ('custom', 'zen')
), 0)
WHERE xp = 0;
