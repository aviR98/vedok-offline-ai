import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { getCachedEnvelope, PREF_KEYS, setCachedEnvelope } from '../storage/mmkv';
import { verifySignedEnvelope } from '../utils/cryptoVerify';

async function fetchVerifiedEnvelope(url, cacheKey, { fetchFn = global.fetch } = {}) {
  const response = await fetchFn(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Catalog fetch failed (${response.status}).`);
  }
  const envelope = await response.json();
  const check = verifySignedEnvelope(envelope);
  if (!check.valid) {
    throw new Error(`Catalog signature invalid: ${check.reason}`);
  }
  setCachedEnvelope(cacheKey, envelope);
  return envelope;
}

export async function fetchSignedManifest(options = {}) {
  return fetchVerifiedEnvelope(
    buildApiUrl(API_ENDPOINTS.manifest),
    PREF_KEYS.CACHED_MANIFEST_JSON,
    options,
  );
}

export async function fetchSignedPacks(options = {}) {
  return fetchVerifiedEnvelope(
    buildApiUrl(API_ENDPOINTS.packs),
    PREF_KEYS.CACHED_PACKS_JSON,
    options,
  );
}

export function getCachedManifest() {
  const envelope = getCachedEnvelope(PREF_KEYS.CACHED_MANIFEST_JSON);
  if (!envelope) return null;
  return verifySignedEnvelope(envelope).valid ? envelope : null;
}

export function getCachedPacks() {
  const envelope = getCachedEnvelope(PREF_KEYS.CACHED_PACKS_JSON);
  if (!envelope) return null;
  return verifySignedEnvelope(envelope).valid ? envelope : null;
}
