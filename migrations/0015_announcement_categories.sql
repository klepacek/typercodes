ALTER TABLE announcements ADD COLUMN category TEXT NOT NULL DEFAULT 'announcement';
ALTER TABLE announcements ADD COLUMN tag TEXT NOT NULL DEFAULT '';
