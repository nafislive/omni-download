import React, { useEffect, useState, useCallback } from 'react';
import { api, DownloadJob, PageId, StorageInfo, UserSettings } from './api/client';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { Dashboard } from './pages/Dashboard';
import { SingleDownload } from './pages/SingleDownload';
import { ChannelDownload } from './pages/ChannelDownload';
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
  const [user, setUser] = useState<{ id: string; email: string; display_name: string } | null>(() => {
    try {
      const saved = localStorage.getItem('omni_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authEmail, setAuthEmail] = useState('');
  const [authName, setAuthName] = useState('');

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
      />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Mobile Header */}
        <header className="md:hidden h-14 px-4 border-b border-[#203126] flex items-center justify-between bg-[#070a08]/95 sticky top-0 z-20">
          <span className="font-black tracking-tight text-sm">
            OMNI <em className="not-italic text-[#39f04b]">DOWNLOADER</em>
          </span>
          <div className="flex items-center gap-2.5">
            {user ? (
              <button
                onClick={() => {
                  localStorage.removeItem('omni_user');
                  setUser(null);
                  showToast('Logged out');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#101812] border border-[#2a3d2e] text-[10px] font-bold text-[#d8e4d9]"
              >
                Logout ({user.display_name})
              </button>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-[#39f04b] text-[#061008] text-[10px] font-extrabold"
              >
                Sign In
              </button>
            )}
            <span
              className={`w-2 h-2 rounded-full ${
                apiOnline ? 'bg-[#39f04b] shadow-[0_0_8px_#39f04b]' : 'bg-red-500'
              }`}
            />
          </div>
        </header>

        {/* Desktop Top Auth Bar */}
        <div className="hidden md:flex items-center justify-end gap-3 px-7 pt-4 max-w-6xl w-full mx-auto">
          {user ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#91a094]">
                Signed in as <b className="text-[#39f04b]">{user.display_name}</b> (Unlimited Bulk)
              </span>
              <button
                onClick={() => {
                  localStorage.removeItem('omni_user');
                  setUser(null);
                  showToast('Logged out');
                }}
                className="px-3 py-1.5 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold text-[#d8e4d9] hover:border-[#39f04b]/50"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#91a094]">Guest (2 free downloads)</span>
              <button
                onClick={() => {
                  setAuthMode('login');
                  setAuthModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#101812] border border-[#2a3d2e] text-xs font-bold text-[#d8e4d9]"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setAuthMode('signup');
                  setAuthModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold"
              >
                Sign Up Free
              </button>
            </div>
          )}
        </div>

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

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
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
                const res =
                  authMode === 'signup'
                    ? await api.authSignup(authEmail, authName)
                    : await api.authLogin(authEmail);
                localStorage.setItem('omni_user', JSON.stringify(res.user));
                setUser(res.user);
                setAuthModalOpen(false);
                showToast(`Welcome, ${res.user.display_name}! Unlimited bulk downloads unlocked.`);
              } catch (err: any) {
                showToast(err.message || 'Authentication failed');
              }
            }}
            className="w-full max-w-sm p-5 rounded-2xl border border-[#28432d] bg-[#0b100d] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{authMode === 'signup' ? 'Create Account' : 'Sign In'}</h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="text-xs text-[#91a094] hover:text-white"
              >
                ✕
              </button>
            </div>
            {authMode === 'signup' && (
              <input
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder="Display Name"
                className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
              />
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Email address"
              className="w-full px-3 py-2.5 rounded-xl bg-[#0d140f] border border-[#2a3d2e] text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#39f04b] text-[#061008] text-xs font-extrabold"
            >
              {authMode === 'signup' ? 'Sign Up & Unlock Bulk Downloads' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                const sbUrl = (import.meta as any).env?.VITE_SUPABASE_URL;
                if (sbUrl) {
                  window.location.href = `${sbUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(window.location.origin)}`;
                } else {
                  showToast('Configure VITE_SUPABASE_URL & Google OAuth in Supabase Dashboard to enable Google Sign-In.');
                }
              }}
              className="w-full py-2.5 rounded-xl bg-[#101812] border border-[#2a3d2e] text-[#d8e4d9] text-xs font-bold hover:border-[#39f04b]/50"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}
              className="w-full text-[11px] text-[#91a094] hover:text-[#39f04b]"
            >
              {authMode === 'signup' ? 'Already have an account? Sign In' : 'Need an account? Sign Up Free'}
            </button>
          </form>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#142319] border border-[#3b7942] text-[#d8ffdc] text-xs font-semibold shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
