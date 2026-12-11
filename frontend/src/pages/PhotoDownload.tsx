import React, { useState } from 'react';
import { Image, Search, Download, CheckSquare, Square, Loader2 } from 'lucide-react';
import { api } from '../api/client';

interface PhotoItem {
  id: string;
  url: string;
  title: string;
  ext: string;
  platform: string;
  category: string;
}

interface PhotoDownloadProps {
  onToast: (msg: string) => void;
  onJobsUpdated: () => void;
}

export const PhotoDownload: React.FC<PhotoDownloadProps> = ({ onToast, onJobsUpdated }) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return onToast('Paste a web page URL first.');
    setLoading(true);
    try {
      const res = await api.scanPhotos(url.trim());
      setPhotos(res.photos);
      setSelected(new Set());
      onToast(`Found ${res.count} photo(s) on this page.`);
    } catch (err: any) {
      onToast(err.message || 'Failed to scan photos');
    } finally {
      setLoading(false);
    }
  };

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const downloadItems = async (items: PhotoItem[]) => {
    if (items.length === 0) return onToast('Select at least one photo first.');
    try {
      await api.downloadBatch(
        items.map((p) => ({
          url: p.url,
          title: p.title,
          platform: 'photo',
          category: 'other',
          format: p.ext || 'jpg',
        }))
      );
      onToast(`${items.length} photo(s) added to download queue (Photos/ folder).`);
      onJobsUpdated();
    } catch (err: any) {
      onToast(err.message || 'Failed to enqueue photos');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Image className="w-5 h-5 text-[#39f04b]" /> Photo Download
          </h2>
          <p className="text-xs text-[#91a094] mt-1">
            Paste any web page URL to extract and download all photos into your Photos/ folder.
          </p>
        </div>
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelected(new Set(photos.map((p) => p.id)))}
              className="px-3 py-2 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold"
            >
              Select All ({photos.length})
            </button>
            <button
              onClick={() => downloadItems(photos.filter((p) => selected.has(p.id)))}
              className="px-4 py-2 rounded-xl bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-xs font-extrabold"
            >
              ↓ Download Selected ({selected.size})
            </button>
            <button
              onClick={() => downloadItems(photos)}
              className="px-4 py-2 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold shadow-[0_0_20px_#39f04b26]"
            >
              ↓ Download All ({photos.length})
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-2 p-2 bg-[#0d140f] border border-[#34513a] rounded-2xl">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste any web page URL (e.g. https://example.com/gallery)..."
          className="flex-1 bg-transparent outline-none text-xs text-white px-3 py-2 placeholder:text-[#718074]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-5 py-2.5 rounded-xl"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Scan Photos
        </button>
      </form>

      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {photos.map((p) => {
            const isSelected = selected.has(p.id);
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-[#203126] bg-[#0b100d] overflow-hidden flex flex-col"
              >
                <div className="h-36 bg-[#101812] relative overflow-hidden">
                  <img src={p.url} alt={p.title} className="w-full h-full object-cover" loading="lazy" />
                  <button
                    onClick={() => toggle(p.id)}
                    className="absolute top-2 left-2 p-1 rounded-lg bg-black/70 text-[#39f04b]"
                  >
                    {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[#91a094]" />}
                  </button>
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold truncate">{p.title}.{p.ext}</span>
                  <button
                    onClick={() => downloadItems([p])}
                    className="px-2.5 py-1 rounded-lg bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-[10px] font-bold shrink-0 inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
