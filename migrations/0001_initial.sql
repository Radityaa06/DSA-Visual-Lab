-- TraceLab initial schema (preparation only; not applied to any database).
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS subjects (
  subject_code TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  published_version_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS subject_content_versions (
  version_id TEXT PRIMARY KEY,
  subject_code TEXT NOT NULL,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  content_json TEXT NOT NULL CHECK (json_valid(content_json)),
  source_commit TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (subject_code, version_number),
  FOREIGN KEY (subject_code) REFERENCES subjects(subject_code) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_subject_versions_subject
  ON subject_content_versions(subject_code, version_number DESC);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_identity TEXT NOT NULL,
  action TEXT NOT NULL,
  subject_code TEXT,
  version_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (subject_code) REFERENCES subjects(subject_code) ON DELETE RESTRICT,
  FOREIGN KEY (version_id) REFERENCES subject_content_versions(version_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created
  ON admin_audit_log(created_at DESC);

-- published_version_id is intentionally not declared as a foreign key here:
-- it references subject_content_versions, while that table already references
-- subjects. The Worker must enforce that the selected version belongs to the
-- same subject and has status='published' in one D1 batch operation.


-- Test admin controls (applied only to tracelab-course-test on 2026-12-04).
ALTER TABLE subjects ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1));

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY,
  setting_json TEXT NOT NULL CHECK (json_valid(setting_json)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  announcement_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  starts_at TEXT,
  ends_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_announcements_active ON announcements(is_active, starts_at, ends_at);
