import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { readCachedEnvelopeFile, writeCachedEnvelopeFile } from '../storage/envelopeCache';
import { getPrefsStorage, PREF_KEYS } from '../storage/mmkv';
import { verifySignedEnvelope } from '../utils/cryptoVerify';

export const CATALOG_TIMEOUT_MS = 10_000;

function metaKeyFor(cacheKey) {
  return `${cacheKey}_fetched_at`;
}

export function normalizeCatalogEnvelope(envelope, kind = 'manifest') {
  if (!envelope || typeof envelope !== 'object' || !envelope.payload) return envelope;
  const payload = envelope.payload;
  const normalizeItem = (item) =>
    item && typeof item === 'object'
      ? {
          ...item,
          status: item.status || 'active',
          min_app_version: item.min_app_version || '1.0.0',
        }
      : item;

  if (kind === 'packs' && Array.isArray(payload.packs)) {
    return {
      ...envelope,
      payload: {
        ...payload,
        packs: payload.packs.map(normalizeItem),
      },
    };
  }
  if (Array.isArray(payload.models)) {
    return {
      ...envelope,
      payload: {
        ...payload,
        models: payload.models.map(normalizeItem),
      },
    };
  }
  return envelope;
}

function readFetchedAt(cacheKey, storage = null) {
  try {
    const store = storage || getPrefsStorage();
    const raw = store?.getString?.(metaKeyFor(cacheKey));
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeFetchedAt(cacheKey, timestampMs, storage = null) {
  try {
    const store = storage || getPrefsStorage();
    store?.set?.(metaKeyFor(cacheKey), String(Math.round(timestampMs)));
  } catch {
    // Non-fatal metadata write failure.
  }
}

export function formatCatalogAge(fetchedAt, nowMs = Date.now()) {
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return 'age unknown';
  const diffMs = Math.max(0, nowMs - fetchedAt);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/**
 * Inspect a cached catalog envelope while distinguishing:
 * - 'fresh': valid Ed25519 signature and unexpired
 * - 'stale_offline': valid Ed25519 signature (non-revoked key), only past expires_at
 * - 'invalid_sig': tampered payload, untrusted/revoked key, missing expires_at, or malformed
 */
export function classifyCachedEnvelope(
  envelope,
  { verifyFn = verifySignedEnvelope, now = new Date(), fetchedAt = null, kind = 'manifest' } = {},
) {
  if (!envelope) {
    return { envelope: null, status: 'invalid_sig', fetchedAt, reason: 'No cached catalog.' };
  }
  const normalized = normalizeCatalogEnvelope(envelope, kind);
  const check = verifyFn(envelope, { now });
  if (check.valid) {
    return { envelope: normalized, status: 'fresh', fetchedAt, reason: null };
  }

  const expiresRaw = envelope?.payload?.expires_at;
  if (
    check.reason === 'Signed catalog has expired.' &&
    typeof expiresRaw === 'string' &&
    expiresRaw.trim().length > 0
  ) {
    const expiresMs = Date.parse(expiresRaw);
    if (Number.isFinite(expiresMs) && expiresMs > 0) {
      const sigCheckAtExpiry = verifyFn(envelope, { now: new Date(expiresMs - 1) });
      if (sigCheckAtExpiry.valid) {
        return {
          envelope: normalized,
          status: 'stale_offline',
          fetchedAt,
          reason: check.reason,
        };
      }
    }
  }

  return {
    envelope: null,
    status: 'invalid_sig',
    fetchedAt,
    reason: check.reason || 'Catalog signature invalid.',
  };
}

async function fetchWithTimeout(
  url,
  { fetchFn = global.fetch, timeoutMs = CATALOG_TIMEOUT_MS } = {},
) {
  const hasAbort = typeof AbortController === 'function';
  const controller = hasAbort ? new AbortController() : null;
  let timer = null;
  try {
    if (controller && timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    });
    return response;
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Catalog request timed out after 10 seconds.');
      timeoutErr.code = 'CATALOG_TIMEOUT';
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchVerifiedEnvelopeWithStatus(
  url,
  cacheKey,
  kind,
  {
    fetchFn = global.fetch,
    timeoutMs = CATALOG_TIMEOUT_MS,
    verifyFn = verifySignedEnvelope,
    nowFn = () => Date.now(),
    storage = null,
    getCacheFn = readCachedEnvelopeFile,
    setCacheFn = writeCachedEnvelopeFile,
  } = {},
) {
  try {
    const response = await fetchWithTimeout(url, { fetchFn, timeoutMs });
    if (!response.ok) {
      throw new Error(`Catalog fetch failed (${response.status}).`);
    }
    const rawEnvelope = await response.json();
    const nowMs = nowFn();
    const check = verifyFn(rawEnvelope, { now: new Date(nowMs) });
    if (!check.valid) {
      return {
        envelope: null,
        status: 'invalid_sig',
        fetchedAt: null,
        reason: check.reason || 'Catalog signature invalid.',
      };
    }
    setCacheFn(cacheKey, rawEnvelope);
    writeFetchedAt(cacheKey, nowMs, storage);
    return {
      envelope: normalizeCatalogEnvelope(rawEnvelope, kind),
      status: 'fresh',
      fetchedAt: nowMs,
      reason: null,
    };
  } catch (err) {
    const cached = getCacheFn(cacheKey);
    const fetchedAt = readFetchedAt(cacheKey, storage);
    if (cached) {
      const fallback = classifyCachedEnvelope(cached, {
        verifyFn,
        now: new Date(nowFn()),
        fetchedAt,
        kind,
      });
      if (fallback.status === 'fresh' || fallback.status === 'stale_offline') {
        return {
          ...fallback,
          status: 'stale_offline',
          reason: err?.message || fallback.reason || 'Offline: showing cached catalog.',
        };
      }
      return fallback;
    }
    throw err;
  }
}

async function fetchVerifiedEnvelope(url, cacheKey, kind, options = {}) {
  const result = await fetchVerifiedEnvelopeWithStatus(url, cacheKey, kind, options);
  if (result.status === 'invalid_sig') {
    throw new Error(`Catalog signature invalid: ${result.reason}`);
  }
  return result.envelope;
}

export async function fetchSignedManifestWithStatus(options = {}) {
  return fetchVerifiedEnvelopeWithStatus(
    buildApiUrl(API_ENDPOINTS.manifest),
    PREF_KEYS.CACHED_MANIFEST_JSON,
    'manifest',
    options,
  );
}

export async function fetchSignedPacksWithStatus(options = {}) {
  return fetchVerifiedEnvelopeWithStatus(
    buildApiUrl(API_ENDPOINTS.packs),
    PREF_KEYS.CACHED_PACKS_JSON,
    'packs',
    options,
  );
}

export function getCachedManifestWithStatus(options = {}) {
  const getCacheFn = options.getCacheFn || readCachedEnvelopeFile;
  const cached = getCacheFn(PREF_KEYS.CACHED_MANIFEST_JSON);
  const fetchedAt = readFetchedAt(PREF_KEYS.CACHED_MANIFEST_JSON, options.storage);
  return classifyCachedEnvelope(cached, {
    verifyFn: options.verifyFn || verifySignedEnvelope,
    now: options.now || new Date(),
    fetchedAt,
    kind: 'manifest',
  });
}

export function getCachedPacksWithStatus(options = {}) {
  const getCacheFn = options.getCacheFn || readCachedEnvelopeFile;
  const cached = getCacheFn(PREF_KEYS.CACHED_PACKS_JSON);
  const fetchedAt = readFetchedAt(PREF_KEYS.CACHED_PACKS_JSON, options.storage);
  return classifyCachedEnvelope(cached, {
    verifyFn: options.verifyFn || verifySignedEnvelope,
    now: options.now || new Date(),
    fetchedAt,
    kind: 'packs',
  });
}

export async function fetchSignedManifest(options = {}) {
  return fetchVerifiedEnvelope(
    buildApiUrl(API_ENDPOINTS.manifest),
    PREF_KEYS.CACHED_MANIFEST_JSON,
    'manifest',
    options,
  );
}

export async function fetchSignedPacks(options = {}) {
  return fetchVerifiedEnvelope(
    buildApiUrl(API_ENDPOINTS.packs),
    PREF_KEYS.CACHED_PACKS_JSON,
    'packs',
    options,
  );
}

export function getCachedManifest(options = {}) {
  const result = getCachedManifestWithStatus(options);
  return result.status === 'invalid_sig' ? null : result.envelope;
}

export function getCachedPacks(options = {}) {
  const result = getCachedPacksWithStatus(options);
  return result.status === 'invalid_sig' ? null : result.envelope;
}
