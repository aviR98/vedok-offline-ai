import testVector from '../../backend/tests/fixtures/ed25519_test_vector.json';
import signedManifest from '../../backend/app/data/manifest.json';
import signedPacks from '../../backend/app/data/packs.json';
import publicKeysJson from '../../backend/app/data/public_keys.json';

import {
  DEFAULT_KEY_ID,
  getTrustedPinnedKeys,
  KEY_METADATA,
  PINNED_PUBLIC_KEYS,
  REVOKED_KEY_IDS,
} from '../src/config/pinnedKeys';
import {
  canonicalizePayload,
  compareCatalogVersions,
  verifyDetachedSignature,
  verifySignedEnvelope,
} from '../src/utils/cryptoVerify';

describe('cryptoVerify cross-language parity', () => {
  it('pins the exact backend public key and keyring metadata', () => {
    expect(DEFAULT_KEY_ID).toBe(publicKeysJson.default_key_id);
    expect(PINNED_PUBLIC_KEYS).toEqual(publicKeysJson.keys);
    expect(REVOKED_KEY_IDS).toEqual(publicKeysJson.revoked_key_ids);
    expect(KEY_METADATA).toEqual(publicKeysJson.key_metadata);
  });

  it('canonicalizes RFC 8785 and verifies backend ed25519_test_vector.json', () => {
    expect(canonicalizePayload(testVector.payload)).toBe(testVector.canonical_json);
    const res = verifyDetachedSignature({
      payload: testVector.payload,
      signatureB64: testVector.signature_b64,
      publicKeyB64: testVector.public_key_b64,
    });
    expect(res.valid).toBe(true);
  });

  it('rejects tampered payload', () => {
    const tampered = { ...testVector.payload, manifest_version: '2026.12.1-tampered' };
    const res = verifyDetachedSignature({
      payload: tampered,
      signatureB64: testVector.signature_b64,
      publicKeyB64: testVector.public_key_b64,
    });
    expect(res.valid).toBe(false);
  });

  it('verifies signed backend manifest.json and packs.json with pinned key', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(verifySignedEnvelope(signedManifest, { now }).valid).toBe(true);
    expect(verifySignedEnvelope(signedPacks, { now }).valid).toBe(true);
  });

  it('rejects unknown key_id, missing expires_at, expired envelopes, and revoked keys', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(verifySignedEnvelope({ ...signedManifest, key_id: 'evil-key' }, { now }).valid).toBe(
      false,
    );
    expect(
      verifySignedEnvelope(signedManifest, { now: new Date('2030-01-01T00:00:00Z') }).valid,
    ).toBe(false);

    const payloadNoExpiry = { ...signedManifest.payload };
    delete payloadNoExpiry.expires_at;
    expect(
      verifySignedEnvelope({ ...signedManifest, payload: payloadNoExpiry }, { now }),
    ).toMatchObject({ valid: false, reason: expect.stringMatching(/expires_at/i) });

    expect(
      verifySignedEnvelope(signedManifest, {
        now,
        revokedKeyIds: [DEFAULT_KEY_ID],
      }),
    ).toMatchObject({ valid: false, reason: expect.stringMatching(/revoked/i) });

    expect(
      getTrustedPinnedKeys({
        keys: { k1: 'a', k2: 'b' },
        revokedKeyIds: ['k1'],
      }),
    ).toEqual({ k2: 'b' });
  });

  it('supports dual-key signatures[] envelope verification and rejects rollback', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    const dualEnvelope = {
      ...signedManifest,
      key_id: 'old-key',
      signature: 'invalid',
      signatures: [
        { key_id: 'old-key', algorithm: 'Ed25519', signature: 'bad' },
        {
          key_id: signedManifest.key_id,
          algorithm: 'Ed25519',
          signature: signedManifest.signature,
        },
      ],
    };
    const res = verifySignedEnvelope(dualEnvelope, { now });
    expect(res.valid).toBe(true);
    expect(res.keyId).toBe(DEFAULT_KEY_ID);

    expect(compareCatalogVersions('2026.12.10', '2026.12.2')).toBe(1);
    expect(verifySignedEnvelope(signedManifest, { now, minVersion: '2027.01.0' })).toMatchObject({
      valid: false,
      reason: expect.stringMatching(/rollback/i),
    });
    expect(verifySignedEnvelope(signedManifest, { now, minVersion: '2026.12.1' }).valid).toBe(true);
  });

  it('enforces key_metadata validity window', () => {
    const res = verifySignedEnvelope(signedManifest, {
      now: new Date('2026-12-20T00:00:00Z'),
      keyMetadata: {
        [DEFAULT_KEY_ID]: {
          status: 'active',
          not_before: '2027-01-01T00:00:00Z',
          not_after: '2027-12-31T00:00:00Z',
        },
      },
    });
    expect(res).toMatchObject({ valid: false, reason: expect.stringMatching(/not yet valid/i) });
  });
});
