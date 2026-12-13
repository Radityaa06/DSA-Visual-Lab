CREATE TABLE IF NOT EXISTS quiz_question_awards (
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  points_awarded INTEGER NOT NULL,
  awarded_at TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS weak_topic_attempts (
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  topic_key TEXT NOT NULL DEFAULT '',
  wrong_count INTEGER NOT NULL DEFAULT 1,
  last_wrong_at TEXT NOT NULL,
  next_review_at TEXT NOT NULL,
  mastered INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, question_id)
);
