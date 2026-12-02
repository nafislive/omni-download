import React, { useEffect, useState } from 'react';
import { FolderOpen, FileVideo, History as HistoryIcon, Save } from 'lucide-react';
import { api, StorageInfo, UserSettings } from '../api/client';

export const MyDownloadsPage: React.FC = () => {
  const [files, setFiles] = useState<any[]>([]);
  const [baseDir, setBaseDir] = useState('');

  useEffect(() => {
    api.getFiles().then((r) => {
      setFiles(r.files);
      setBaseDir(r.baseDir);
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">My Downloads</h2>
        <p className="text-xs text-[#91a094] mt-1">Local files organized in {baseDir}</p>
      </div>
      <div className="rounded-2xl border border-[#203126] bg-[#0b100d] divide-y divide-[#1a261d]">
        {files.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#849287]">No downloaded files found in local folders yet.</div>
        ) : (
          files.map((f, i) => (
            <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileVideo className="w-4 h-4 text-[#39f04b] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{f.name}</div>
                  <div className="text-[10px] text-[#819084]">{f.folder} · {f.sizeLabel}</div>
                </div>
              </div>
              <span className="px-2 py-1 rounded bg-[#16241a] text-[#9bf5a4] text-[10px] font-bold uppercase">
                {f.category}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const HistoryPage: React.FC = () => {
  const [history, setHistory] = useState<any[]>([]);
  useEffect(() => {
    api.getHistory().then((r) => setHistory(r.history));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Download History</h2>
        <p className="text-xs text-[#91a094] mt-1">Completed download log</p>
      </div>
      <div className="rounded-2xl border border-[#203126] bg-[#0b100d] divide-y divide-[#1a261d]">
        {history.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#849287]">No completed downloads in history yet.</div>
        ) : (
          history.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <HistoryIcon className="w-4 h-4 text-[#39f04b] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{h.title}</div>
                  <div className="text-[10px] text-[#819084] truncate">{h.platform} · {h.category} · {h.completed_at}</div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const FolderManagerPage: React.FC<{
  settings: UserSettings | null;
  storage: StorageInfo | null;
  onChooseFolder: () => void;
}> = ({ settings, storage, onChooseFolder }) => (
  <div className="space-y-4">
    <div>
      <h2 className="text-xl font-bold tracking-tight">Folder Manager</h2>
      <p className="text-xs text-[#91a094] mt-1">
        Videos are automatically sorted into Shorts/ and Long Videos/ subfolders.
      </p>
    </div>
    <div className="p-5 rounded-2xl border border-[#203126] bg-[#0b100d] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold">Active Destination</div>
          <div className="text-xs text-[#91a094] mt-1 break-all">{settings?.download_dir}</div>
        </div>
        <button
          onClick={onChooseFolder}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold shrink-0"
        >
          <FolderOpen className="w-4 h-4" /> Choose Folder
        </button>
      </div>
      {storage?.ok && (
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#1e2b21] text-xs">
          <div><span className="text-[#91a094] block">Total</span><b>{storage.totalGB} GB</b></div>
          <div><span className="text-[#91a094] block">Used</span><b>{storage.usedGB} GB</b></div>
          <div><span className="text-[#91a094] block">Free</span><b className="text-[#39f04b]">{storage.freeGB} GB</b></div>
        </div>
      )}
    </div>
  </div>
);

export const SettingsPage: React.FC<{
  settings: UserSettings | null;
  onSaved: () => void;
  onToast: (msg: string) => void;
  onChooseFolder: () => void;
}> = ({ settings, onSaved, onToast, onChooseFolder }) => {
  const [downloadDir, setDownloadDir] = useState(settings?.download_dir || '');
  const [maxConcurrent, setMaxConcurrent] = useState(settings?.max_concurrent || 3);
  const [separateFolders, setSeparateFolders] = useState(Boolean(settings?.separate_folders ?? 1));

  useEffect(() => {
    if (settings) {
      setDownloadDir(settings.download_dir);
      setMaxConcurrent(settings.max_concurrent);
      setSeparateFolders(Boolean(settings.separate_folders));
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.updateSettings({
        download_dir: downloadDir,
        max_concurrent: maxConcurrent,
        separate_folders: separateFolders ? 1 : 0,
      });
      onToast('Settings saved');
      onSaved();
    } catch (err: any) {
      onToast(err.message || 'Failed to save settings');
    }
  };

  return (
    <div className="max-w-xl space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Settings</h2>
        <p className="text-xs text-[#91a094] mt-1">Configure download paths, concurrency, and folder sorting.</p>
      </div>
      <form onSubmit={handleSave} className="p-5 rounded-2xl border border-[#203126] bg-[#0b100d] space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1.5">Download Directory</label>
          <div className="flex gap-2">
            <input
              value={downloadDir}
              onChange={(e) => setDownloadDir(e.target.value)}
              className="flex-1 px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={onChooseFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold text-[#d8e4d9] hover:border-[#39f04b]/50 shrink-0"
            >
              <FolderOpen className="w-4 h-4 text-[#39f04b]" /> Browse
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1.5">Max Concurrent Downloads</label>
          <input
            type="number"
            min={1}
            max={1000}
            value={maxConcurrent}
            onChange={(e) => setMaxConcurrent(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
          />
        </div>
        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span>Separate Shorts & Long Videos into subfolders</span>
          <input
            type="checkbox"
            checked={separateFolders}
            onChange={(e) => setSeparateFolders(e.target.checked)}
            className="accent-[#39f04b] w-4 h-4"
          />
        </label>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold"
        >
          <Save className="w-4 h-4" /> Save Settings
        </button>
      </form>
    </div>
  );
};
