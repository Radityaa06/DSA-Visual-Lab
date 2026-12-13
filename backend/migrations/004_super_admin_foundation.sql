-- TraceLab Super Admin Studio · Phase 1 Migration
-- Adds RBAC roles & permissions, user restriction/activity columns,
-- immutable audit logs, content revisions, and scheduled publications.

ALTER TABLE user_profiles ADD COLUMN is_restricted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_profiles ADD COLUMN restricted_reason TEXT;
ALTER TABLE user_profiles ADD COLUMN last_active_at TEXT;
ALTER TABLE user_profiles ADD COLUMN leaderboard_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_profiles ADD COLUMN leaderboard_name TEXT;

CREATE TABLE IF NOT EXISTS admin_roles (
  role_key TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  permissions_json TEXT NOT NULL,
  hierarchy_level INTEGER NOT NULL DEFAULT 10,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_permissions (
  permission_key TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT NOT NULL,
  actor_email TEXT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  previous_json TEXT,
  new_json TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON admin_audit_logs(resource_type, resource_id);

CREATE TABLE IF NOT EXISTS content_revisions (
  id TEXT PRIMARY KEY NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  version_num INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  snapshot_json TEXT NOT NULL,
  summary TEXT,
  author_id TEXT NOT NULL,
  author_email TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_revisions_lookup ON content_revisions(resource_type, resource_id, version_num DESC);

CREATE TABLE IF NOT EXISTS scheduled_publications (
  id TEXT PRIMARY KEY NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  scheduled_for TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_scheduled_due ON scheduled_publications(status, scheduled_for);
