import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import { getDb } from '../database/db.js';
import { detectPlatform } from './services/platformDetector.js';
import { scanUrl, isYtDlpAvailable } from './services/adapters/platformAdapters.js';
import {
  enqueueDownload,
  enqueueBatch,
  listJobs,
  getJob,
  pauseJob,
  resumeJob,
  cancelJob,
  retryJob,
  getSettings,
  processQueue,
} from './services/downloadEngine.js';
import {
  ensureFolderStructure,
  verifyFolderPermissions,
  getStorageInfo,
  listDownloadedFiles,
} from './services/fileManager.js';

export function createApp() {
  const app = express();
  getDb(); // Initialize SQLite & run migrations

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', limiter);

  // Auth: Sign Up & Sign In
  app.post('/api/auth/signup', (req, res) => {
    const { email, displayName } = req.body || {};
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email.trim().toLowerCase());
    if (existing) {
      return res.json({ user: existing });
    }
    const id = crypto.randomUUID();
    db.prepare(`INSERT INTO users (id, email, display_name) VALUES (?, ?, ?)`).run(
      id,
      email.trim().toLowerCase(),
      (displayName || email.split('@')[0]).trim()
    );
    const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
    res.status(201).json({ user });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }
    const db = getDb();
    const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email.trim().toLowerCase());
    if (!user) {
      return res.status(404).json({ error: 'Account not found. Please Sign Up first.' });
    }
    res.json({ user });
  });

  // Health
  app.get('/api/health', async (_req, res) => {
    const ytDlp = await isYtDlpAvailable();
    res.json({
      status: 'ok',
      service: 'omni-downloader-api',
      ytDlpAvailable: ytDlp,
      timestamp: new Date().toISOString(),
    });
  });

  // Scan URL / Channel
  app.post('/api/scan', async (req, res) => {
    try {
      const { url, page = 1, pageSize = 5000 } = req.body || {};
      const detected = detectPlatform(url);
      if (!detected.valid) {
        return res.status(400).json({ error: detected.error || 'Invalid URL' });
      }
      const result = await scanUrl(url, { page: Number(page), pageSize: Number(pageSize) });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Scan Web Page for Photos
  app.post('/api/scan-photos', async (req, res) => {
    try {
      const { url } = req.body || {};
      const detected = detectPlatform(url);
      if (!detected.valid) {
        return res.status(400).json({ error: detected.error || 'Invalid URL' });
      }
      const response = await fetch(detected.normalizedUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      if (!response.ok) {
        return res.status(400).json({ error: `Failed to fetch page (HTTP ${response.status})` });
      }
      const html = await response.text();
      const base = new URL(detected.normalizedUrl);
      const found = new Set();

      const imgRegex = /<img[^>]+(?:src|data-src)=["']([^"']+)["']/gi;
      let match;
      while ((match = imgRegex.exec(html)) !== null) {
        const raw = match[1].trim();
        if (!raw || raw.startsWith('data:')) continue;
        try {
          const abs = new URL(raw, base).toString();
          found.add(abs);
        } catch {
          // ignore malformed URL
        }
      }

      const photos = [...found].map((photoUrl, idx) => {
        const pathname = new URL(photoUrl).pathname;
        const extMatch = pathname.match(/\.(jpg|jpeg|png|webp|gif)(\?|$)/i);
        const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
        const rawName = decodeURIComponent(pathname.split('/').pop() || `photo-${idx + 1}`).replace(/\.[^.]+$/, '');
        return {
          id: `photo-${idx + 1}`,
          url: photoUrl,
          title: rawName || `Photo ${idx + 1}`,
          ext,
          platform: 'photo',
          category: 'other',
        };
      });

      res.json({ pageUrl: detected.normalizedUrl, count: photos.length, photos });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Scan Facebook Page/Group Posts (requires FACEBOOK_ACCESS_TOKEN)
  app.post('/api/scan-fb-posts', async (req, res) => {
    try {
      const { url } = req.body || {};
      const detected = detectPlatform(url);
      if (!detected.valid || detected.platform !== 'facebook') {
        return res.status(400).json({ error: 'Please enter a valid Facebook Page or Group URL.' });
      }
      const token = process.env.FACEBOOK_ACCESS_TOKEN;
      if (!token) {
        return res.status(400).json({
          error: 'FACEBOOK_ACCESS_TOKEN is not configured in .env. Add a Facebook Graph API token to scan Page/Group posts.',
        });
      }
      const parsed = new URL(detected.normalizedUrl);
      const parts = parsed.pathname.split('/').filter(Boolean);
      const targetId = parts[0] === 'groups' ? parts[1] : parts[0];
      if (!targetId) {
        return res.status(400).json({ error: 'Could not extract Facebook Page or Group ID from URL.' });
      }
      const graphUrl = `https://graph.facebook.com/v19.0/${encodeURIComponent(targetId)}/feed?fields=id,message,created_time,full_picture,permalink_url&limit=50&access_token=${encodeURIComponent(token)}`;
      const response = await fetch(graphUrl);
      const data = await response.json();
      if (!response.ok || data.error) {
        return res.status(400).json({ error: data.error?.message || 'Facebook Graph API request failed' });
      }
      const posts = (data.data || []).map((p) => ({
        id: p.id,
        message: p.message || '',
        createdTime: p.created_time || '',
        imageUrl: p.full_picture || '',
        permalink: p.permalink_url || detected.normalizedUrl,
      }));
      res.json({ targetId, count: posts.length, posts });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Save Facebook Posts (Text + Photo) to OMNI_DOWNLOADS/FB_Posts/
  app.post('/api/download/fb-posts', async (req, res) => {
    try {
      const { posts } = req.body || {};
      if (!Array.isArray(posts) || posts.length === 0) {
        return res.status(400).json({ error: 'posts array is required' });
      }
      const settings = getSettings();
      const fbDir = path.join(path.resolve(settings.download_dir), 'FB_Posts');
      fs.mkdirSync(fbDir, { recursive: true });

      let saved = 0;
      for (const p of posts) {
        const safeId = String(p.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '_');
        const txtPath = path.join(fbDir, `post_${safeId}.txt`);
        const content = `Date: ${p.createdTime || ''}\nLink: ${p.permalink || ''}\n\n${p.message || ''}\n`;
        fs.writeFileSync(txtPath, content, 'utf-8');

        if (p.imageUrl) {
          try {
            const imgRes = await fetch(p.imageUrl);
            if (imgRes.ok) {
              const buf = Buffer.from(await imgRes.arrayBuffer());
              fs.writeFileSync(path.join(fbDir, `post_${safeId}.jpg`), buf);
            }
          } catch {
            // skip failed image
          }
        }
        saved++;
      }
      res.json({ saved, folder: fbDir });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Single Download
  app.post('/api/download/single', (req, res) => {
    const { url, title, platform, category = 'long', quality = '1080p', format = 'mp4' } = req.body || {};
    const detected = detectPlatform(url);
    if (!detected.valid) {
      return res.status(400).json({ error: detected.error || 'Invalid URL' });
    }
    const result = enqueueDownload({
      url: detected.normalizedUrl,
      title: title || 'Single Video',
      platform: platform || detected.platform,
      category,
      quality,
      format,
    });
    res.status(result.duplicate ? 200 : 201).json(result);
  });

  // Batch Download
  app.post('/api/download/batch', (req, res) => {
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items array is required' });
    }
    const results = enqueueBatch(items);
    res.status(201).json({ count: results.length, results });
  });

  // Download Stats (exact counts across all jobs in SQLite)
  app.get('/api/downloads/stats', (_req, res) => {
    const db = getDb();
    const rows = db.prepare(`SELECT status, COUNT(*) as count FROM download_jobs GROUP BY status`).all();
    const stats = { queued: 0, downloading: 0, paused: 0, completed: 0, failed: 0, cancelled: 0 };
    for (const r of rows) {
      if (r.status in stats) stats[r.status] = r.count;
    }
    res.json({ stats });
  });

  // List Downloads (paginated for massive scale)
  app.get('/api/downloads', (req, res) => {
    const { status, limit = 100, offset = 0 } = req.query;
    res.json({ jobs: listJobs(status, limit, offset) });
  });

  // Get Single Download
  app.get('/api/downloads/:id', (req, res) => {
    const job = getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Download job not found' });
    res.json({ job });
  });

  // Pause / Resume / Cancel / Retry
  app.post('/api/downloads/:id/pause', (req, res) => {
    const job = pauseJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  });

  app.post('/api/downloads/:id/resume', (req, res) => {
    const job = resumeJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  });

  app.post('/api/downloads/:id/cancel', (req, res) => {
    const job = cancelJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  });

  app.post('/api/downloads/:id/retry', (req, res) => {
    const job = retryJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  });

  app.post('/api/downloads/retry-failed', (_req, res) => {
    const db = getDb();
    const info = db
      .prepare(`UPDATE download_jobs SET status = 'queued', progress = 0, error_message = NULL, updated_at = ? WHERE status = 'failed'`)
      .run(new Date().toISOString());
    processQueue();
    res.json({ retried: info.changes });
  });

  app.post('/api/downloads/clear', (_req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM download_queue`).run();
    db.prepare(`DELETE FROM download_jobs`).run();
    res.json({ cleared: true });
  });

  // Channels (Auto-Monitor)
  app.get('/api/channels', (_req, res) => {
    const db = getDb();
    const channels = db.prepare(`SELECT * FROM channels ORDER BY created_at DESC`).all();
    res.json({ channels });
  });

  app.post('/api/channels', (req, res) => {
    const { url, name, checkIntervalMinutes = 60, includeShorts = true, includeLong = true, autoMonitor = true } = req.body || {};
    const detected = detectPlatform(url);
    if (!detected.valid) {
      return res.status(400).json({ error: detected.error || 'Invalid channel URL' });
    }
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM channels WHERE url = ?`).get(detected.normalizedUrl);
    if (existing) {
      return res.status(200).json({ duplicate: true, channel: existing });
    }
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO channels (id, platform, url, name, auto_monitor, check_interval_minutes, include_shorts, include_long)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      detected.platform,
      detected.normalizedUrl,
      name || `${detected.platform.toUpperCase()} Channel`,
      autoMonitor ? 1 : 0,
      Number(checkIntervalMinutes),
      includeShorts ? 1 : 0,
      includeLong ? 1 : 0
    );
    const channel = db.prepare(`SELECT * FROM channels WHERE id = ?`).get(id);
    res.status(201).json({ duplicate: false, channel });
  });

  app.delete('/api/channels/:id', (req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM channels WHERE id = ?`).run(req.params.id);
    res.json({ deleted: true });
  });

  // Settings
  app.get('/api/settings', (_req, res) => {
    const settings = getSettings();
    const storage = getStorageInfo(settings.download_dir);
    res.json({ settings, storage });
  });

  app.put('/api/settings', (req, res) => {
    const db = getDb();
    const current = getSettings();
    const {
      download_dir = current.download_dir,
      separate_folders = current.separate_folders,
      max_concurrent = current.max_concurrent,
      default_quality = current.default_quality,
      default_format = current.default_format,
      auto_download_enabled = current.auto_download_enabled,
    } = req.body || {};

    const perm = verifyFolderPermissions(download_dir);
    if (!perm.ok) {
      return res.status(400).json({ error: `Folder not writable: ${perm.error}` });
    }
    ensureFolderStructure(perm.path);

    db.prepare(`
      UPDATE user_settings
      SET download_dir = ?, separate_folders = ?, max_concurrent = ?, default_quality = ?, default_format = ?, auto_download_enabled = ?, updated_at = ?
      WHERE user_id = 'local-user'
    `).run(
      perm.path,
      separate_folders ? 1 : 0,
      Math.max(1, Math.min(1000, Number(max_concurrent))),
      default_quality,
      default_format,
      auto_download_enabled ? 1 : 0,
      new Date().toISOString()
    );

    const updated = getSettings();
    res.json({ settings: updated, storage: getStorageInfo(updated.download_dir) });
  });

  // Native OS Folder Browser (for local Windows browser mode)
  app.post('/api/browse-folder', async (_req, res) => {
    if (process.platform !== 'win32') {
      return res.status(400).json({
        error: 'Cloud server cannot open a local Windows folder dialog. Use browser folder picker or Desktop app.',
      });
    }
    try {
      const execFileAsync = promisify(execFile);
      const psScript = `
        Add-Type -AssemblyName System.Windows.Forms
        $top = New-Object System.Windows.Forms.Form
        $top.TopMost = $true
        $f = New-Object System.Windows.Forms.FolderBrowserDialog
        $f.Description = "Select OMNI DOWNLOADER Destination Folder"
        $f.ShowNewFolderButton = $true
        if ($f.ShowDialog($top) -eq [System.Windows.Forms.DialogResult]::OK) {
          Write-Output $f.SelectedPath
        }
        $top.Dispose()
      `;
      const { stdout } = await execFileAsync('powershell', ['-NoProfile', '-STA', '-Command', psScript], {
        timeout: 60000,
      });
      const selected = stdout.trim();
      if (!selected) {
        return res.json({ canceled: true, path: null });
      }
      const perm = verifyFolderPermissions(selected);
      if (!perm.ok) {
        return res.status(400).json({ error: `Folder not writable: ${perm.error}` });
      }
      ensureFolderStructure(perm.path);
      const db = getDb();
      db.prepare(`UPDATE user_settings SET download_dir = ?, updated_at = ? WHERE user_id = 'local-user'`).run(
        perm.path,
        new Date().toISOString()
      );
      const updated = getSettings();
      res.json({ canceled: false, path: perm.path, settings: updated, storage: getStorageInfo(perm.path) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Files & History & Platforms
  app.get('/api/files', (_req, res) => {
    const settings = getSettings();
    res.json({ files: listDownloadedFiles(settings.download_dir), baseDir: settings.download_dir });
  });

  app.get('/api/history', (_req, res) => {
    const db = getDb();
    const history = db.prepare(`SELECT * FROM download_history ORDER BY completed_at DESC LIMIT 100`).all();
    res.json({ history });
  });

  app.get('/api/platforms', (_req, res) => {
    const db = getDb();
    const platforms = db.prepare(`SELECT * FROM platform_connections`).all();
    res.json({ platforms });
  });

  // Resume any queued jobs on startup
  processQueue();

  return app;
}

const isMain = process.argv[1] && process.argv[1].endsWith('server.js');
if (isMain) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`[OMNI DOWNLOADER API] listening on http://localhost:${port}`);
  });
}
