-- Phase 4: Visualizers, Exams, Compiler & AI, Daily Learning & Interview Bank

CREATE TABLE IF NOT EXISTS visualizer_configs (
  id TEXT PRIMARY KEY,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  example_inputs_json TEXT NOT NULL DEFAULT '[]',
  default_values_json TEXT NOT NULL DEFAULT '{}',
  step_explanations_json TEXT NOT NULL DEFAULT '[]',
  walkthrough_json TEXT NOT NULL DEFAULT '[]',
  speed_presets_json TEXT NOT NULL DEFAULT '[0.5, 1, 1.5, 2]',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  is_visible INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by TEXT,
  UNIQUE(subject_code, topic_key)
);

CREATE TABLE IF NOT EXISTS exam_sets (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  exam_type TEXT NOT NULL DEFAULT 'mock',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  total_marks INTEGER NOT NULL DEFAULT 50,
  negative_marking REAL NOT NULL DEFAULT 0,
  scheduled_start TEXT,
  scheduled_end TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  question_ids_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS interview_questions (
  id TEXT PRIMARY KEY,
  subject_code TEXT NOT NULL DEFAULT 'CSE205',
  difficulty TEXT NOT NULL DEFAULT 'Medium',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action_type TEXT NOT NULL,
  language TEXT,
  provider TEXT,
  status TEXT NOT NULL DEFAULT 'ok',
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at DESC);
