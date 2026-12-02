-- OMNI DOWNLOADER SQLite Schema & Migrations

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'Local User',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  download_dir TEXT NOT NULL,
  separate_folders INTEGER NOT NULL DEFAULT 1,
  max_concurrent INTEGER NOT NULL DEFAULT 3,
  default_quality TEXT NOT NULL DEFAULT '1080p',
  default_format TEXT NOT NULL DEFAULT 'mp4',
  auto_download_enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS channels (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  auto_monitor INTEGER NOT NULL DEFAULT 0,
  check_interval_minutes INTEGER NOT NULL DEFAULT 60,
  include_shorts INTEGER NOT NULL DEFAULT 1,
  include_long INTEGER NOT NULL DEFAULT 1,
  last_checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  channel_id TEXT,
  platform TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  category TEXT NOT NULL CHECK (category IN ('short', 'long', 'other')),
  thumbnail_url TEXT,
  file_size_label TEXT DEFAULT 'Unknown',
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS download_jobs (
  id TEXT PRIMARY KEY,
  video_id TEXT,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  platform TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('short', 'long', 'other')),
  quality TEXT NOT NULL DEFAULT '1080p',
  format TEXT NOT NULL DEFAULT 'mp4',
  status TEXT NOT NULL CHECK (status IN ('queued', 'downloading', 'paused', 'completed', 'failed', 'cancelled')),
  progress REAL NOT NULL DEFAULT 0,
  speed TEXT DEFAULT '0 KB/s',
  file_size TEXT DEFAULT '0 MB',
  eta TEXT DEFAULT '--',
  output_path TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS download_queue (
  job_id TEXT PRIMARY KEY,
  priority INTEGER NOT NULL DEFAULT 0,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (job_id) REFERENCES download_jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS download_history (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  title TEXT NOT NULL,
  platform TEXT NOT NULL,
  category TEXT NOT NULL,
  url TEXT NOT NULL,
  output_path TEXT,
  status TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS platform_connections (
  platform TEXT PRIMARY KEY,
  is_configured INTEGER NOT NULL DEFAULT 0,
  auth_type TEXT NOT NULL DEFAULT 'api_key',
  notes TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS auto_download_rules (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL,
  category_filter TEXT NOT NULL DEFAULT 'all',
  min_duration INTEGER DEFAULT 0,
  max_duration INTEGER DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON download_jobs(status);
CREATE INDEX IF NOT EXISTS idx_videos_channel ON videos(channel_id);
CREATE INDEX IF NOT EXISTS idx_videos_category ON videos(category);
CREATE INDEX IF NOT EXISTS idx_history_completed ON download_history(completed_at);
