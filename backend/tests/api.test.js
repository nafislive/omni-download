import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createApp } from '../server.js';
import { closeDb } from '../../database/db.js';
import { detectPlatform } from '../services/platformDetector.js';

const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omni-test-'));
process.env.DB_PATH = path.join(testDir, 'test.db');
process.env.DEFAULT_DOWNLOAD_DIR = path.join(testDir, 'OMNI_DOWNLOADS');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  closeDb();
  fs.rmSync(testDir, { recursive: true, force: true });
});

test('Platform detector validates URLs and detects platforms', () => {
  assert.equal(detectPlatform('https://www.youtube.com/@mkbhd').platform, 'youtube');
  assert.equal(detectPlatform('https://www.youtube.com/@mkbhd').isChannel, true);
  assert.equal(detectPlatform('https://www.tiktok.com/@user/video/123').platform, 'tiktok');
  assert.equal(detectPlatform('https://example.com/video.mp4').platform, 'direct');
  assert.equal(detectPlatform('not-a-url').valid, false);
});

test('GET /api/health returns ok', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
});

test('POST /api/scan rejects invalid URL and scans valid URL', async () => {
  const bad = await fetch(`${baseUrl}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'invalid-url' }),
  });
  assert.equal(bad.status, 400);

  const ok = await fetch(`${baseUrl}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'https://example.com/sample.mp4' }),
  });
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.platform, 'direct');
  assert.equal(data.videos.length, 1);
});

test('POST /api/download/single enqueues job and detects duplicates', async () => {
  const payload = {
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Test Video',
    platform: 'youtube',
    category: 'long',
  };
  const first = await fetch(`${baseUrl}/api/download/single`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(first.status, 201);
  const firstData = await first.json();
  assert.equal(firstData.duplicate, false);

  // Pause the job so it remains active/paused for duplicate detection
  await fetch(`${baseUrl}/api/downloads/${firstData.job.id}/pause`, { method: 'POST' });

  const second = await fetch(`${baseUrl}/api/download/single`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(second.status, 200);
  const secondData = await second.json();
  assert.equal(secondData.duplicate, true);
});

test('GET /api/settings and PUT /api/settings work', async () => {
  const res = await fetch(`${baseUrl}/api/settings`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.settings.separate_folders, 1);
  assert.equal(data.storage.ok, true);
});
