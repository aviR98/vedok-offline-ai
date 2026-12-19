export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[i]}`;
}

export function formatMb(mb) {
  if (!Number.isFinite(mb) || mb < 0) return '0 MB';
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

export function formatDurationMs(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTokPerSec(tps) {
  if (!Number.isFinite(tps) || tps <= 0) return '—';
  return `${tps.toFixed(1)} tok/s`;
}

export function extractUrls(text) {
  if (typeof text !== 'string' || !text) return [];
  const matches = text.match(/https?:\/\/[^\s<>()[\]"']+/gi) || [];
  return [...new Set(matches.map((u) => u.replace(/[.,;:!?]+$/, '')))];
}

export function isValidHttpsUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function formatLockoutRemaining(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSeconds = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}
