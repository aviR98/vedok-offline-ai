import { Directory, File, Paths } from 'expo-file-system';

import { getCachedEnvelope, getPrefsStorage, PREF_KEYS } from './mmkv';

const CACHE_DIR_NAME = 'catalog-cache';

const KEY_TO_FILENAME = Object.freeze({
  [PREF_KEYS.CACHED_MANIFEST_JSON]: 'manifest.envelope.json',
  [PREF_KEYS.CACHED_PACKS_JSON]: 'packs.envelope.json',
});

const memoryFallback = new Map();

function resolveFilename(key) {
  if (Object.prototype.hasOwnProperty.call(KEY_TO_FILENAME, key)) {
    return KEY_TO_FILENAME[key];
  }
  const safe = String(key || 'envelope').replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${safe}.json`;
}

function getCacheDirUri() {
  const base = String(Paths.document?.uri || '').replace(/\/+$/, '');
  return base ? `${base}/${CACHE_DIR_NAME}` : '';
}

function ensureCacheDir() {
  const dirUri = getCacheDirUri();
  if (!dirUri) return null;
  const dir = new Directory(dirUri);
  if (!dir.exists && typeof dir.create === 'function') {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dirUri;
}

function getEnvelopeFile(key) {
  const dirUri = ensureCacheDir();
  if (!dirUri) return null;
  return new File(`${dirUri}/${resolveFilename(key)}`);
}

export function clearEnvelopeMemoryFallbackForTests() {
  memoryFallback.clear();
}

/**
 * Write a verified signed catalog envelope as JSON on disk (keeps MMKV small).
 * Falls back gracefully to an in-memory map if native FS write is unavailable.
 */
export function writeCachedEnvelopeFile(key, envelope) {
  const serialized = JSON.stringify(envelope);
  memoryFallback.set(key, serialized);
  try {
    const file = getEnvelopeFile(key);
    if (file && typeof file.write === 'function') {
      file.write(serialized);
    }
  } catch {
    // Non-fatal fallback kept in memoryFallback.
  }
  try {
    getPrefsStorage()?.remove?.(key);
  } catch {
    // Ignore MMKV cleanup errors.
  }
}

/**
 * Read a cached catalog envelope from file JSON, transparently migrating any
 * legacy MMKV entry out of MMKV on first read.
 */
export function readCachedEnvelopeFile(key) {
  try {
    const file = getEnvelopeFile(key);
    if (file && file.exists && typeof file.textSync === 'function') {
      const raw = file.textSync();
      if (raw) {
        return JSON.parse(raw);
      }
    }
  } catch {
    // Fall through to legacy migration / memory fallback.
  }

  const legacy = getCachedEnvelope(key);
  if (legacy) {
    writeCachedEnvelopeFile(key, legacy);
    return legacy;
  }

  const memRaw = memoryFallback.get(key);
  if (!memRaw) return null;
  try {
    return JSON.parse(memRaw);
  } catch {
    return null;
  }
}
