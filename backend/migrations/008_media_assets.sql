-- Phase 5: Media Assets (Cloudflare R2 + Metadata), Scheduled Publications & Enhanced Notifications

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  folder TEXT NOT NULL DEFAULT 'general',
  alt_text TEXT NOT NULL DEFAULT '',
  public_url TEXT NOT NULL,
  storage_mode TEXT NOT NULL DEFAULT 'r2',
  inline_data TEXT,
  uploaded_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_media_folder ON media_assets(folder, created_at DESC);
