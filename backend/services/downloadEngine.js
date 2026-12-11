import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb } from '../../database/db.js';
import { getTargetFolder } from './fileManager.js';
import { getYtDlpBinary } from './adapters/platformAdapters.js';

const activeProcesses = new Map(); // jobId -> { abortController | childProcess }

function sanitizeFilename(name) {
  return (name || 'video')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .trim()
    .slice(0, 120) || 'video';
}

export function getSettings() {
  const db = getDb();
  return db.prepare(`SELECT * FROM user_settings WHERE user_id = 'local-user'`).get();
}

export function enqueueDownload({ url, title, platform = 'other', category = 'long', quality = '1080p', format = 'mp4' }) {
  const db = getDb();

  // Duplicate detection: check if same URL is already queued, downloading, paused, or completed (and file still exists)
  const existing = db
    .prepare(`SELECT * FROM download_jobs WHERE url = ? AND status IN ('queued', 'downloading', 'paused', 'completed')`)
    .get(url);

  if (existing) {
    if (existing.status === 'completed' && existing.output_path && !fs.existsSync(existing.output_path)) {
      db.prepare(`DELETE FROM download_jobs WHERE id = ?`).run(existing.id);
    } else {
      return { duplicate: true, job: existing };
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO download_jobs (id, url, title, platform, category, quality, format, status, progress, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', 0, ?, ?)
  `).run(id, url, title || 'Untitled Video', platform, category, quality, format, now, now);

  db.prepare(`INSERT INTO download_queue (job_id, priority) VALUES (?, 0)`).run(id);

  const job = db.prepare(`SELECT * FROM download_jobs WHERE id = ?`).get(id);
  processQueue();
  return { duplicate: false, job };
}

export function enqueueBatch(items = []) {
  const db = getDb();
  const results = [];
  db.exec('BEGIN');
  try {
    const checkStmt = db.prepare(
      `SELECT * FROM download_jobs WHERE url = ? AND status IN ('queued', 'downloading', 'paused', 'completed')`
    );
    const insertJobStmt = db.prepare(`
      INSERT INTO download_jobs (id, url, title, platform, category, quality, format, status, progress, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', 0, ?, ?)
    `);
    const insertQueueStmt = db.prepare(`INSERT INTO download_queue (job_id, priority) VALUES (?, 0)`);
    const now = new Date().toISOString();

    for (const item of items) {
      const existing = checkStmt.get(item.url);
      if (existing) {
        if (existing.status === 'completed' && existing.output_path && !fs.existsSync(existing.output_path)) {
          db.prepare(`DELETE FROM download_jobs WHERE id = ?`).run(existing.id);
        } else {
          results.push({ duplicate: true, job: existing });
          continue;
        }
      }
      const id = crypto.randomUUID();
      insertJobStmt.run(
        id,
        item.url,
        item.title || 'Untitled Video',
        item.platform || 'other',
        item.category || 'long',
        item.quality || '1080p',
        item.format || 'mp4',
        now,
        now
      );
      insertQueueStmt.run(id);
      results.push({ duplicate: false, id });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  processQueue();
  return results;
}

export function listJobs(statusFilter, limit = 100, offset = 0) {
  const db = getDb();
  const safeLimit = Math.min(500, Math.max(1, Number(limit) || 100));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const rows = statusFilter
    ? db
        .prepare(`SELECT * FROM download_jobs WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`)
        .all(statusFilter, safeLimit, safeOffset)
    : db
        .prepare(`SELECT * FROM download_jobs ORDER BY created_at DESC LIMIT ? OFFSET ?`)
        .all(safeLimit, safeOffset);

  // If a completed file was deleted from disk, remove its stale 'completed' record so UI shows Save again
  return rows.filter((row) => {
    if (row.status === 'completed' && row.output_path && !fs.existsSync(row.output_path)) {
      db.prepare(`DELETE FROM download_jobs WHERE id = ?`).run(row.id);
      return false;
    }
    return true;
  });
}

export function getJob(id) {
  const db = getDb();
  return db.prepare(`SELECT * FROM download_jobs WHERE id = ?`).get(id);
}

export function pauseJob(id) {
  const db = getDb();
  const proc = activeProcesses.get(id);
  if (proc) {
    if (proc.abort) proc.abort.abort();
    if (proc.child) proc.child.kill('SIGTERM');
    activeProcesses.delete(id);
  }
  db.prepare(`UPDATE download_jobs SET status = 'paused', updated_at = ? WHERE id = ? AND status IN ('queued', 'downloading')`).run(
    new Date().toISOString(),
    id
  );
  return getJob(id);
}

export function resumeJob(id) {
  const db = getDb();
  db.prepare(`UPDATE download_jobs SET status = 'queued', error_message = NULL, updated_at = ? WHERE id = ? AND status = 'paused'`).run(
    new Date().toISOString(),
    id
  );
  processQueue();
  return getJob(id);
}

export function cancelJob(id) {
  const db = getDb();
  const proc = activeProcesses.get(id);
  if (proc) {
    if (proc.abort) proc.abort.abort();
    if (proc.child) proc.child.kill('SIGTERM');
    activeProcesses.delete(id);
  }
  db.prepare(`UPDATE download_jobs SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(new Date().toISOString(), id);
  db.prepare(`DELETE FROM download_queue WHERE job_id = ?`).run(id);
  processQueue();
  return getJob(id);
}

export function retryJob(id) {
  const db = getDb();
  db.prepare(`
    UPDATE download_jobs
    SET status = 'queued', progress = 0, error_message = NULL, updated_at = ?
    WHERE id = ? AND status IN ('failed', 'cancelled')
  `).run(new Date().toISOString(), id);
  db.prepare(`INSERT OR IGNORE INTO download_queue (job_id, priority) VALUES (?, 0)`).run(id);
  processQueue();
  return getJob(id);
}

export async function processQueue() {
  const db = getDb();
  const settings = getSettings();
  const maxConcurrent = settings?.max_concurrent || 3;

  const activeCount = activeProcesses.size;
  if (activeCount >= maxConcurrent) return;

  const slots = maxConcurrent - activeCount;
  const queuedJobs = db
    .prepare(`SELECT * FROM download_jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT ?`)
    .all(slots);

  for (const job of queuedJobs) {
    startJob(job, settings);
  }
}

async function startJob(job, settings) {
  const db = getDb();
  const folderCategory = job.platform === 'photo' ? 'photo' : job.category;
  const targetDir = getTargetFolder(settings.download_dir, folderCategory, Boolean(settings.separate_folders));
  const safeName = sanitizeFilename(job.title);
  const ext = job.format || 'mp4';
  const outputPath = path.join(targetDir, `${safeName}.${ext}`);

  db.prepare(`UPDATE download_jobs SET status = 'downloading', output_path = ?, updated_at = ? WHERE id = ?`).run(
    outputPath,
    new Date().toISOString(),
    job.id
  );

  // 1. Direct HTTP/HTTPS media or photo download
  if (job.platform === 'direct' || job.platform === 'photo') {
    const controller = new AbortController();
    activeProcesses.set(job.id, { abort: controller });
    try {
      const res = await fetch(job.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);

      const total = Number(res.headers.get('content-length') || 0);
      const fileStream = fs.createWriteStream(outputPath);
      const reader = res.body.getReader();
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fileStream.write(Buffer.from(value));
        received += value.length;
        const pct = total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 50;
        db.prepare(`UPDATE download_jobs SET progress = ?, file_size = ?, updated_at = ? WHERE id = ?`).run(
          pct,
          `${(received / (1024 * 1024)).toFixed(2)} MB`,
          new Date().toISOString(),
          job.id
        );
      }
      fileStream.end();
      markCompleted(job, outputPath);
    } catch (err) {
      if (err.name !== 'AbortError') {
        markFailed(job.id, err.message);
      }
    } finally {
      activeProcesses.delete(job.id);
      processQueue();
    }
    return;
  }

  // 2. yt-dlp download for supported platforms
  const ytDlpBin = await getYtDlpBinary();
  if (!ytDlpBin) {
    markFailed(
      job.id,
      'yt-dlp is not installed on this system. Install yt-dlp or use a direct media URL to download.'
    );
    processQueue();
    return;
  }

  const outTemplate = path.join(targetDir, `${safeName}.%(ext)s`);
  const ffmpegDir = path.join(
    process.env.LOCALAPPDATA || '',
    'Microsoft',
    'WinGet',
    'Packages',
    'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
    'ffmpeg-9.1-full_build',
    'bin'
  );
  const ytDlpArgs = [
    '-f',
    'bv*+ba/b',
    '--merge-output-format',
    'mp4',
    '-o',
    outTemplate,
    '--newline',
    '--no-warnings',
    job.url,
  ];
  if (fs.existsSync(ffmpegDir)) {
    ytDlpArgs.unshift('--ffmpeg-location', ffmpegDir);
  }
  const child = spawn(ytDlpBin, ytDlpArgs);
  activeProcesses.set(job.id, { child });

  let stderrBuf = '';
  child.stdout.on('data', (chunk) => {
    const line = chunk.toString();
    const match = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
    if (match) {
      const pct = Math.min(99, parseFloat(match[1]));
      db.prepare(`UPDATE download_jobs SET progress = ?, updated_at = ? WHERE id = ?`).run(
        pct,
        new Date().toISOString(),
        job.id
      );
    }
  });

  child.stderr.on('data', (chunk) => {
    stderrBuf += chunk.toString();
  });

  child.on('close', (code) => {
    activeProcesses.delete(job.id);
    if (code === 0) {
      markCompleted(job, outputPath);
    } else {
      const current = getJob(job.id);
      if (current && current.status === 'downloading') {
        markFailed(job.id, stderrBuf.trim() || `yt-dlp exited with code ${code}`);
      }
    }
    processQueue();
  });
}

function markCompleted(job, outputPath) {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`UPDATE download_jobs SET status = 'completed', progress = 100, output_path = ?, updated_at = ? WHERE id = ?`).run(
    outputPath,
    now,
    job.id
  );
  db.prepare(`DELETE FROM download_queue WHERE job_id = ?`).run(job.id);
  db.prepare(`
    INSERT INTO download_history (id, job_id, title, platform, category, url, output_path, status, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?)
  `).run(crypto.randomUUID(), job.id, job.title, job.platform, job.category, job.url, outputPath, now);
}

function markFailed(jobId, errorMessage) {
  const db = getDb();
  db.prepare(`UPDATE download_jobs SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?`).run(
    errorMessage,
    new Date().toISOString(),
    jobId
  );
  db.prepare(`DELETE FROM download_queue WHERE job_id = ?`).run(jobId);
}
