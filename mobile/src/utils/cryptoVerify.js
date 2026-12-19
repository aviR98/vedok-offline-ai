import canonicalize from 'canonicalize';
import * as ed25519 from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';

import { PINNED_PUBLIC_KEYS } from '../config/pinnedKeys';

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

export function verifySignedEnvelope(
  envelope,
  { pinnedKeys = PINNED_PUBLIC_KEYS, now = new Date() } = {},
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
  const keyId = envelope.key_id;
  const publicKeyB64 = keyId && Object.prototype.hasOwnProperty.call(pinnedKeys, keyId)
    ? pinnedKeys[keyId]
    : null;
  if (!publicKeyB64) {
    return { valid: false, reason: `Untrusted signing key_id: ${String(keyId)}` };
  }
  if (!envelope.payload || typeof envelope.payload !== 'object') {
    return { valid: false, reason: 'Missing signed payload.' };
  }
  if (envelope.payload.expires_at) {
    const expiresMs = Date.parse(envelope.payload.expires_at);
    if (!Number.isFinite(expiresMs) || expiresMs < now.getTime()) {
      return { valid: false, reason: 'Signed catalog has expired.' };
    }
  }
  return verifyDetachedSignature({
    payload: envelope.payload,
    signatureB64: envelope.signature,
    publicKeyB64,
  });
}
