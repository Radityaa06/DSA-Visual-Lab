-- TraceLab Phase 6: Student Learning Intelligence, Spaced Revision, Community and Scheduler reliability.
ALTER TABLE scheduled_publications ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE scheduled_publications ADD COLUMN last_error TEXT;
ALTER TABLE scheduled_publications ADD COLUMN last_attempt_at TEXT;

CREATE TABLE IF NOT EXISTS learning_activity (
  id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject_code TEXT, topic_key TEXT,
  activity_type TEXT NOT NULL, duration_seconds INTEGER NOT NULL DEFAULT 0, score REAL,
  metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_learning_user_created ON learning_activity(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_user_topic ON learning_activity(user_id, subject_code, topic_key, activity_type);

CREATE TABLE IF NOT EXISTS revision_cards (
  id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject_code TEXT NOT NULL, topic_key TEXT NOT NULL,
  prompt TEXT NOT NULL, answer TEXT NOT NULL, due_at TEXT NOT NULL, interval_days INTEGER NOT NULL DEFAULT 0,
  ease_factor REAL NOT NULL DEFAULT 2.5, repetitions INTEGER NOT NULL DEFAULT 0, lapses INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at TEXT, source_content_id TEXT, source_updated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_revision_card_identity ON revision_cards(user_id, subject_code, topic_key, prompt);
CREATE INDEX IF NOT EXISTS idx_revision_due ON revision_cards(user_id, due_at);

CREATE TABLE IF NOT EXISTS community_discussions (
  id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, author_name TEXT NOT NULL, subject_code TEXT NOT NULL,
  topic_key TEXT, title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_discussions_course_status ON community_discussions(subject_code, status, created_at DESC);
CREATE TABLE IF NOT EXISTS community_votes (
  user_id TEXT NOT NULL, discussion_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(user_id, discussion_id)
);
CREATE TABLE IF NOT EXISTS community_reports (
  id TEXT PRIMARY KEY NOT NULL, discussion_id TEXT NOT NULL, reporter_id TEXT NOT NULL,
  reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_community_report_unique ON community_reports(discussion_id, reporter_id);
CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(status, created_at DESC);
