// Redacted logger: never logs prompts, completions, PINs, or PII.
import { recordCrashEntry } from './crashLog';

const REDACTED_KEYS = new Set([
  'prompt',
  'prompts',
  'message',
  'messages',
  'content',
  'text',
  'completion',
  'pin',
  'password',
  'secret',
  'token',
  'signature',
  'ip',
]);

function sanitize(value) {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitize);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = REDACTED_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : sanitize(v);
  }
  return out;
}

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

export const logger = Object.freeze({
  debug(tag, meta) {
    // eslint-disable-next-line no-console
    if (isDev) console.debug(`[${tag}]`, meta !== undefined ? sanitize(meta) : '');
  },
  info(tag, meta) {
    // eslint-disable-next-line no-console
    if (isDev) console.info(`[${tag}]`, meta !== undefined ? sanitize(meta) : '');
  },
  warn(tag, meta) {
    console.warn(`[${tag}]`, meta !== undefined ? sanitize(meta) : '');
  },
  error(tag, meta) {
    console.error(`[${tag}]`, meta !== undefined ? sanitize(meta) : '');
    if (meta && typeof meta === 'object') {
      const code = meta.code || meta.event || meta.error || 'RUNTIME_ERROR';
      const name = meta.name || (meta instanceof Error ? meta.name : 'Error');
      const stack = typeof meta.stack === 'string' ? meta.stack : '';
      recordCrashEntry({ module: String(tag || 'App'), name, code, stack });
    }
  },
});

export { sanitize };
