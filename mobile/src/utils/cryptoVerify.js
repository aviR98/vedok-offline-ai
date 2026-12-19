import canonicalize from 'canonicalize';
import * as ed25519 from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';

import { KEY_METADATA, PINNED_PUBLIC_KEYS, REVOKED_KEY_IDS } from '../config/pinnedKeys';

// Configure synchronous SHA-512 hash provider required by @noble/ed25519 v3.
if (!ed25519.hashes.sha512) {
  ed25519.hashes.sha512 = (...messages) => {
    const total = messages.reduce((sum, m) => sum + m.length, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const msg of messages) {
      merged.set(msg, offset);
      offset += msg.length;
    }
    return sha512(merged);
  };
}

const ED25519_PUBLIC_KEY_BYTES = 32;
const ED25519_SIGNATURE_BYTES = 64;
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(b64) {
  if (typeof b64 !== 'string' || b64.length === 0) {
    throw new Error('Base64 input must be a non-empty string.');
  }
  const clean = b64.replace(/\s+/g, '');
  if (clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error('Invalid Base64 encoding.');
  }
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLen = (clean.length * 3) / 4 - padding;
  const out = new Uint8Array(byteLen);
  let outIdx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);
    const triple = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (outIdx < byteLen) out[outIdx++] = (triple >> 16) & 0xff;
    if (outIdx < byteLen) out[outIdx++] = (triple >> 8) & 0xff;
    if (outIdx < byteLen) out[outIdx++] = triple & 0xff;
  }
  return out;
}

export function utf8ToBytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const utf8 = unescape(encodeURIComponent(str));
  const out = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    out[i] = utf8.charCodeAt(i);
  }
  return out;
}

export function canonicalizePayload(payload) {
  const canonical = canonicalize(payload);
  if (typeof canonical !== 'string') {
    throw new Error('Payload cannot be canonicalized per RFC 8785.');
  }
  return canonical;
}

export function verifyDetachedSignature({ payload, signatureB64, publicKeyB64 }) {
  try {
    const canonical = canonicalizePayload(payload);
    const messageBytes = utf8ToBytes(canonical);
    const signatureBytes = base64ToBytes(signatureB64);
    const publicKeyBytes = base64ToBytes(publicKeyB64);
    if (signatureBytes.length !== ED25519_SIGNATURE_BYTES) {
      return { valid: false, reason: 'Invalid Ed25519 signature length.' };
    }
    if (publicKeyBytes.length !== ED25519_PUBLIC_KEY_BYTES) {
      return { valid: false, reason: 'Invalid Ed25519 public key length.' };
    }
    const ok = ed25519.verify(signatureBytes, messageBytes, publicKeyBytes);
    return ok
      ? { valid: true, canonicalJson: canonical, reason: null }
      : { valid: false, canonicalJson: canonical, reason: 'Ed25519 signature mismatch.' };
  } catch (err) {
    return { valid: false, reason: err?.message || 'Signature verification failed.' };
  }
}

export function compareCatalogVersions(a, b) {
  const parse = (v) =>
    String(v || '')
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function isKeyWithinValidityWindow(keyId, keyMetadata, nowMs) {
  const meta =
    keyMetadata && Object.prototype.hasOwnProperty.call(keyMetadata, keyId)
      ? keyMetadata[keyId]
      : null;
  if (!meta) return { ok: true };
  if (meta.status === 'revoked') {
    return { ok: false, reason: `Signing key revoked: ${keyId}` };
  }
  if (meta.not_before) {
    const startMs = Date.parse(meta.not_before);
    if (!Number.isFinite(startMs) || nowMs < startMs) {
      return { ok: false, reason: `Signing key not yet valid: ${keyId}` };
    }
  }
  if (meta.not_after) {
    const endMs = Date.parse(meta.not_after);
    if (!Number.isFinite(endMs) || nowMs > endMs) {
      return { ok: false, reason: `Signing key expired: ${keyId}` };
    }
  }
  return { ok: true };
}

function extractCandidateSignatures(envelope) {
  if (Array.isArray(envelope.signatures) && envelope.signatures.length > 0) {
    return envelope.signatures
      .filter((entry) => entry && typeof entry === 'object')
      .map((entry) => ({
        key_id: entry.key_id,
        algorithm: entry.algorithm || envelope.algorithm,
        signature: entry.signature,
      }));
  }
  if (envelope.key_id && envelope.signature) {
    return [
      {
        key_id: envelope.key_id,
        algorithm: envelope.algorithm,
        signature: envelope.signature,
      },
    ];
  }
  return [];
}

export function verifySignedEnvelope(
  envelope,
  {
    pinnedKeys = PINNED_PUBLIC_KEYS,
    revokedKeyIds = REVOKED_KEY_IDS,
    keyMetadata = KEY_METADATA,
    minVersion = null,
    now = new Date(),
  } = {},
) {
  if (!envelope || typeof envelope !== 'object') {
    return { valid: false, reason: 'Envelope must be an object.' };
  }
  if (envelope.schema_version !== '1') {
    return { valid: false, reason: 'Unsupported schema_version.' };
  }
  if (envelope.algorithm !== 'Ed25519' || envelope.canonicalization !== 'RFC8785') {
    return { valid: false, reason: 'Unsupported signature algorithm or canonicalization.' };
  }
  if (!envelope.payload || typeof envelope.payload !== 'object') {
    return { valid: false, reason: 'Missing signed payload.' };
  }

  const nowMs = now instanceof Date ? now.getTime() : Date.parse(String(now));
  if (!Number.isFinite(nowMs)) {
    return { valid: false, reason: 'Invalid verification timestamp.' };
  }

  const expiresRaw = envelope.payload.expires_at;
  if (typeof expiresRaw !== 'string' || expiresRaw.trim().length === 0) {
    return { valid: false, reason: 'Missing required expires_at timestamp.' };
  }
  const expiresMs = Date.parse(expiresRaw);
  if (!Number.isFinite(expiresMs)) {
    return { valid: false, reason: 'Invalid expires_at timestamp.' };
  }
  if (expiresMs < nowMs) {
    return { valid: false, reason: 'Signed catalog has expired.' };
  }

  if (minVersion !== null && minVersion !== undefined) {
    const version = envelope.payload.manifest_version || envelope.payload.packs_version;
    if (!version || compareCatalogVersions(version, minVersion) < 0) {
      return { valid: false, reason: 'Catalog version rollback rejected.' };
    }
  }

  const candidates = extractCandidateSignatures(envelope);
  if (candidates.length === 0) {
    return { valid: false, reason: 'No signature entries present in envelope.' };
  }

  const revoked = new Set(revokedKeyIds || []);
  let lastReason = 'No trusted signature matched.';

  for (const candidate of candidates) {
    const keyId = candidate.key_id;
    if (!keyId || typeof keyId !== 'string') {
      lastReason = 'Signature entry missing key_id.';
      continue;
    }
    if (candidate.algorithm !== 'Ed25519') {
      lastReason = `Unsupported signature algorithm for key_id: ${keyId}`;
      continue;
    }
    if (revoked.has(keyId)) {
      lastReason = `Signing key revoked: ${keyId}`;
      continue;
    }
    const windowCheck = isKeyWithinValidityWindow(keyId, keyMetadata, nowMs);
    if (!windowCheck.ok) {
      lastReason = windowCheck.reason;
      continue;
    }
    const publicKeyB64 = Object.prototype.hasOwnProperty.call(pinnedKeys, keyId)
      ? pinnedKeys[keyId]
      : null;
    if (!publicKeyB64) {
      lastReason = `Untrusted signing key_id: ${keyId}`;
      continue;
    }
    const check = verifyDetachedSignature({
      payload: envelope.payload,
      signatureB64: candidate.signature,
      publicKeyB64,
    });
    if (check.valid) {
      return { ...check, keyId };
    }
    lastReason = check.reason || lastReason;
  }

  return { valid: false, reason: lastReason };
}
