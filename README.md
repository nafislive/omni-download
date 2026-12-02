# OMNI DOWNLOADER

Cross-platform **Desktop (Electron)** + **Mobile (PWA)** Video Downloader with automatic **Shorts** and **Long Videos** folder organization.

## Features
- **Preserved Dark Emerald UI**: Built on `#070a08` background with `#39f04b` neon emerald accents.
- **Desktop & Mobile**: Collapsible 10-section Desktop Dashboard + Mobile bottom navigation & PWA manifest.
- **Channel & Single Download**: Scan channels, filter `Everything` / `Shorts` / `Long Videos`, batch-select, and enqueue downloads.
- **Download Manager & Queue**: Concurrent download queue with Pause, Resume, Cancel, Retry, duplicate detection, and SQLite persistence.
- **Folder Manager**: Automatically organizes downloads into `OMNI_DOWNLOADS/Shorts/` and `OMNI_DOWNLOADS/Long Videos/`.
- **Secure Electron**: Context isolation enabled, `nodeIntegration: false`, sandboxed preload script, and native folder picker.

## Local Development Setup

1. **Install dependencies:**
   ```bash
   npm install
   npm --prefix frontend install
   npm --prefix desktop install
   ```

2. **Configure environment (optional):**
   Copy `.env.example` to `.env` if you want custom ports, download paths, or API keys.

3. **Run Backend + Frontend (Web / Mobile PWA):**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/health`

4. **Run Electron Desktop App:**
   ```bash
   npm run desktop
   ```

5. **Run Tests & Production Build:**
   ```bash
   npm test
   npm run build
   ```

> **Note on Platform Scanning/Downloading:** Direct `.mp4`/`.webm` URLs work out of the box. For YouTube, Facebook, TikTok, or Instagram links, install `yt-dlp` on your system `PATH` or configure official API credentials in `.env`.
