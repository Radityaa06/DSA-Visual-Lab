-- TraceLab Full Platform Schema (Cloudflare D1 / SQLite)
-- Covers: Profiles/Auth, Admin, Notifications, Check-ins, Daily Problem,
-- Daily Gems, Quizzes, Exam Settings, Collaborative Notes, Prompt Vault.

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY NOT NULL,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'student',
  points INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_checkin_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'announcement',
  link TEXT,
  target_user_id TEXT,
  created_by TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT NOT NULL,
  notification_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (user_id, notification_id)
);

CREATE TABLE IF NOT EXISTS daily_checkins (
  user_id TEXT NOT NULL,
  checkin_date TEXT NOT NULL,
  points_awarded INTEGER NOT NULL,
  streak_day INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, checkin_date)
);

CREATE TABLE IF NOT EXISTS daily_problems (
  id TEXT PRIMARY KEY NOT NULL,
  active_date TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subject_code TEXT NOT NULL DEFAULT 'CSE205',
  difficulty TEXT NOT NULL DEFAULT 'Medium',
  statement TEXT NOT NULL,
  starter_code TEXT,
  hints_json TEXT,
  sample_io_json TEXT,
  hidden_tests_json TEXT,
  points INTEGER NOT NULL DEFAULT 30,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_problem_submissions (
  user_id TEXT NOT NULL,
  problem_id TEXT NOT NULL,
  language TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'solved',
  points_awarded INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL,
  PRIMARY KEY (user_id, problem_id)
);

CREATE TABLE IF NOT EXISTS daily_gems (
  id TEXT PRIMARY KEY NOT NULL,
  active_date TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Algorithm Insight',
  summary TEXT NOT NULL,
  code_snippet TEXT,
  points INTEGER NOT NULL DEFAULT 15,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gem_claims (
  user_id TEXT NOT NULL,
  gem_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, gem_id)
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY NOT NULL,
  subject_code TEXT NOT NULL,
  unit_index INTEGER DEFAULT 0,
  question TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT,
  points INTEGER NOT NULL DEFAULT 10,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  points_earned INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_question_awards (
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  points_awarded INTEGER NOT NULL,
  awarded_at TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS collaborative_notes (
  id TEXT PRIMARY KEY NOT NULL,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_votes (
  user_id TEXT NOT NULL,
  note_id TEXT NOT NULL,
  PRIMARY KEY (user_id, note_id)
);

CREATE TABLE IF NOT EXISTS prompt_templates (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  kind TEXT NOT NULL,
  subject_code TEXT,
  title TEXT NOT NULL,
  description TEXT,
  content TEXT NOT NULL,
  tags TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
