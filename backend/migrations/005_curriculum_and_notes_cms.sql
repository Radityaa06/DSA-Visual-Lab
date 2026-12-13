-- Phase 2: Course & Curriculum Manager and Universal Notes & Content Studio

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  subject_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  semester_id TEXT NOT NULL DEFAULT 'sem-1',
  semester_label TEXT NOT NULL DEFAULT 'Sem 1',
  tag TEXT NOT NULL DEFAULT 'Core',
  color TEXT NOT NULL DEFAULT '#2563eb',
  display_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  is_archived INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_courses_order ON courses(is_archived, display_order);

CREATE TABLE IF NOT EXISTS course_units (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  unit_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_course_units_course ON course_units(course_id, display_order);

CREATE TABLE IF NOT EXISTS course_topics (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  unit_index INTEGER NOT NULL,
  topic_index INTEGER NOT NULL,
  topic_key TEXT NOT NULL,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  prerequisites_json TEXT NOT NULL DEFAULT '[]',
  display_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_course_topics_unique_key ON course_topics(course_id, topic_key);
CREATE INDEX IF NOT EXISTS idx_course_topics_unit ON course_topics(unit_id, display_order);

CREATE TABLE IF NOT EXISTS topic_content (
  id TEXT PRIMARY KEY,
  topic_id TEXT,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  draft_json TEXT,
  published_json TEXT,
  draft_status TEXT NOT NULL DEFAULT 'draft',
  published_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by TEXT,
  UNIQUE(subject_code, topic_key)
);

CREATE INDEX IF NOT EXISTS idx_topic_content_lookup ON topic_content(subject_code, topic_key);
