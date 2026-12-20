// Bounded, redacted crash & error trace store (zero prompts, chat text, PII, or tokens).
import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { getPrefsStorage } from '../storage/mmkv';

export const LAST_CRASH_REPORT_KEY = 'last_crash_report_json';
export const MAX_CRASH_ENTRIES = 20;
export const GITHUB_ISSUES_NEW_URL = 'https://github.com/aviR98/vedok-offline-ai/issues/new';
export const MAX_ISSUE_URL_CHARS = 6000;
export const ISSUE_SUBMIT_TIMEOUT_MS = 10_000;

const STACK_FRAME_PATTERN = /^\s*(at\s+|[^@\s]{1,80}@|in\s+[A-Za-z0-9_]+)/;
const TOKEN_PATTERN = /\b(gh[pousr]_[A-Za-z0-9_]+|Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,})\b/gi;

const crashBuffer = [];

function scrubPathsAndTokens(line) {
  return String(line || '')
    .replace(/\/Users\/[^/\s]+\//g, '<home>/')
    .replace(/\/home\/[^/\s]+\//g, '<home>/')
    .replace(/\/data\/user\/\d+\/[^/\s]+\//g, '<app>/')
    .replace(/\/var\/mobile\/Containers\/Data\/Application\/[^/\s]+\//g, '<app>/')
    .replace(TOKEN_PATTERN, '[REDACTED]');
}

/**
 * Keep only stack frame / component stack lines (never Error message lines, which
 * could accidentally contain user prompt or chat text), scrubbed of local paths/tokens.
 */
export function sanitizeStackTrace(rawStack, { maxLines = 12, maxChars = 1500 } = {}) {
  if (typeof rawStack !== 'string' || rawStack.trim().length === 0) return '';
  const kept = [];
  for (const rawLine of rawStack.split(/\r?\n/)) {
    if (!STACK_FRAME_PATTERN.test(rawLine)) continue;
    const cleaned = scrubPathsAndTokens(rawLine).trimEnd();
    if (!cleaned) continue;
    kept.push(cleaned);
    if (kept.length >= maxLines) break;
  }
  const joined = kept.join('\n');
  if (joined.length <= maxChars) return joined;
  return `${joined.slice(0, Math.max(0, maxChars - 12))}\n...(trimmed)`;
}

function readPersistedLatest() {
  try {
    const raw = getPrefsStorage()?.getString?.(LAST_CRASH_REPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function persistLatest(entry) {
  try {
    const storage = getPrefsStorage();
    if (!storage) return;
    if (entry) {
      storage.set?.(LAST_CRASH_REPORT_KEY, JSON.stringify(entry));
    } else {
      storage.remove?.(LAST_CRASH_REPORT_KEY);
    }
  } catch {
    // Non-fatal storage write failure.
  }
}

/**
 * Record a sanitized crash/error entry. Intentionally ignores raw error.message.
 */
export function recordCrashEntry({
  module = 'App',
  name = 'Error',
  code = 'RUNTIME_ERROR',
  stack = '',
  componentStack = '',
  timestamp = new Date().toISOString(),
} = {}) {
  const safeModule = String(module || 'App')
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .slice(0, 48);
  const safeName = String(name || 'Error').slice(0, 64);
  const safeCode = String(code || 'RUNTIME_ERROR')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 64);
  const entry = {
    module: safeModule || 'App',
    name: safeName,
    code: safeCode,
    timestamp: String(timestamp || new Date().toISOString()),
    stack: sanitizeStackTrace(stack),
    componentStack: sanitizeStackTrace(componentStack, { maxLines: 8, maxChars: 600 }),
  };
  crashBuffer.push(entry);
  if (crashBuffer.length > MAX_CRASH_ENTRIES) {
    crashBuffer.splice(0, crashBuffer.length - MAX_CRASH_ENTRIES);
  }
  persistLatest(entry);
  return entry;
}

export function getRecentCrashEntries() {
  if (crashBuffer.length > 0) return crashBuffer.slice();
  const persisted = readPersistedLatest();
  return persisted ? [persisted] : [];
}

export function getLatestCrashEntry() {
  if (crashBuffer.length > 0) {
    return crashBuffer[crashBuffer.length - 1];
  }
  return readPersistedLatest();
}

export function clearCrashEntries() {
  crashBuffer.length = 0;
  persistLatest(null);
}

export function formatCrashTraceBlock(entry) {
  if (!entry || typeof entry !== 'object') return '';
  const lines = [
    `module: ${entry.module || 'App'}`,
    `error_name: ${entry.name || 'Error'}`,
    `error_code: ${entry.code || 'RUNTIME_ERROR'}`,
    `timestamp: ${entry.timestamp || 'unknown'}`,
  ];
  if (entry.stack) {
    lines.push('stack:', entry.stack);
  }
  if (entry.componentStack) {
    lines.push('component_stack:', entry.componentStack);
  }
  return lines.join('\n');
}

export function buildGitHubIssueUrl({ title = '', body = '', labels = 'bug' } = {}) {
  const safeTitle = String(title || 'Vedok issue report').slice(0, 140);
  const safeBody = String(body || '');
  const safeLabels = String(labels || '').trim();
  const encode = (b) => {
    const params = new URLSearchParams();
    params.set('title', safeTitle);
    if (safeLabels) params.set('labels', safeLabels);
    params.set('body', b);
    return `${GITHUB_ISSUES_NEW_URL}?${params.toString()}`;
  };

  const fullUrl = encode(safeBody);
  if (fullUrl.length <= MAX_ISSUE_URL_CHARS) {
    return { url: fullUrl, truncated: false };
  }
  // Binary-trim body so the URL stays safe for Android/iOS Linking.openURL.
  let lo = 0;
  let hi = safeBody.length;
  const suffix = '\n\n...(truncated — full report copied to clipboard, paste here)';
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (encode(safeBody.slice(0, mid) + suffix).length <= MAX_ISSUE_URL_CHARS) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return { url: encode(safeBody.slice(0, lo) + suffix), truncated: true };
}

/**
 * Submit a sanitized, user-confirmed report directly to backend POST /v1/issues/report,
 * which creates the GitHub Issue server-side using a scoped token (never shipped in APK).
 */
export async function submitIssueReport({
  topic = 'Bug report',
  screenModule = 'Other',
  title = '',
  body = '',
  appVersion = null,
  platform = null,
  fetchFn = global.fetch,
  timeoutMs = ISSUE_SUBMIT_TIMEOUT_MS,
} = {}) {
  if (typeof fetchFn !== 'function') {
    return { ok: false, status: null, reason: 'network_error' };
  }
  const payload = {
    topic,
    screen_module: screenModule || 'Other',
    title: String(title || 'Vedok issue report').slice(0, 140),
    body: String(body || '').slice(0, 6000),
  };
  if (typeof appVersion === 'string' && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(appVersion)) {
    payload.app_version = appVersion;
  }
  if (platform === 'ios' || platform === 'android') {
    payload.platform = platform;
  }

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetchFn(buildApiUrl(API_ENDPOINTS.issueReport), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (response.ok) {
      const data = await response.json();
      return {
        ok: true,
        status: response.status,
        issueNumber: Number(data?.issue_number) || null,
        issueUrl: typeof data?.issue_url === 'string' ? data.issue_url : null,
      };
    }
    if (response.status === 503) {
      return { ok: false, status: 503, reason: 'unconfigured' };
    }
    if (response.status === 429) {
      return { ok: false, status: 429, reason: 'rate_limited' };
    }
    return { ok: false, status: response.status, reason: 'http_error' };
  } catch (err) {
    return {
      ok: false,
      status: null,
      reason: err?.name === 'AbortError' ? 'timeout' : 'network_error',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
