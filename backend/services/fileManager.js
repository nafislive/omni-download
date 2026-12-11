import fs from 'node:fs';
import path from 'node:path';

export const SUBFOLDERS = {
  short: 'Shorts',
  long: 'Long Videos',
  other: 'Other Videos',
  photo: 'Photos',
  history: 'Download History',
};

export function ensureFolderStructure(baseDir) {
  const resolved = path.resolve(baseDir);
  fs.mkdirSync(resolved, { recursive: true });
  for (const sub of Object.values(SUBFOLDERS)) {
    fs.mkdirSync(path.join(resolved, sub), { recursive: true });
  }
  return resolved;
}

export function getTargetFolder(baseDir, category = 'other', separateFolders = true) {
  const resolved = ensureFolderStructure(baseDir);
  if (!separateFolders) return resolved;
  const sub = SUBFOLDERS[category] || SUBFOLDERS.other;
  return path.join(resolved, sub);
}

export function verifyFolderPermissions(dirPath) {
  try {
    const resolved = path.resolve(dirPath);
    fs.mkdirSync(resolved, { recursive: true });
    fs.accessSync(resolved, fs.constants.R_OK | fs.constants.W_OK);
    return { ok: true, path: resolved };
  } catch (err) {
    return { ok: false, path: dirPath, error: err.message };
  }
}

export function getStorageInfo(dirPath) {
  try {
    const resolved = path.resolve(dirPath);
    fs.mkdirSync(resolved, { recursive: true });
    const stats = fs.statfsSync(resolved);
    const totalBytes = stats.blocks * stats.bsize;
    const freeBytes = stats.bavail * stats.bsize;
    const usedBytes = totalBytes - freeBytes;
    return {
      ok: true,
      path: resolved,
      totalGB: +(totalBytes / 1e9).toFixed(2),
      freeGB: +(freeBytes / 1e9).toFixed(2),
      usedGB: +(usedBytes / 1e9).toFixed(2),
    };
  } catch (err) {
    return { ok: false, path: dirPath, error: err.message };
  }
}

export function listDownloadedFiles(baseDir) {
  const resolved = ensureFolderStructure(baseDir);
  const results = [];
  for (const [category, folderName] of Object.entries(SUBFOLDERS)) {
    if (category === 'history') continue;
    const dir = path.join(resolved, folderName);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat.isFile()) {
        results.push({
          name: file,
          category,
          folder: folderName,
          path: fullPath,
          sizeBytes: stat.size,
          sizeLabel: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
          modifiedAt: stat.mtime.toISOString(),
        });
      }
    }
  }
  return results.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}
