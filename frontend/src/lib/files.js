// Shared download / activity helpers.

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next tick so Firefox/Safari finish the download first.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

const RECENT_KEY = 'oc_recent_files';
const STATS_KEY = 'oc_stats';

/* Record a finished conversion for the dashboard (local, non-sensitive). */
export function logActivity({ name, tool, category }) {
  try {
    const recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    recent.unshift({
      name: String(name || 'file'),
      tool: String(tool || 'Tool'),
      category: String(category || 'other'),
      at: new Date().toISOString()
    });
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, 12)));

    const stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{"total":0,"byCategory":{}}');
    stats.total = (stats.total || 0) + 1;
    stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* storage full or blocked — activity logging is best-effort */
  }
}

export function getRecent() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
}

export function getStats() {
  try {
    return JSON.parse(localStorage.getItem(STATS_KEY) || '{"total":0,"byCategory":{}}');
  } catch {
    return { total: 0, byCategory: {} };
  }
}

export function replaceExtension(filename, ext) {
  const base = String(filename || 'output').replace(/\.[^.]+$/, '');
  return `${base}.${ext.replace(/^\./, '')}`;
}
