ALTER TABLE users ADD COLUMN discord_id TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN discord_username TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN discord_linked_at TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN discord_roles_synced_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_users_discord_id ON users(discord_id);
