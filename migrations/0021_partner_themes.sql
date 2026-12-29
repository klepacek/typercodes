ALTER TABLE users ADD COLUMN is_partner INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS partner_themes (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  creator_label TEXT NOT NULL DEFAULT '',
  creator_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_light INTEGER NOT NULL DEFAULT 0,
  colors_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'changes_requested', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  review_notes TEXT NOT NULL DEFAULT '',
  requested_tokens_json TEXT NOT NULL DEFAULT '[]',
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  submitted_at TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS partner_theme_reviews (
  id TEXT PRIMARY KEY,
  theme_id TEXT NOT NULL REFERENCES partner_themes(id) ON DELETE CASCADE,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('partner', 'admin')),
  action TEXT NOT NULL CHECK (action IN ('created', 'submitted', 'comment', 'changes_requested', 'approved', 'published', 'unpublished', 'archived', 'withdrawn')),
  message TEXT NOT NULL DEFAULT '',
  flagged_tokens_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_partner_themes_creator ON partner_themes(creator_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_themes_status ON partner_themes(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_theme_reviews_theme ON partner_theme_reviews(theme_id, created_at ASC);
