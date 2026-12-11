export type Lang = 'en' | 'bn';

export const TRANSLATIONS = {
  en: {
    nav: {
      dashboard: 'Dashboard',
      single: 'Single Download',
      channel: 'Channel Download',
      photos: 'Photo Download',
      auto: 'Auto Download',
      queue: 'Download Queue',
      manager: 'Download Manager',
      downloads: 'My Downloads',
      history: 'Download History',
      folders: 'Folder Manager',
      settings: 'Settings',
    },
    storage: 'Storage',
    free: 'free',
    backendOnline: 'Backend Connected',
    backendOffline: 'Backend Offline',
    langLabel: 'বাংলা',
  },
  bn: {
    nav: {
      dashboard: 'ড্যাশবোর্ড',
      single: 'সিঙ্গেল ডাউনলোড',
      channel: 'চ্যানেল ডাউনলোড',
      photos: 'ফটো ডাউনলোড',
      auto: 'অটো ডাউনলোড',
      queue: 'ডাউনলোড কিউ',
      manager: 'ডাউনলোড ম্যানেজার',
      downloads: 'আমার ডাউনলোড',
      history: 'ডাউনলোড হিস্ট্রি',
      folders: 'ফোল্ডার ম্যানেজার',
      settings: 'সেটিংস',
    },
    storage: 'স্টোরেজ',
    free: 'খালি',
    backendOnline: 'ব্যাকএন্ড সংযুক্ত',
    backendOffline: 'ব্যাকএন্ড অফলাইন',
    langLabel: 'English',
  },
} as const;
