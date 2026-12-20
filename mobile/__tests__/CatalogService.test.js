import manifestJson from '../../backend/app/data/manifest.json';
import packsJson from '../../backend/app/data/packs.json';

import {
  classifyCachedEnvelope,
  fetchSignedManifestWithStatus,
  fetchSignedPacksWithStatus,
  formatCatalogAge,
  normalizeCatalogEnvelope,
} from '../src/services/CatalogService';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import { verifySignedEnvelope } from '../src/utils/cryptoVerify';

function makeMemoryStorage() {
  const map = new Map();
  return {
    map,
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  };
}

const SAMPLE_ENVELOPE = {
  schema_version: '1',
  algorithm: 'Ed25519',
  canonicalization: 'RFC8785',
  key_id: 'vedok-ed25519-2026-01',
  signature: 'sig',
  payload: {
    manifest_version: '1.0.0',
    expires_at: '2026-01-01T00:00:00Z',
    models: [{ id: 'm1', name: 'Demo 1B' }],
  },
};

describe('CatalogService', () => {
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
    setPrefsStorageForTests(storage);
  });

  it('defaults missing lifecycle and semver fields for backward compatibility', () => {
    const normalized = normalizeCatalogEnvelope(SAMPLE_ENVELOPE, 'manifest');
    expect(normalized.payload.models[0].status).toBe('active');
    expect(normalized.payload.models[0].min_app_version).toBe('1.0.0');
  });

  it('distinguishes stale_offline from invalid_sig', () => {
    const expiredButSigned = classifyCachedEnvelope(SAMPLE_ENVELOPE, {
      now: new Date('2026-02-01T00:00:00Z'),
      fetchedAt: Date.parse('2025-12-20T00:00:00Z'),
      verifyFn: (_env, { now }) => {
        if (now.getTime() > Date.parse('2026-01-01T00:00:00Z')) {
          return { valid: false, reason: 'Signed catalog has expired.' };
        }
        return { valid: true };
      },
    });
    expect(expiredButSigned.status).toBe('stale_offline');
    expect(expiredButSigned.envelope).toEqual(SAMPLE_ENVELOPE);

    const tampered = classifyCachedEnvelope(SAMPLE_ENVELOPE, {
      now: new Date('2026-02-01T00:00:00Z'),
      verifyFn: () => ({ valid: false, reason: 'Ed25519 signature mismatch.' }),
    });
    expect(tampered.status).toBe('invalid_sig');
    expect(tampered.envelope).toBeNull();

    const expiredAndTampered = classifyCachedEnvelope(SAMPLE_ENVELOPE, {
      now: new Date('2026-02-01T00:00:00Z'),
      verifyFn: (_env, { now }) =>
        now.getTime() > Date.parse('2026-01-01T00:00:00Z')
          ? { valid: false, reason: 'Signed catalog has expired.' }
          : { valid: false, reason: 'Ed25519 signature mismatch.' },
    });
    expect(expiredAndTampered.status).toBe('invalid_sig');
    expect(expiredAndTampered.envelope).toBeNull();
  });

  it('persists fetched_at on fresh fetch and returns stale_offline on AbortController timeout', async () => {
    const cache = new Map();
    const nowMs = Date.parse('2025-12-25T12:00:00Z');
    const freshRes = await fetchSignedManifestWithStatus({
      fetchFn: jest.fn(async () => ({
        ok: true,
        json: async () => SAMPLE_ENVELOPE,
      })),
      verifyFn: () => ({ valid: true }),
      nowFn: () => nowMs,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(freshRes.status).toBe('fresh');
    expect(freshRes.fetchedAt).toBe(nowMs);

    const abortFetch = jest.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );

    const offlineRes = await fetchSignedManifestWithStatus({
      fetchFn: abortFetch,
      timeoutMs: 10,
      verifyFn: () => ({ valid: true }),
      nowFn: () => nowMs + 86_400_000,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(offlineRes.status).toBe('stale_offline');
    expect(offlineRes.fetchedAt).toBe(nowMs);
    expect(offlineRes.envelope.payload.models).toHaveLength(1);
  });

  it('preserves raw Ed25519-verifiable manifest and packs envelopes after fetch and cache read', async () => {
    const cache = new Map();
    const nowMs = Date.parse('2026-12-20T06:00:00Z');

    const manifestRes = await fetchSignedManifestWithStatus({
      fetchFn: jest.fn(async () => ({ ok: true, json: async () => manifestJson })),
      nowFn: () => nowMs,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(manifestRes.status).toBe('fresh');
    expect(verifySignedEnvelope(manifestRes.envelope, { now: new Date(nowMs) }).valid).toBe(true);

    const packsRes = await fetchSignedPacksWithStatus({
      fetchFn: jest.fn(async () => ({ ok: true, json: async () => packsJson })),
      nowFn: () => nowMs,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(packsRes.status).toBe('fresh');
    expect(verifySignedEnvelope(packsRes.envelope, { now: new Date(nowMs) }).valid).toBe(true);
  });

  it('serves verified cache inside TTL, sends If-None-Match, and re-verifies on 304', async () => {
    const cache = new Map();
    const baseMs = Date.parse('2026-12-20T06:00:00Z');
    const fetchFn = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Map([
        ['etag', '"abc123"'],
        ['cache-control', 'public, max-age=300'],
      ]),
      json: async () => manifestJson,
    }));

    const first = await fetchSignedManifestWithStatus({
      fetchFn,
      nowFn: () => baseMs,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(first.status).toBe('fresh');
    expect(first.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Within 300s TTL: returns cached envelope without a network call.
    const second = await fetchSignedManifestWithStatus({
      fetchFn,
      nowFn: () => baseMs + 120_000,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(second.status).toBe('fresh');
    expect(second.fromCache).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // After TTL expires: sends If-None-Match and accepts 304 after re-verifying signature.
    fetchFn.mockResolvedValueOnce({
      ok: false,
      status: 304,
      headers: new Map([['cache-control', 'public, max-age=300']]),
    });
    const third = await fetchSignedManifestWithStatus({
      fetchFn,
      nowFn: () => baseMs + 301_000,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[1][1].headers['If-None-Match']).toBe('"abc123"');
    expect(third.status).toBe('fresh');
    expect(third.notModified).toBe(true);
    expect(third.fromCache).toBe(true);

    // Fail-closed: if cached envelope is tampered, 304 must reject it.
    cache.set('cached_manifest_json', {
      ...manifestJson,
      payload: { ...manifestJson.payload, manifest_version: '9.9.9' },
    });
    fetchFn.mockResolvedValueOnce({ ok: false, status: 304, headers: new Map() });
    const tampered304 = await fetchSignedManifestWithStatus({
      fetchFn,
      nowFn: () => baseMs + 700_000,
      storage,
      getCacheFn: (k) => cache.get(k) || null,
      setCacheFn: (k, v) => cache.set(k, v),
    });
    expect(tampered304.status).toBe('invalid_sig');
    expect(tampered304.envelope).toBeNull();
  });

  it('formats catalog age labels clearly', () => {
    const base = 1_000_000_000;
    expect(formatCatalogAge(base, base + 20_000)).toBe('just now');
    expect(formatCatalogAge(base, base + 5 * 60_000)).toBe('5 min ago');
    expect(formatCatalogAge(base, base + 3 * 3_600_000)).toBe('3h ago');
    expect(formatCatalogAge(base, base + 2 * 86_400_000)).toBe('2 days ago');
  });
});
