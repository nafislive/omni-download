import React from 'react';
import { LayoutDashboard, Download, Tv, Activity, Settings } from 'lucide-react';
import { PageId } from '../api/client';

interface MobileNavProps {
  activePage: PageId;
  onSelect: (page: PageId) => void;
}

const MOBILE_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'single', label: 'Single', icon: Download },
  { id: 'channel', label: 'Channel', icon: Tv },
  { id: 'manager', label: 'Queue', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const MobileNav: React.FC<MobileNavProps> = ({ activePage, onSelect }) => {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#070a08]/95 backdrop-blur-xl border-t border-[#203126] flex items-center justify-around py-2 px-1">
      {MOBILE_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activePage === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
              active ? 'text-[#39f04b]' : 'text-[#91a094]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
