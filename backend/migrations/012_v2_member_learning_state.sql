CREATE TABLE IF NOT EXISTS member_learning_state (
  user_id TEXT PRIMARY KEY NOT NULL,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  last_topic_json TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_topic_progress (
  user_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, subject_code, topic_key)
);

CREATE INDEX IF NOT EXISTS idx_member_progress_user_course
  ON member_topic_progress(user_id, subject_code);

CREATE TABLE IF NOT EXISTS member_topic_bookmarks (
  user_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  unit_index INTEGER NOT NULL,
  topic_index INTEGER NOT NULL,
  topic_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, subject_code, unit_index, topic_index)
);

CREATE INDEX IF NOT EXISTS idx_member_bookmarks_user
  ON member_topic_bookmarks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_state_migrations (
  user_id TEXT NOT NULL,
  migration_key TEXT NOT NULL,
  source_updated_at TEXT,
  source_sha256 TEXT,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, migration_key)
);
