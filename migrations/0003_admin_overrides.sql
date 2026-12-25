-- Admin overrides for typing rank and achievements
ALTER TABLE users ADD COLUMN level_override TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN granted_achievements_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN revoked_achievements_json TEXT NOT NULL DEFAULT '[]';
