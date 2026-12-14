import React, { useState } from 'react';
import { FileText, Search, Download, CheckSquare, Square, Loader2 } from 'lucide-react';
import { api } from '../api/client';

interface FbPost {
  id: string;
  message: string;
  createdTime: string;
  imageUrl: string;
  permalink: string;
}

export const FbPosts: React.FC<{ onToast: (msg: string) => void }> = ({ onToast }) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState<FbPost[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return onToast('Paste a Facebook Page or Group URL first.');
    setLoading(true);
    try {
      const res = await api.scanFbPosts(url.trim());
      setPosts(res.posts);
      setSelected(new Set());
      onToast(`Found ${res.count} Facebook post(s).`);
    } catch (err: any) {
      onToast(err.message || 'Failed to scan Facebook posts');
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

  const savePosts = async (items: FbPost[]) => {
    if (items.length === 0) return onToast('Select at least one post first.');
    try {
      const res = await api.downloadFbPosts(items);
      onToast(`Saved ${res.saved} post(s) (text + photo) to ${res.folder}`);
    } catch (err: any) {
      onToast(err.message || 'Failed to save posts');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#39f04b]" /> Facebook Posts (Text + Photo)
          </h2>
          <p className="text-xs text-[#91a094] mt-1">
            Scan a Facebook Page or Group (requires FACEBOOK_ACCESS_TOKEN in .env) and save posts with text & photos.
          </p>
        </div>
        {posts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => savePosts(posts.filter((p) => selected.has(p.id)))}
              className="px-4 py-2 rounded-xl bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-xs font-extrabold"
            >
              ↓ Save Selected ({selected.size})
            </button>
            <button
              onClick={() => savePosts(posts)}
              className="px-4 py-2 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold"
            >
              ↓ Save All ({posts.length})
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-2 p-2 bg-[#0d140f] border border-[#34513a] rounded-2xl">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.facebook.com/pagename or /groups/groupid..."
          className="flex-1 bg-transparent outline-none text-xs text-white px-3 py-2 placeholder:text-[#718074]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 bg-[#39f04b] text-[#061008] font-extrabold text-xs px-5 py-2.5 rounded-xl"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Scan Posts
        </button>
      </form>

      {posts.length > 0 && (
        <div className="space-y-3">
          {posts.map((p) => {
            const isSelected = selected.has(p.id);
            return (
              <div key={p.id} className="p-4 rounded-2xl border border-[#203126] bg-[#0b100d] flex gap-3 items-start">
                <button onClick={() => toggle(p.id)} className="mt-1 text-[#39f04b]">
                  {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[#91a094]" />}
                </button>
                {p.imageUrl && (
                  <img src={p.imageUrl} alt="Post" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-[#819084] mb-1">{p.createdTime}</div>
                  <p className="text-xs text-[#f2f7f2] whitespace-pre-wrap line-clamp-4">{p.message || '(No text)'}</p>
                </div>
                <button
                  onClick={() => savePosts([p])}
                  className="px-3 py-1.5 rounded-lg bg-[#142719] border border-[#2e6837] text-[#b4ffba] text-[11px] font-bold shrink-0 inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Save
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
