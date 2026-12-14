export type PageId =
  | 'dashboard'
  | 'single'
  | 'channel'
  | 'photos'
  | 'fbposts'
  | 'auto'
  | 'queue'
  | 'manager'
  | 'downloads'
  | 'history'
  | 'folders'
  | 'settings';

export interface VideoItem {
  id: string;
  platform: string;
  url: string;
  title: string;
  durationSeconds: number;
  durationLabel: string;
  category: 'short' | 'long' | 'other';
  thumbnailUrl?: string;
  fileSizeLabel: string;
  publishedAt?: string;
}

export interface ScanResponse {
  platform: string;
  isChannel: boolean;
  channelName: string;
  sourceMode: string;
  partial: boolean;
  notice?: string;
  page: number;
  pageSize: number;
  totalDiscovered: number;
  videos: VideoItem[];
}

export interface DownloadJob {
  id: string;
  url: string;
  title: string;
  platform: string;
  category: 'short' | 'long' | 'other';
  quality: string;
  format: string;
  status: 'queued' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  speed: string;
  file_size: string;
  eta: string;
  output_path?: string;
  error_message?: string;
  created_at: string;
}

export interface UserSettings {
  download_dir: string;
  separate_folders: number;
  max_concurrent: number;
  default_quality: string;
  default_format: string;
  auto_download_enabled: number;
}

export interface StorageInfo {
  ok: boolean;
  path: string;
  totalGB?: number;
  freeGB?: number;
  usedGB?: number;
}

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE =
  (import.meta as any).env?.VITE_API_URL ||
  (typeof window !== 'undefined' && localStorage.getItem('omni_api_url')) ||
  (isLocalhost ? '' : 'https://omni-downloader-api-19na.onrender.com');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error('Backend API is not connected. Run locally (npm run dev) or set VITE_API_URL.');
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  if (!data) throw new Error('Backend API is not connected. Run locally (npm run dev) or set VITE_API_URL.');
  return data;
}

export const api = {
  authSignup: (email: string, displayName?: string) =>
    request<{ user: { id: string; email: string; display_name: string } }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, displayName }),
    }),
  authLogin: (email: string) =>
    request<{ user: { id: string; email: string; display_name: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  health: () => request<{ status: string; ytDlpAvailable: boolean }>('/api/health'),
  scan: (url: string, page = 1) =>
    request<ScanResponse>('/api/scan', { method: 'POST', body: JSON.stringify({ url, page }) }),
  scanPhotos: (url: string) =>
    request<{ pageUrl: string; count: number; photos: { id: string; url: string; title: string; ext: string; platform: string; category: string }[] }>(
      '/api/scan-photos',
      { method: 'POST', body: JSON.stringify({ url }) }
    ),
  scanFbPosts: (url: string) =>
    request<{ targetId: string; count: number; posts: { id: string; message: string; createdTime: string; imageUrl: string; permalink: string }[] }>(
      '/api/scan-fb-posts',
      { method: 'POST', body: JSON.stringify({ url }) }
    ),
  downloadFbPosts: (posts: any[]) =>
    request<{ saved: number; folder: string }>('/api/download/fb-posts', {
      method: 'POST',
      body: JSON.stringify({ posts }),
    }),
  downloadSingle: (payload: {
    url: string;
    title?: string;
    platform?: string;
    category?: string;
    quality?: string;
    format?: string;
  }) => request<{ duplicate: boolean; job: DownloadJob }>('/api/download/single', { method: 'POST', body: JSON.stringify(payload) }),
  downloadBatch: (items: any[]) =>
    request<{ count: number }>('/api/download/batch', { method: 'POST', body: JSON.stringify({ items }) }),
  getDownloads: (status?: string) =>
    request<{ jobs: DownloadJob[] }>(`/api/downloads${status ? `?status=${status}` : ''}`),
  getDownloadStats: () =>
    request<{ stats: { queued: number; downloading: number; paused: number; completed: number; failed: number; cancelled: number } }>(
      '/api/downloads/stats'
    ),
  pauseJob: (id: string) => request<{ job: DownloadJob }>(`/api/downloads/${id}/pause`, { method: 'POST' }),
  resumeJob: (id: string) => request<{ job: DownloadJob }>(`/api/downloads/${id}/resume`, { method: 'POST' }),
  cancelJob: (id: string) => request<{ job: DownloadJob }>(`/api/downloads/${id}/cancel`, { method: 'POST' }),
  retryJob: (id: string) => request<{ job: DownloadJob }>(`/api/downloads/${id}/retry`, { method: 'POST' }),
  retryFailed: () => request<{ retried: number }>('/api/downloads/retry-failed', { method: 'POST' }),
  clearDownloads: () => request<{ cleared: boolean }>('/api/downloads/clear', { method: 'POST' }),
  getChannels: () => request<{ channels: any[] }>('/api/channels'),
  addChannel: (payload: { url: string; name?: string; checkIntervalMinutes?: number }) =>
    request<{ channel: any; duplicate?: boolean }>('/api/channels', { method: 'POST', body: JSON.stringify(payload) }),
  deleteChannel: (id: string) => request<{ deleted: boolean }>(`/api/channels/${id}`, { method: 'DELETE' }),
  getSettings: () => request<{ settings: UserSettings; storage: StorageInfo }>('/api/settings'),
  updateSettings: (payload: Partial<UserSettings>) =>
    request<{ settings: UserSettings; storage: StorageInfo }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getFiles: () => request<{ files: any[]; baseDir: string }>('/api/files'),
  browseFolder: () =>
    request<{ canceled: boolean; path: string | null; settings?: UserSettings; storage?: StorageInfo }>(
      '/api/browse-folder',
      { method: 'POST' }
    ),
  getHistory: () => request<{ history: any[] }>('/api/history'),
  getPlatforms: () => request<{ platforms: any[] }>('/api/platforms'),
};
