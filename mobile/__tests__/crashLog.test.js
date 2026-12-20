import { setPrefsStorageForTests } from '../src/storage/mmkv';
import {
  buildGitHubIssueUrl,
  clearCrashEntries,
  formatCrashTraceBlock,
  getLatestCrashEntry,
  getRecentCrashEntries,
  MAX_CRASH_ENTRIES,
  MAX_ISSUE_URL_CHARS,
  recordCrashEntry,
  sanitizeStackTrace,
} from '../src/utils/crashLog';

function makeMemoryStorage() {
  const map = new Map();
  return {
    map,
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  };
}

describe('crashLog sanitized trace store', () => {
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
    setPrefsStorageForTests(storage);
    clearCrashEntries();
  });

  it('strips Error message lines, user/sandbox paths, and tokens from stack traces', () => {
    const rawStack = [
      'Error: super secret user prompt gho_1234567890abcdef',
      '    at downloadModel (/Users/alice/repo/mobile/src/services/ModelDownloader.js:161:11)',
      '    at processFile (/data/user/0/app.vedok.offlineai/files/models/demo.js:42:5)',
      '    at render (Bearer secret.jwt.token /home/bob/app.js:10:2)',
    ].join('\n');

    const cleaned = sanitizeStackTrace(rawStack);
    expect(cleaned).not.toContain('super secret user prompt');
    expect(cleaned).not.toContain('gho_1234567890abcdef');
    expect(cleaned).not.toContain('secret.jwt.token');
    expect(cleaned).not.toContain('/Users/alice/');
    expect(cleaned).not.toContain('/data/user/0/app.vedok.offlineai/');
    expect(cleaned).toContain('<home>/repo/mobile/src/services/ModelDownloader.js:161:11');
    expect(cleaned).toContain('<app>/files/models/demo.js:42:5');
    expect(cleaned).toContain('[REDACTED]');
  });

  it('caps ring buffer, persists latest sanitized trace, and builds bounded GitHub URLs', () => {
    for (let i = 0; i < MAX_CRASH_ENTRIES + 5; i += 1) {
      recordCrashEntry({
        module: 'VoiceModal',
        name: 'TypeError',
        code: `ERR_${i}`,
        stack: 'TypeError: private chat\n    at fn (/Users/x/app.js:1:1)',
      });
    }
    expect(getRecentCrashEntries()).toHaveLength(MAX_CRASH_ENTRIES);
    const latest = getLatestCrashEntry();
    expect(latest.code).toBe(`ERR_${MAX_CRASH_ENTRIES + 4}`);
    expect(latest.stack).not.toContain('private chat');

    const block = formatCrashTraceBlock(latest);
    expect(block).toContain('module: VoiceModal');
    expect(block).toContain('error_code: ERR_24');

    const hugeBody = 'line\n'.repeat(3000);
    const { url, truncated } = buildGitHubIssueUrl({
      title: '[Vedok] Crash',
      body: hugeBody,
      labels: 'bug',
    });
    expect(truncated).toBe(true);
    expect(url.length).toBeLessThanOrEqual(MAX_ISSUE_URL_CHARS);
    expect(url).toContain('https://github.com/aviR98/vedok-offline-ai/issues/new?');

    clearCrashEntries();
    expect(getLatestCrashEntry()).toBeNull();
  });
});
