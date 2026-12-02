import React, { useState } from 'react';
import { Download, Link2, Loader2, Search, Play } from 'lucide-react';
import { api, VideoItem } from '../api/client';

interface SingleDownloadProps {
  onToast: (msg: string) => void;
  onJobCreated: () => void;
}

export const SingleDownload: React.FC<SingleDownloadProps> = ({ onToast, onJobCreated }) => {
  const [url, setUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scannedVideo, setScannedVideo] = useState<VideoItem | null>(null);
  const [category, setCategory] = useState<'short' | 'long'>('long');
  const [quality, setQuality] = useState('1080p');
  const [format, setFormat] = useState('mp4');
  const [downloading, setDownloading] = useState(false);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return onToast('Paste a valid video URL first.');
    setScanning(true);
    setScannedVideo(null);
    try {
      const res = await api.scan(url.trim(), 1);
      const first = res.videos?.[0];
      if (!first) {
        onToast('No video found at this URL.');
        return;
      }
      setScannedVideo(first);
      setCategory(first.category === 'short' ? 'short' : 'long');
      onToast('Video scanned! Choose quality/folder and click Start Download.');
    } catch (err: any) {
      onToast(err.message || 'Failed to scan video');
    } finally {
      setScanning(false);
    }
  };

  const handleDownload = async () => {
    if (!scannedVideo) return;
    setDownloading(true);
    try {
      const res = await api.downloadSingle({
        url: scannedVideo.url,
        title: scannedVideo.title,
        platform: scannedVideo.platform,
        category,
        quality,
        format,
      });
      onToast(res.duplicate ? 'Already in queue or completed!' : 'Added to download queue.');
      onJobCreated();
    } catch (err: any) {
      onToast(err.message || 'Failed to enqueue download');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Single Video Download</h2>
        <p className="text-xs text-[#91a094] mt-1">
          Paste a video link to scan its details first, then download into Shorts or Long Videos.
        </p>
      </div>

      {/* Step 1: Scan Video */}
      <form onSubmit={handleScan} className="p-5 rounded-2xl border border-[#203126] bg-[#0b100d] space-y-3">
        <label className="block text-xs font-semibold">Video URL</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] focus-within:border-[#39f04b]">
            <Link2 className="w-4 h-4 text-[#91a094] shrink-0" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or /shorts/..."
              className="flex-1 bg-transparent outline-none text-xs text-white placeholder:text-[#718074]"
            />
          </div>
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex items-center justify-center gap-2 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-[0_0_20px_#39f04b26] hover:bg-[#4df55e] transition disabled:opacity-60 shrink-0"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Scan Video
          </button>
        </div>
      </form>

      {/* Step 2: Preview & Download (shown after scan) */}
      {scannedVideo && (
        <div className="p-5 rounded-2xl border border-[#28432d] bg-[#0b100d] space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="w-28 h-16 rounded-xl bg-gradient-to-br from-[#203d25] via-[#101812] to-[#315b31] flex items-center justify-center overflow-hidden shrink-0">
              {scannedVideo.thumbnailUrl ? (
                <img src={scannedVideo.thumbnailUrl} alt={scannedVideo.title} className="w-full h-full object-cover" />
              ) : (
                <Play className="w-5 h-5 text-[#caffce]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{scannedVideo.title}</div>
              <div className="text-[11px] text-[#91a094] flex items-center gap-2 mt-1">
                <span className="uppercase">{scannedVideo.platform}</span>
                <span>•</span>
                <span>{scannedVideo.durationLabel}</span>
                <span>•</span>
                <span className="uppercase text-[#39f04b] font-semibold">{scannedVideo.category}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Folder Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'short' | 'long')}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
              >
                <option value="short">Shorts / Reels</option>
                <option value="long">Long Videos</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Quality</label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
              >
                <option value="1080p">1080p HD</option>
                <option value="720p">720p</option>
                <option value="480p">480p</option>
                <option value="best">Best Available</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
              >
                <option value="mp4">MP4</option>
                <option value="webm">WebM</option>
                <option value="mkv">MKV</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#39f04b] text-[#061008] font-extrabold text-xs py-3 rounded-xl shadow-[0_0_20px_#39f04b26] hover:bg-[#4df55e] transition disabled:opacity-60"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Start Download
          </button>
        </div>
      )}
    </div>
  );
};
