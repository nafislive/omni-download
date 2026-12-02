import React, { useState, useEffect, useMemo } from 'react';
import { Search, Download, CheckSquare, Square, Play, Loader2, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, DownloadJob, ScanResponse, VideoItem } from '../api/client';

interface ChannelDownloadProps {
  initialUrl?: string;
  jobs: DownloadJob[];
  stats: { queued: number; downloading: number; paused: number; completed: number; failed: number; cancelled: number };
  onToast: (msg: string) => void;
  onJobsUpdated: () => void;
}

export const ChannelDownload: React.FC<ChannelDownloadProps> = ({ initialUrl = '', jobs, stats, onToast, onJobsUpdated }) => {
  const [url, setUrl] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);
  const [filter, setFilter] = useState<'all' | 'short' | 'long'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (initialUrl) {
      setUrl(initialUrl);
      handleScan(initialUrl);
    }
  }, [initialUrl]);

  const handleScan = async (targetUrl = url, page = 1) => {
    if (!targetUrl.trim()) return onToast('Paste a channel or playlist URL first.');
    setLoading(true);
    try {
      const res = await api.scan(targetUrl.trim(), page);
      setScanResult(res);
      setSelectedIds(new Set());
    } catch (err: any) {
      onToast(err.message || 'Scan failed');
    } finally {
      setLoading(false);
    }
  };

  const videos = scanResult?.videos || [];
  const filtered = videos.filter((v) => filter === 'all' || v.category === filter);
  const shortsCount = videos.filter((v) => v.category === 'short').length;
  const longCount = videos.filter((v) => v.category === 'long').length;

  const jobByUrl = useMemo(() => {
    const map = new Map<string, DownloadJob>();
    for (const j of jobs) {
      map.set(j.url, j);
    }
    return map;
  }, [jobs]);

  const activeCount = stats.downloading;
  const queuedCount = stats.queued;
  const completedCount = stats.completed;
  const failedCount = stats.failed;
  const totalTracked = activeCount + queuedCount + completedCount + failedCount;
  const overallPct = totalTracked > 0 ? Math.round((completedCount / totalTracked) * 100) : 0;

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const selectCategory = (cat: 'all' | 'short' | 'long') => {
    const ids = videos.filter((v) => cat === 'all' || v.category === cat).map((v) => v.id);
    setSelectedIds(new Set(ids));
  };

  const downloadItems = async (items: VideoItem[]) => {
    if (items.length === 0) return onToast('Select at least one video first.');
    try {
      await api.downloadBatch(
        items.map((v) => ({
          url: v.url,
          title: v.title,
          platform: v.platform,
          category: v.category,
        }))
      );
      onToast(`${items.length} video(s) added to download queue.`);
      onJobsUpdated();
    } catch (err: any) {
      onToast(err.message || 'Failed to enqueue batch');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Channel & Batch Download</h2>
          <p className="text-xs text-[#91a094] mt-1">
            Scan a channel, separate Shorts and Long Videos, and download individually or in batches.
          </p>
        </div>
        {scanResult && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => selectCategory('short')}
              className="px-3 py-2 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold hover:border-[#39f04b]/50"
            >
              Select Shorts ({shortsCount})
            </button>
            <button
              onClick={() => selectCategory('long')}
              className="px-3 py-2 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold hover:border-[#39f04b]/50"
            >
              Select Long ({longCount})
            </button>
            <button
              onClick={() => downloadItems(videos.filter((v) => selectedIds.has(v.id)))}
              className="px-4 py-2 rounded-xl bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-xs font-extrabold"
            >
              ↓ Download Selected ({selectedIds.size})
            </button>
            <button
              onClick={() => downloadItems(filtered)}
              className="px-4 py-2 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold shadow-[0_0_20px_#39f04b26]"
            >
              ↓ Download All ({filtered.length})
            </button>
          </div>
        )}
      </div>

      {/* Scan Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleScan();
        }}
        className="flex flex-col sm:flex-row gap-2 p-2 bg-[#0d140f] border border-[#34513a] rounded-2xl"
      >
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste YouTube channel, Facebook page, TikTok profile, or playlist URL..."
          className="flex-1 bg-transparent outline-none text-xs text-white px-3 py-2 placeholder:text-[#718074]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-5 py-2.5 rounded-xl"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Scan Channel
        </button>
      </form>

      {scanResult?.notice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#27522e] bg-[#0c1b0f] text-xs text-[#a9f7b0]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#39f04b]" />
          <span>{scanResult.notice}</span>
        </div>
      )}

      {/* Live Download Monitor */}
      {totalTracked > 0 && (
        <div className="p-3.5 rounded-2xl border border-[#28432d] bg-[#0c150e] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-[#39f04b]">Live Download Monitor</span>
              <span className="text-[#91a094]">Downloading: <b className="text-white">{activeCount}</b></span>
              <span className="text-[#91a094]">Queued: <b className="text-white">{queuedCount}</b></span>
              <span className="text-[#91a094]">Completed: <b className="text-[#39f04b]">{completedCount}</b></span>
              {failedCount > 0 && <span className="text-red-400">Failed: <b>{failedCount}</b></span>}
            </div>
            <span className="text-[11px] font-bold text-[#a7ffad]">
              {activeCount === 0 && queuedCount === 0 && completedCount > 0
                ? `All Downloads Complete (${completedCount}/${totalTracked})`
                : `${completedCount} / ${totalTracked} (${overallPct}%)`}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#1c2a1f] overflow-hidden">
            <div className="h-full bg-[#39f04b] transition-all duration-300" style={{ width: `${overallPct}%` }} />
          </div>
        </div>
      )}

      {/* Filters */}
      {scanResult && (
        <>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', `Everything (${videos.length})`],
                ['short', `Shorts (${shortsCount})`],
                ['long', `Long Videos (${longCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  filter === key
                    ? 'bg-[#17351d] text-[#a7ffad] border-[#398e43]'
                    : 'bg-[#0d140f] text-[#a8b5aa] border-[#293a2d]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-[#203126] bg-[#0b100d] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e2b21] text-xs">
              <span className="font-bold">{scanResult.channelName}</span>
              <span className="text-[#8b998d]">
                {filtered.length} videos · {scanResult.sourceMode}
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#849287]">No videos in this category.</div>
            ) : (
              <div className="divide-y divide-[#1a261d]">
                {filtered.map((v) => {
                  const checked = selectedIds.has(v.id);
                  return (
                    <div
                      key={v.id}
                      className="grid grid-cols-[24px_76px_minmax(0,1fr)_auto] sm:grid-cols-[24px_94px_minmax(0,1fr)_80px_80px_auto] gap-3 items-center px-4 py-3 hover:bg-[#101a12]"
                    >
                      <button onClick={() => toggleSelect(v.id)} className="text-[#39f04b]">
                        {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[#718074]" />}
                      </button>
                      <div className="h-12 rounded-lg bg-gradient-to-br from-[#203d25] via-[#101812] to-[#315b31] flex items-center justify-center relative overflow-hidden">
                        {v.thumbnailUrl ? (
                          <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                        ) : (
                          <Play className="w-4 h-4 text-[#caffce]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{v.title}</div>
                        <div className="text-[10px] text-[#819084] flex gap-2 mt-0.5">
                          <span className="uppercase">{v.platform}</span>
                          <span>{v.durationLabel}</span>
                          {v.publishedAt && <span>{v.publishedAt}</span>}
                        </div>
                      </div>
                      <span
                        className={`hidden sm:inline-block text-center px-2 py-1 rounded text-[10px] font-bold uppercase ${
                          v.category === 'short'
                            ? 'bg-[#16241a] text-[#9bf5a4] border border-[#2b4930]'
                            : 'bg-[#17201a] text-[#d4e2d6] border border-[#344238]'
                        }`}
                      >
                        {v.category}
                      </span>
                      <span className="hidden sm:inline-block text-[11px] text-[#a4b1a5]">{v.fileSizeLabel}</span>
                      {(() => {
                        const job = jobByUrl.get(v.url);
                        if (job?.status === 'completed') {
                          return (
                            <span className="px-2.5 py-1.5 rounded-lg bg-[#17351d] border border-[#398e43] text-[#a7ffad] text-[11px] font-bold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#39f04b]" /> Done
                            </span>
                          );
                        }
                        if (job?.status === 'downloading' || job?.status === 'queued') {
                          return (
                            <span className="px-2.5 py-1.5 rounded-lg bg-[#101812] border border-[#2a3d2e] text-[#39f04b] text-[11px] font-bold inline-flex items-center gap-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" /> {Math.round(job.progress)}%
                            </span>
                          );
                        }
                        if (job?.status === 'failed') {
                          return (
                            <span className="px-2.5 py-1.5 rounded-lg bg-red-950/50 border border-red-800/50 text-red-300 text-[11px] font-bold inline-flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5" /> Failed
                            </span>
                          );
                        }
                        return (
                          <button
                            onClick={() => downloadItems([v])}
                            className="px-3 py-1.5 rounded-lg bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-[11px] font-bold hover:bg-[#1b3622] inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Save
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
