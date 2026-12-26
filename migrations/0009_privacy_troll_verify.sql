DROP TABLE IF EXISTS test_recordings;
ALTER TABLE users ADD COLUMN privacy_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN troll_json TEXT NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS email_verification_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  username TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_verify_email ON email_verification_codes(email, created_at DESC);
