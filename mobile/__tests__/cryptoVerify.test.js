import testVector from '../../backend/tests/fixtures/ed25519_test_vector.json';
import signedManifest from '../../backend/app/data/manifest.json';
import signedPacks from '../../backend/app/data/packs.json';
import publicKeysJson from '../../backend/app/data/public_keys.json';

import { DEFAULT_KEY_ID, PINNED_PUBLIC_KEYS } from '../src/config/pinnedKeys';
import {
  canonicalizePayload,
  verifyDetachedSignature,
  verifySignedEnvelope,
} from '../src/utils/cryptoVerify';

describe('cryptoVerify cross-language parity', () => {
  it('pins the exact backend public key', () => {
    expect(DEFAULT_KEY_ID).toBe(publicKeysJson.default_key_id);
    expect(PINNED_PUBLIC_KEYS).toEqual(publicKeysJson.keys);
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

  it('rejects unknown key_id and expired envelopes', () => {
    expect(
      verifySignedEnvelope(
        { ...signedManifest, key_id: 'evil-key' },
        { now: new Date('2026-12-20T00:00:00Z') },
      ).valid,
    ).toBe(false);
    expect(
      verifySignedEnvelope(signedManifest, { now: new Date('2030-01-01T00:00:00Z') }).valid,
    ).toBe(false);
  });
});
