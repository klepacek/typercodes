CREATE TABLE IF NOT EXISTS user_friends (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  requester_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);

CREATE INDEX IF NOT EXISTS idx_user_friends_u1 ON user_friends(user_id, status);
CREATE INDEX IF NOT EXISTS idx_user_friends_u2 ON user_friends(friend_id, status);
