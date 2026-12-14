CREATE INDEX IF NOT EXISTS idx_courses_public_order
  ON courses(is_archived, status, display_order, subject_code);

CREATE INDEX IF NOT EXISTS idx_course_units_public_order
  ON course_units(course_id, status, display_order, unit_index);

CREATE INDEX IF NOT EXISTS idx_course_topics_public_order
  ON course_topics(course_id, status, unit_index, display_order, topic_index);
