import React from 'react';
import { Pause, Play, RotateCcw, X, AlertCircle } from 'lucide-react';
import { api, DownloadJob } from '../api/client';

interface DownloadManagerProps {
  title?: string;
  jobs: DownloadJob[];
  onRefresh: () => void;
  onToast: (msg: string) => void;
}

export const DownloadManager: React.FC<DownloadManagerProps> = ({
  title = 'Download Manager',
  jobs,
  onRefresh,
  onToast,
}) => {
  const handleAction = async (action: () => Promise<any>, msg: string) => {
    try {
      await action();
      onToast(msg);
      onRefresh();
    } catch (err: any) {
      onToast(err.message || 'Action failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <p className="text-xs text-[#91a094] mt-1">
            Monitor active, queued, paused, completed, and failed downloads.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleAction(() => api.retryFailed(), 'Retrying all failed downloads')}
            className="px-3.5 py-2 rounded-xl bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-xs font-bold hover:bg-[#1b3622]"
          >
            Retry Failed
          </button>
          <button
            onClick={() => handleAction(() => api.clearDownloads(), 'Queue cleared')}
            className="px-3.5 py-2 rounded-xl bg-red-950/40 border border-red-800/50 text-red-300 text-xs font-bold hover:bg-red-950/70"
          >
            Clear All
          </button>
          <button
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold hover:border-[#39f04b]/50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#203126] bg-[#0b100d] overflow-hidden">
        {jobs.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#849287]">No download jobs in queue.</div>
        ) : (
          <div className="divide-y divide-[#1a261d]">
            {jobs.map((job) => (
              <div key={job.id} className="p-4 space-y-2.5 hover:bg-[#101a12]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{job.title}</div>
                    <div className="text-[10px] text-[#819084] flex flex-wrap items-center gap-2 mt-1">
                      <span className="uppercase">{job.platform}</span>
                      <span>•</span>
                      <span className="uppercase">{job.category}</span>
                      <span>•</span>
                      <span>{job.file_size}</span>
                      <span>•</span>
                      <span className="uppercase font-semibold text-[#a7ffad]">{job.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(job.status === 'downloading' || job.status === 'queued') && (
                      <button
                        onClick={() => handleAction(() => api.pauseJob(job.id), 'Download paused')}
                        className="p-1.5 rounded-lg bg-[#101812] border border-[#2a3d2e] text-[#d8e4d9] hover:text-[#39f04b]"
                        title="Pause"
                      >
                        <Pause className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {job.status === 'paused' && (
                      <button
                        onClick={() => handleAction(() => api.resumeJob(job.id), 'Download resumed')}
                        className="p-1.5 rounded-lg bg-[#101812] border border-[#2a3d2e] text-[#39f04b]"
                        title="Resume"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(job.status === 'failed' || job.status === 'cancelled') && (
                      <button
                        onClick={() => handleAction(() => api.retryJob(job.id), 'Retrying download')}
                        className="p-1.5 rounded-lg bg-[#101812] border border-[#2a3d2e] text-[#39f04b]"
                        title="Retry"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {job.status !== 'completed' && job.status !== 'cancelled' && (
                      <button
                        onClick={() => handleAction(() => api.cancelJob(job.id), 'Download cancelled')}
                        className="p-1.5 rounded-lg bg-[#101812] border border-[#2a3d2e] text-red-400"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded-full bg-[#1c2a1f] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        job.status === 'failed' ? 'bg-red-500' : 'bg-[#39f04b]'
                      }`}
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-[#91a094] w-9 text-right">{Math.round(job.progress)}%</span>
                </div>

                {job.error_message && (
                  <div className="flex items-center gap-1.5 text-[11px] text-red-400">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{job.error_message}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
