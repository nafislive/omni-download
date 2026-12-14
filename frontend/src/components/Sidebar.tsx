import React from 'react';
import {
  LayoutDashboard,
  Download,
  Tv,
  RefreshCw,
  ListOrdered,
  Activity,
  FolderCheck,
  History,
  FolderCog,
  Settings,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Play,
  Image,
  Languages,
  FileText,
} from 'lucide-react';
import { PageId, StorageInfo } from '../api/client';
import { Lang, TRANSLATIONS } from '../i18n';

interface SidebarProps {
  activePage: PageId;
  onSelect: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  storage: StorageInfo | null;
  apiOnline: boolean;
  lang: Lang;
  onToggleLang: () => void;
}

const NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'single', label: 'Single Download', icon: Download },
  { id: 'channel', label: 'Channel Download', icon: Tv },
  { id: 'photos', label: 'Photo Download', icon: Image },
  { id: 'fbposts', label: 'FB Posts', icon: FileText },
  { id: 'auto', label: 'Auto Download', icon: RefreshCw },
  { id: 'queue', label: 'Download Queue', icon: ListOrdered },
  { id: 'manager', label: 'Download Manager', icon: Activity },
  { id: 'downloads', label: 'My Downloads', icon: FolderCheck },
  { id: 'history', label: 'Download History', icon: History },
  { id: 'folders', label: 'Folder Manager', icon: FolderCog },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelect,
  collapsed,
  onToggleCollapse,
  storage,
  apiOnline,
  lang,
  onToggleLang,
}) => {
  const t = TRANSLATIONS[lang];
  return (
    <aside
      className={`hidden md:flex flex-col border-r border-[#203126] bg-[#070a08]/95 backdrop-blur-xl transition-all duration-200 ${
        collapsed ? 'w-[74px]' : 'w-[250px]'
      } shrink-0 h-screen sticky top-0`}
    >
      {/* Brand */}
      <div className="h-[68px] px-4 flex items-center justify-between border-b border-[#203126]/80">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="h-9 w-9 rounded-[11px] bg-gradient-to-br from-[#83ff83] to-[#0bbd32] flex items-center justify-center text-[#061008] shadow-[0_0_20px_#39f04b45] shrink-0">
            <Play className="w-4 h-4 fill-current" />
          </div>
          {!collapsed && (
            <span className="font-black tracking-tight text-sm whitespace-nowrap">
              OMNI <em className="not-italic text-[#39f04b]">DOWNLOADER</em>
            </span>
          )}
        </div>
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg border border-[#203126] bg-[#0d130f] text-[#91a094] hover:text-[#39f04b] hover:border-[#39f04b]/40 transition"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-[#17351d] text-[#a7ffad] border border-[#398e43]/60 shadow-[0_0_16px_#39f04b18]'
                  : 'text-[#91a094] hover:text-[#f2f7f2] hover:bg-[#0d130f] border border-transparent'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#39f04b]' : ''}`} />
              {!collapsed && <span className="truncate">{t.nav[item.id]}</span>}
            </button>
          );
        })}
      </nav>

      {/* Storage & Status */}
      <div className="p-3 border-t border-[#203126]/80 space-y-2.5">
        {!collapsed && storage?.ok && (
          <div className="p-2.5 rounded-xl bg-[#0d130f] border border-[#203126]">
            <div className="flex items-center justify-between text-[11px] text-[#91a094] mb-1.5">
              <span className="flex items-center gap-1.5 font-medium text-[#f2f7f2]">
                <HardDrive className="w-3.5 h-3.5 text-[#39f04b]" /> Storage
              </span>
              <span>{storage.freeGB} GB free</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#1c2a1f] overflow-hidden">
              <div
                className="h-full bg-[#39f04b]"
                style={{
                  width: `${
                    storage.totalGB ? Math.min(100, Math.round(((storage.usedGB || 0) / storage.totalGB) * 100)) : 20
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px] text-[#91a094]">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                apiOnline ? 'bg-[#39f04b] shadow-[0_0_8px_#39f04b]' : 'bg-red-500'
              }`}
            />
            {!collapsed && <span>{apiOnline ? t.backendOnline : t.backendOffline}</span>}
          </div>
          {!collapsed && (
            <button
              onClick={onToggleLang}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0d130f] border border-[#203126] text-[10px] font-bold text-[#a7ffad] hover:border-[#39f04b]/50"
              title="Switch Language"
            >
              <Languages className="w-3 h-3" /> {t.langLabel}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
