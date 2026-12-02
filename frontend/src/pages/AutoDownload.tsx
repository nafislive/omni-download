import React, { useEffect, useState } from 'react';
import { Plus, Trash2, RefreshCw } from 'lucide-react';
import { api } from '../api/client';

interface AutoDownloadProps {
  onToast: (msg: string) => void;
}

export const AutoDownload: React.FC<AutoDownloadProps> = ({ onToast }) => {
  const [channels, setChannels] = useState<any[]>([]);
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [interval, setIntervalVal] = useState(60);

  const load = async () => {
    try {
      const res = await api.getChannels();
      setChannels(res.channels);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return onToast('Enter a channel URL');
    try {
      const res = await api.addChannel({ url: url.trim(), name: name.trim() || undefined, checkIntervalMinutes: interval });
      onToast(res.duplicate ? 'Channel already monitored' : 'Channel added to auto-monitor list');
      setUrl('');
      setName('');
      load();
    } catch (err: any) {
      onToast(err.message || 'Failed to add channel');
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteChannel(id);
    onToast('Channel removed');
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Auto Download & Channel Monitoring</h2>
        <p className="text-xs text-[#91a094] mt-1">
          Monitor permitted channels for new uploads while the app is running.
        </p>
      </div>

      <form onSubmit={handleAdd} className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d] grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Channel URL..."
          className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Label (optional)"
          className="px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-4 py-2.5 rounded-xl"
        >
          <Plus className="w-4 h-4" /> Add Channel
        </button>
      </form>

      <div className="rounded-2xl border border-[#203126] bg-[#0b100d] divide-y divide-[#1a261d]">
        {channels.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#849287]">No channels monitored yet.</div>
        ) : (
          channels.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="text-xs font-bold flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-[#39f04b]" />
                  {c.name}
                </div>
                <div className="text-[10px] text-[#819084] truncate mt-0.5">
                  {c.platform.toUpperCase()} · Every {c.check_interval_minutes}m · {c.url}
                </div>
              </div>
              <button
                onClick={() => handleDelete(c.id)}
                className="p-2 rounded-lg bg-[#101812] border border-[#2a3d2e] text-red-400 hover:bg-red-950/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
