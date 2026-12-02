import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let dbInstance = null;

export function getDb(customPath) {
  if (dbInstance) return dbInstance;

  const dbPath = customPath || process.env.DB_PATH || path.join(__dirname, 'omni_downloader.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schemaSql);

  seedDefaults(db);
  dbInstance = db;
  return db;
}

function seedDefaults(db) {
  const defaultDir = path.resolve(process.env.DEFAULT_DOWNLOAD_DIR || path.join(__dirname, '..', 'OMNI_DOWNLOADS'));

  db.prepare(`INSERT OR IGNORE INTO users (id, email, display_name) VALUES ('local-user', 'local@omnidownloader.app', 'Local User')`).run();

  db.prepare(`
    INSERT OR IGNORE INTO user_settings (user_id, download_dir, separate_folders, max_concurrent, default_quality, default_format, auto_download_enabled)
    VALUES ('local-user', ?, 1, 1, '1080p', 'mp4', 0)
  `).run(defaultDir);

  const platforms = [
    ['youtube', process.env.YOUTUBE_API_KEY ? 1 : 0, 'api_key', 'YouTube Data API v3 or yt-dlp local binary'],
    ['facebook', process.env.FACEBOOK_ACCESS_TOKEN ? 1 : 0, 'oauth', 'Facebook Graph API token required for private/restricted pages'],
    ['tiktok', process.env.TIKTOK_CLIENT_KEY ? 1 : 0, 'oauth', 'TikTok Research/Display API or permitted public links'],
    ['instagram', 0, 'oauth', 'Instagram Graph API / permitted public links'],
  ];

  const insertPlat = db.prepare(`
    INSERT OR IGNORE INTO platform_connections (platform, is_configured, auth_type, notes)
    VALUES (?, ?, ?, ?)
  `);
  for (const p of platforms) {
    insertPlat.run(...p);
  }
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
