import React, { useState } from 'react';
import { ArrowUpRight, FolderOpen, Film, Smartphone, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { DownloadJob, PageId, UserSettings } from '../api/client';

interface DashboardProps {
  jobs: DownloadJob[];
  settings: UserSettings | null;
  onQuickScan: (url: string) => void;
  onNavigate: (page: PageId) => void;
  onChooseFolder: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  jobs,
  settings,
  onQuickScan,
  onNavigate,
  onChooseFolder,
}) => {
  const [url, setUrl] = useState('');

  const completed = jobs.filter((j) => j.status === 'completed').length;
  const active = jobs.filter((j) => j.status === 'downloading' || j.status === 'queued').length;
  const shortsCount = jobs.filter((j) => j.category === 'short').length;
  const longCount = jobs.filter((j) => j.category === 'long').length;

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    onQuickScan(url.trim());
  };

  return (
    <div className="space-y-6">
      {/* Hero / Quick Scan */}
      <section className="text-center py-6 md:py-10 px-4 rounded-2xl border border-[#203126] bg-gradient-to-b from-[#0d1810] to-[#080d09]">
        <div className="inline-flex items-center gap-2 border border-[#27522e] bg-[#0c1b0f] rounded-full px-3 py-1 text-[#a9f7b0] text-[10px] font-black tracking-widest uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#39f04b] shadow-[0_0_10px_#39f04b]" />
          ALL YOUR VIDEOS. ONE PLACE.
        </div>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight mt-4 mb-2">
          One link. <span className="text-[#39f04b] drop-shadow-[0_0_24px_#39f04b35]">Every video.</span>
        </h1>
        <p className="text-xs md:text-sm text-[#91a094] max-w-xl mx-auto leading-relaxed">
          Paste a channel, profile, or video link to scan, separate Shorts and Long Videos into dedicated folders, and manage your downloads.
        </p>

        <form
          onSubmit={handleScan}
          className="flex flex-col sm:flex-row gap-2 max-w-2xl mx-auto mt-6 p-2 bg-[#0d140f] border border-[#34513a] rounded-2xl shadow-[0_15px_55px_#0008]"
        >
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste YouTube channel, Facebook page, TikTok profile, or video URL..."
            className="flex-1 bg-transparent border-0 outline-none text-white px-3 py-2 text-xs md:text-sm placeholder:text-[#718074]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-5 py-3 rounded-xl shadow-[0_0_20px_#39f04b26] hover:bg-[#4df55e] transition"
          >
            Scan Channel <ArrowUpRight className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* Folder Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#28432d] bg-gradient-to-r from-[#102015] to-[#0c120e]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#1b3320] flex items-center justify-center text-[#39f04b] shrink-0">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold">Download Destination</div>
            <div className="text-[11px] text-[#8c9b8e] truncate">
              {settings?.download_dir || 'Default local OMNI_DOWNLOADS folder'}
            </div>
          </div>
        </div>
        <button
          onClick={onChooseFolder}
          className="px-4 py-2 rounded-xl bg-[#101812] border border-[#2a3d2e] text-[#d8e4d9] text-xs font-bold hover:border-[#39f04b]/50 transition shrink-0"
        >
          Choose destination folder
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d]">
          <div className="flex items-center justify-between text-[#91a094] text-xs mb-2">
            <span>Shorts Queued/Saved</span>
            <Smartphone className="w-4 h-4 text-[#39f04b]" />
          </div>
          <div className="text-2xl font-black">{shortsCount}</div>
        </div>
        <div className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d]">
          <div className="flex items-center justify-between text-[#91a094] text-xs mb-2">
            <span>Long Videos</span>
            <Film className="w-4 h-4 text-[#39f04b]" />
          </div>
          <div className="text-2xl font-black">{longCount}</div>
        </div>
        <div className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d]">
          <div className="flex items-center justify-between text-[#91a094] text-xs mb-2">
            <span>Active / Queued</span>
            <Sparkles className="w-4 h-4 text-[#39f04b]" />
          </div>
          <div className="text-2xl font-black">{active}</div>
        </div>
        <div className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d]">
          <div className="flex items-center justify-between text-[#91a094] text-xs mb-2">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-[#39f04b]" />
          </div>
          <div className="text-2xl font-black">{completed}</div>
        </div>
      </div>

      {/* Recent Downloads */}
      <div className="rounded-2xl border border-[#203126] bg-[#0b100d] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#1e2b21]">
          <h2 className="text-xs font-bold">Recent Download Activity</h2>
          <button onClick={() => onNavigate('manager')} className="text-[11px] text-[#39f04b] font-semibold hover:underline">
            View all →
          </button>
        </div>
        {jobs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#849287]">
            No downloads yet. Paste a channel or video link above to get started.
          </div>
        ) : (
          <div className="divide-y divide-[#1a261d]">
            {jobs.slice(0, 5).map((job) => (
              <div key={job.id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#101a12]">
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{job.title}</div>
                  <div className="text-[10px] text-[#819084] flex items-center gap-2 mt-0.5">
                    <span className="uppercase">{job.platform}</span>
                    <span>•</span>
                    <span className="uppercase">{job.category}</span>
                    {job.error_message && (
                      <span className="text-red-400 inline-flex items-center gap-1 truncate">
                        <AlertCircle className="w-3 h-3" /> {job.error_message}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                    job.status === 'completed'
                      ? 'bg-[#16241a] text-[#9bf5a4] border border-[#2b4930]'
                      : job.status === 'failed'
                      ? 'bg-red-950/50 text-red-300 border border-red-800/50'
                      : 'bg-[#17201a] text-[#d4e2d6] border border-[#344238]'
                  }`}
                >
                  {job.status} {job.status === 'downloading' ? `${job.progress}%` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
