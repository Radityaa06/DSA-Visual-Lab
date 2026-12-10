-- TraceLab / DSA Visual Lab Database Schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS subjects (
  subject_code TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 0,
  published_version_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subject_content_versions (
  version_id TEXT PRIMARY KEY,
  subject_code TEXT NOT NULL REFERENCES subjects(subject_code) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  content_json TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  source_commit TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(subject_code, version_number)
);

CREATE TABLE IF NOT EXISTS user_progress (
  client_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (client_id, subject_code, topic_key)
);

CREATE TABLE IF NOT EXISTS user_bookmarks (
  client_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  unit_index INTEGER NOT NULL,
  topic_index INTEGER NOT NULL,
  topic_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (client_id, subject_code, unit_index, topic_index)
);
