import React, { useEffect, useState, useCallback } from 'react';
import { api, DownloadJob, PageId, StorageInfo, UserSettings } from './api/client';
import { Lang, TRANSLATIONS } from './i18n';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { Dashboard } from './pages/Dashboard';
import { SingleDownload } from './pages/SingleDownload';
import { ChannelDownload } from './pages/ChannelDownload';
import { PhotoDownload } from './pages/PhotoDownload';
import { FbPosts } from './pages/FbPosts';
import { DownloadManager } from './pages/DownloadManager';
import { AutoDownload } from './pages/AutoDownload';
import {
  MyDownloadsPage,
  HistoryPage,
  FolderManagerPage,
  SettingsPage,
} from './pages/FolderAndFiles';

declare global {
  interface Window {
    omniDesktop?: {
      selectFolder: () => Promise<string | null>;
      notify: (title: string, body: string) => void;
    };
  }
}

export function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [stats, setStats] = useState({ queued: 0, downloading: 0, paused: 0, completed: 0, failed: 0, cancelled: 0 });
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [apiOnline, setApiOnline] = useState(false);
  const [scanUrl, setScanUrl] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('omni_lang') === 'bn' ? 'bn' : 'en'));

  const toggleLang = () => {
    setLang((prev) => {
      const next = prev === 'en' ? 'bn' : 'en';
      localStorage.setItem('omni_lang', next);
      return next;
    });
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  }, []);

  const refreshData = useCallback(async () => {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocal && 'showDirectoryPicker' in window) {
      try {
        const handle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
        showToast(`Browser folder selected: ${handle.name}`);
      } catch {
        // user cancelled
      }
      return;
    }
    try {
      const [h, d, st, s] = await Promise.all([api.health(), api.getDownloads(), api.getDownloadStats(), api.getSettings()]);
      setApiOnline(h.status === 'ok');
      setJobs(d.jobs);
      setStats(st.stats);
      setSettings(s.settings);
      setStorage(s.storage);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
    const timer = setInterval(refreshData, 2500);
    return () => clearInterval(timer);
  }, [refreshData]);

  const handleChooseFolder = async () => {
    if (window.omniDesktop?.selectFolder) {
      const picked = await window.omniDesktop.selectFolder();
      if (picked) {
        await api.updateSettings({ download_dir: picked });
        showToast(`Destination set: ${picked}`);
        refreshData();
      }
      return;
    }
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocal && 'showDirectoryPicker' in window) {
      try {
        const handle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
        showToast(`Browser folder selected: ${handle.name}`);
      } catch {
        // user cancelled
      }
      return;
    }
    try {
      const res = await api.browseFolder();
      if (!res.canceled && res.path) {
        showToast(`Destination set: ${res.path}`);
        refreshData();
      }
    } catch (err: any) {
      showToast(err.message || 'Could not open folder picker');
    }
  };

  const handleQuickScan = (url: string) => {
    setScanUrl(url);
    setActivePage('channel');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#070a08] text-[#f2f7f2]">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        storage={storage}
        apiOnline={apiOnline}
        lang={lang}
        onToggleLang={toggleLang}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Mobile Header */}
        <header className="md:hidden h-14 px-4 border-b border-[#203126] flex items-center justify-between bg-[#070a08]/95 sticky top-0 z-20">
          <span className="font-black tracking-tight text-sm">
            OMNI <em className="not-italic text-[#39f04b]">DOWNLOADER</em>
          </span>
          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleLang}
              className="px-2.5 py-1 rounded-lg bg-[#0d130f] border border-[#203126] text-[10px] font-bold text-[#a7ffad]"
            >
              {TRANSLATIONS[lang].langLabel}
            </button>
            <span
              className={`w-2 h-2 rounded-full ${
                apiOnline ? 'bg-[#39f04b] shadow-[0_0_8px_#39f04b]' : 'bg-red-500'
              }`}
            />
          </div>
        </header>

        <main className="flex-1 p-4 md:p-7 max-w-6xl w-full mx-auto">
          {activePage === 'dashboard' && (
            <Dashboard
              jobs={jobs}
              settings={settings}
              onQuickScan={handleQuickScan}
              onNavigate={setActivePage}
              onChooseFolder={handleChooseFolder}
            />
          )}
          {activePage === 'single' && <SingleDownload onToast={showToast} onJobCreated={refreshData} />}
          {activePage === 'channel' && (
            <ChannelDownload initialUrl={scanUrl} jobs={jobs} stats={stats} onToast={showToast} onJobsUpdated={refreshData} />
          )}
          {activePage === 'photos' && <PhotoDownload onToast={showToast} onJobsUpdated={refreshData} />}
          {activePage === 'fbposts' && <FbPosts onToast={showToast} />}
          {activePage === 'auto' && <AutoDownload onToast={showToast} />}
          {(activePage === 'queue' || activePage === 'manager') && (
            <DownloadManager
              title={activePage === 'queue' ? 'Download Queue' : 'Download Manager'}
              jobs={jobs}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}
          {activePage === 'downloads' && <MyDownloadsPage />}
          {activePage === 'history' && <HistoryPage />}
          {activePage === 'folders' && (
            <FolderManagerPage settings={settings} storage={storage} onChooseFolder={handleChooseFolder} />
          )}
          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onSaved={refreshData}
              onToast={showToast}
              onChooseFolder={handleChooseFolder}
            />
          )}
        </main>
      </div>

      <MobileNav activePage={activePage} onSelect={setActivePage} />

      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#142319] border border-[#3b7942] text-[#d8ffdc] text-xs font-semibold shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
