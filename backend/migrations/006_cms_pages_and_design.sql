-- Phase 3: Complete Website Page Builder, Dashboard Settings & Design System

CREATE TABLE IF NOT EXISTS cms_pages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  draft_json TEXT NOT NULL DEFAULT '{}',
  published_json TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS cms_sections (
  id TEXT PRIMARY KEY,
  page_slug TEXT NOT NULL,
  section_key TEXT NOT NULL,
  section_type TEXT NOT NULL DEFAULT 'banner',
  title TEXT NOT NULL DEFAULT '',
  draft_json TEXT NOT NULL DEFAULT '{}',
  published_json TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_cms_sections_page ON cms_sections(page_slug, display_order);
