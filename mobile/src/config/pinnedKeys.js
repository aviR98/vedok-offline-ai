// Pinned Ed25519 public keys synced from backend/app/data/public_keys.json.

export const DEFAULT_KEY_ID = 'vedok-ed25519-prod-2026-01';
export const NEXT_KEY_ID = null;

export const PINNED_PUBLIC_KEYS = Object.freeze({
  'vedok-ed25519-prod-2026-01': 'jSokVv3YpQTYAqHSXXfYTUuLKFMeXjbXp/HjBEfzIBI=',
  'vedok-ed25519-2026-01': 'DrOK78rrKv+zXAvXOIcwF7TNt+n9d+IsL1LhqT9rLO8=',
});

export const REVOKED_KEY_IDS = Object.freeze(['vedok-ed25519-2026-01']);

export const KEY_METADATA = Object.freeze({
  'vedok-ed25519-prod-2026-01': Object.freeze({
    status: 'active',
    not_before: '2026-12-01T00:00:00Z',
    not_after: '2028-12-31T23:59:59Z',
  }),
  'vedok-ed25519-2026-01': Object.freeze({
    status: 'revoked',
    not_before: '2026-01-01T00:00:00Z',
    not_after: '2026-12-20T00:00:00Z',
  }),
});

export function getTrustedPinnedKeys({
  keys = PINNED_PUBLIC_KEYS,
  revokedKeyIds = REVOKED_KEY_IDS,
} = {}) {
  const revoked = new Set(revokedKeyIds || []);
  const trusted = {};
  for (const [keyId, pubKey] of Object.entries(keys || {})) {
    if (!revoked.has(keyId) && typeof pubKey === 'string' && pubKey.length > 0) {
      trusted[keyId] = pubKey;
    }
  }
  return Object.freeze(trusted);
}
