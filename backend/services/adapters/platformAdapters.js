import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { detectPlatform } from '../platformDetector.js';

const execFileAsync = promisify(execFile);

let ytDlpBinCache = null;

export async function getYtDlpBinary() {
  if (ytDlpBinCache) return ytDlpBinCache;
  const candidates = [
    'yt-dlp',
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe'),
    path.join(
      process.env.LOCALAPPDATA || '',
      'Microsoft',
      'WinGet',
      'Packages',
      'yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe',
      'yt-dlp.exe'
    ),
  ];
  for (const bin of candidates) {
    if (!bin) continue;
    if (bin !== 'yt-dlp' && !fs.existsSync(bin)) continue;
    try {
      await execFileAsync(bin, ['--version'], { timeout: 3000 });
      ytDlpBinCache = bin;
      return bin;
    } catch {
      // try next
    }
  }
  return null;
}

export async function isYtDlpAvailable() {
  return Boolean(await getYtDlpBinary());
}

export function categorizeVideo(durationSeconds = 0, url = '') {
  const lower = url.toLowerCase();
  if (lower.includes('/shorts/') || lower.includes('/reel/') || (durationSeconds > 0 && durationSeconds <= 90)) {
    return 'short';
  }
  if (durationSeconds > 90) return 'long';
  return 'long';
}

export function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export async function scanUrl(rawUrl, { page = 1, pageSize = 5000 } = {}) {
  const detected = detectPlatform(rawUrl);
  if (!detected.valid) {
    throw new Error(detected.error || 'Invalid URL');
  }

  // Direct media URL
  if (detected.platform === 'direct') {
    const fileName = decodeURIComponent(new URL(detected.normalizedUrl).pathname.split('/').pop() || 'Direct Video');
    return {
      platform: 'direct',
      isChannel: false,
      channelName: 'Direct Media',
      sourceMode: 'direct',
      partial: false,
      page,
      pageSize,
      totalDiscovered: 1,
      videos: [
        {
          id: `direct-${Buffer.from(detected.normalizedUrl).toString('base64url').slice(0, 16)}`,
          platform: 'direct',
          url: detected.normalizedUrl,
          title: fileName,
          durationSeconds: 120,
          durationLabel: '2:00',
          category: 'long',
          thumbnailUrl: '',
          fileSizeLabel: 'Stream',
          publishedAt: new Date().toISOString().slice(0, 10),
        },
      ],
    };
  }

  const ytDlpBin = await getYtDlpBinary();
  if (ytDlpBin) {
    try {
      const start = (page - 1) * pageSize + 1;
      const end = page * pageSize;

      const runYtDlpScan = async (targetUrl, forcedCategory = null) => {
        const args = [
          '--dump-single-json',
          '--flat-playlist',
          '--no-warnings',
          '--playlist-start',
          String(start),
          '--playlist-end',
          String(end),
          targetUrl,
        ];
        const { stdout } = await execFileAsync(ytDlpBin, args, { timeout: 60000, maxBuffer: 50 * 1024 * 1024 });
        const data = JSON.parse(stdout);
        const entries = Array.isArray(data.entries) ? data.entries : [data];
        const mapped = entries
          .filter((e) => e && (e.id || e.url || e.webpage_url))
          .map((entry, idx) => {
            const vUrl = entry.webpage_url || entry.url || targetUrl;
            const dur = Number(entry.duration || 0);
            return {
              id: entry.id || `vid-${start + idx}`,
              platform: detected.platform,
              url: vUrl,
              title: entry.title || `Untitled Video ${start + idx}`,
              durationSeconds: dur,
              durationLabel: formatDuration(dur),
              category: forcedCategory || categorizeVideo(dur, vUrl),
              thumbnailUrl: entry.thumbnail || (entry.thumbnails?.[0]?.url ?? ''),
              fileSizeLabel: entry.filesize_approx
                ? `${(entry.filesize_approx / (1024 * 1024)).toFixed(1)} MB`
                : 'Auto',
              publishedAt: entry.upload_date
                ? `${entry.upload_date.slice(0, 4)}-${entry.upload_date.slice(4, 6)}-${entry.upload_date.slice(6, 8)}`
                : 'Recent',
            };
          });
        return { data, mapped };
      };

      // For YouTube channels (not playlists), scan both /videos and /shorts tabs
      const isYtChannelRoot =
        detected.platform === 'youtube' &&
        detected.isChannel &&
        !detected.normalizedUrl.includes('/playlist');

      if (isYtChannelRoot) {
        const cleanBase = detected.normalizedUrl.replace(/\/(videos|shorts|streams|playlists|featured)\/?$/i, '').replace(/\/$/, '');
        const [vidRes, shortRes] = await Promise.allSettled([
          runYtDlpScan(`${cleanBase}/videos`, 'long'),
          runYtDlpScan(`${cleanBase}/shorts`, 'short'),
        ]);

        const longVideos = vidRes.status === 'fulfilled' ? vidRes.value.mapped : [];
        const shortVideos = shortRes.status === 'fulfilled' ? shortRes.value.mapped : [];
        const allVideos = [...shortVideos, ...longVideos];
        const channelName =
          (vidRes.status === 'fulfilled' && (vidRes.value.data.uploader || vidRes.value.data.channel)) ||
          (shortRes.status === 'fulfilled' && (shortRes.value.data.uploader || shortRes.value.data.channel)) ||
          'YouTube Channel';

        return {
          platform: 'youtube',
          isChannel: true,
          channelName,
          sourceMode: 'yt-dlp',
          partial: allVideos.length >= pageSize,
          page,
          pageSize,
          totalDiscovered: allVideos.length,
          videos: allVideos,
        };
      }

      const { data, mapped: videos } = await runYtDlpScan(detected.normalizedUrl);

      return {
        platform: detected.platform,
        isChannel: detected.isChannel,
        channelName: data.uploader || data.channel || data.title || `${detected.platform} Channel`,
        sourceMode: 'yt-dlp',
        partial: Boolean(data.playlist_count && data.playlist_count > end),
        page,
        pageSize,
        totalDiscovered: data.playlist_count || videos.length,
        videos,
      };
    } catch (err) {
      throw new Error(`Platform scan failed (${detected.platform}): ${err.message}`);
    }
  }

  // Fallback when yt-dlp / official API keys are not configured
  return {
    platform: detected.platform,
    isChannel: detected.isChannel,
    channelName: `${detected.platform.toUpperCase()} Preview`,
    sourceMode: 'demo_preview',
    partial: true,
    notice: `Live ${detected.platform} scanning requires yt-dlp installed on PATH or an official API key in Settings. Showing preview metadata.`,
    page,
    pageSize,
    totalDiscovered: 4,
    videos: [
      {
        id: `${detected.platform}-demo-1`,
        platform: detected.platform,
        url: detected.normalizedUrl,
        title: `${detected.platform.toUpperCase()} — Complete Workflow Walkthrough`,
        durationSeconds: 768,
        durationLabel: '12:48',
        category: 'long',
        thumbnailUrl: '',
        fileSizeLabel: '842 MB',
        publishedAt: '2 days ago',
      },
      {
        id: `${detected.platform}-demo-2`,
        platform: detected.platform,
        url: `${detected.normalizedUrl}${detected.normalizedUrl.includes('?') ? '&' : '?'}type=short`,
        title: `Quick Tip You Should Know! #shorts`,
        durationSeconds: 38,
        durationLabel: '0:38',
        category: 'short',
        thumbnailUrl: '',
        fileSizeLabel: '18 MB',
        publishedAt: '1 day ago',
      },
      {
        id: `${detected.platform}-demo-3`,
        platform: detected.platform,
        url: `${detected.normalizedUrl}${detected.normalizedUrl.includes('?') ? '&' : '?'}type=long2`,
        title: `Deep Dive Architecture & Setup`,
        durationSeconds: 1456,
        durationLabel: '24:16',
        category: 'long',
        thumbnailUrl: '',
        fileSizeLabel: '1.2 GB',
        publishedAt: '4 days ago',
      },
      {
        id: `${detected.platform}-demo-4`,
        platform: detected.platform,
        url: `${detected.normalizedUrl}${detected.normalizedUrl.includes('?') ? '&' : '?'}type=short2`,
        title: `Behind the Scenes — 45s Clip`,
        durationSeconds: 45,
        durationLabel: '0:45',
        category: 'short',
        thumbnailUrl: '',
        fileSizeLabel: '22 MB',
        publishedAt: '5 days ago',
      },
    ],
  };
}
