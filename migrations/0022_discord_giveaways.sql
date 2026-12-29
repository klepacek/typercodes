CREATE TABLE IF NOT EXISTS discord_giveaways (
  id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL DEFAULT '',
  prize TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom_theme',
  note TEXT NOT NULL DEFAULT '',
  winner_count INTEGER NOT NULL DEFAULT 1,
  host_discord_id TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  winners_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_discord_giveaways_status ON discord_giveaways(status, ends_at);

CREATE TABLE IF NOT EXISTS discord_giveaway_entries (
  giveaway_id TEXT NOT NULL REFERENCES discord_giveaways(id) ON DELETE CASCADE,
  discord_user_id TEXT NOT NULL,
  discord_username TEXT NOT NULL DEFAULT '',
  entered_at TEXT NOT NULL,
  PRIMARY KEY (giveaway_id, discord_user_id)
);
