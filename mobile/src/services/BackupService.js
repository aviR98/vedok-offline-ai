import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { hmac } from '@noble/hashes/hmac.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { exportDatabaseSnapshot, importDatabaseSnapshot } from '../storage/sqlite';
import { setLastBackupAt } from '../storage/mmkv';

export const BACKUP_FORMAT = 'vedok-backup-v1';
export const BACKUP_KDF_ITERATIONS = 60_000;
const SALT_LEN = 16;
const IV_LEN = 16;

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(triplet >>> 18) & 63];
    out += BASE64_CHARS[(triplet >>> 12) & 63];
    out += has1 ? BASE64_CHARS[(triplet >>> 6) & 63] : '=';
    out += has2 ? BASE64_CHARS[triplet & 63] : '=';
  }
  return out;
}

function base64ToBytes(b64) {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(clean[i]);
    const c1 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0) break;
    const triplet = (c0 << 18) | (c1 << 12) | ((c2 > 0 ? c2 : 0) << 6) | (c3 > 0 ? c3 : 0);
    out.push((triplet >>> 16) & 0xff);
    if (c2 >= 0) out.push((triplet >>> 8) & 0xff);
    if (c3 >= 0) out.push(triplet & 0xff);
  }
  return new Uint8Array(out);
}

function utf8ToBytes(str) {
  return new TextEncoder().encode(str);
}

function bytesToUtf8(bytes) {
  return new TextDecoder().decode(bytes);
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Deterministic SHA-256 counter keystream XOR (pairs with Encrypt-then-MAC HMAC-SHA256).
 * Uses only installed @noble/hashes primitives (zero extra native cipher deps).
 */
function xorKeystream(data, encKey, iv) {
  const out = new Uint8Array(data.length);
  let counter = 0;
  let offset = 0;
  while (offset < data.length) {
    const ctrBytes = new Uint8Array(4);
    ctrBytes[0] = (counter >>> 24) & 0xff;
    ctrBytes[1] = (counter >>> 16) & 0xff;
    ctrBytes[2] = (counter >>> 8) & 0xff;
    ctrBytes[3] = counter & 0xff;

    const blockInput = new Uint8Array(encKey.length + iv.length + 4);
    blockInput.set(encKey, 0);
    blockInput.set(iv, encKey.length);
    blockInput.set(ctrBytes, encKey.length + iv.length);
    const stream = sha256(blockInput);

    const chunkLen = Math.min(stream.length, data.length - offset);
    for (let i = 0; i < chunkLen; i += 1) {
      out[offset + i] = data[offset + i] ^ stream[i];
    }
    offset += chunkLen;
    counter += 1;
  }
  return out;
}

function deriveKeys(passphrase, salt, iterations = BACKUP_KDF_ITERATIONS) {
  const master = pbkdf2(sha256, utf8ToBytes(passphrase), salt, { c: iterations, dkLen: 64 });
  return {
    encKey: master.slice(0, 32),
    macKey: master.slice(32, 64),
  };
}

export async function encryptBackupSnapshot(snapshot, passphrase) {
  if (!passphrase || String(passphrase).length < 6) {
    throw new Error('Passphrase must be at least 6 characters.');
  }
  const salt = await Crypto.getRandomBytesAsync(SALT_LEN);
  const iv = await Crypto.getRandomBytesAsync(IV_LEN);
  const { encKey, macKey } = deriveKeys(String(passphrase), salt, BACKUP_KDF_ITERATIONS);
  const plaintext = utf8ToBytes(JSON.stringify(snapshot));
  const ciphertext = xorKeystream(plaintext, encKey, iv);

  const macInput = new Uint8Array(salt.length + iv.length + ciphertext.length);
  macInput.set(salt, 0);
  macInput.set(iv, salt.length);
  macInput.set(ciphertext, salt.length + iv.length);
  const tag = hmac(sha256, macKey, macInput);

  return {
    format: BACKUP_FORMAT,
    encrypted: true,
    kdf: 'PBKDF2-SHA256',
    iterations: BACKUP_KDF_ITERATIONS,
    cipher: 'SHA256-CTR-HMAC',
    salt_b64: bytesToBase64(salt),
    iv_b64: bytesToBase64(iv),
    mac_b64: bytesToBase64(tag),
    data_b64: bytesToBase64(ciphertext),
    created_at: Date.now(),
  };
}

export function decryptBackupEnvelope(envelope, passphrase) {
  if (!envelope || envelope.format !== BACKUP_FORMAT || !envelope.encrypted) {
    throw new Error('Unsupported encrypted backup format.');
  }
  if (!passphrase) {
    throw new Error('Passphrase is required to unlock this backup.');
  }
  const salt = base64ToBytes(envelope.salt_b64);
  const iv = base64ToBytes(envelope.iv_b64);
  const expectedTag = base64ToBytes(envelope.mac_b64);
  const ciphertext = base64ToBytes(envelope.data_b64);
  const iterations = Number(envelope.iterations || BACKUP_KDF_ITERATIONS);
  const { encKey, macKey } = deriveKeys(String(passphrase), salt, iterations);

  const macInput = new Uint8Array(salt.length + iv.length + ciphertext.length);
  macInput.set(salt, 0);
  macInput.set(iv, salt.length);
  macInput.set(ciphertext, salt.length + iv.length);
  const computedTag = hmac(sha256, macKey, macInput);
  if (!constantTimeEqual(computedTag, expectedTag)) {
    throw new Error('Incorrect passphrase or backup file has been modified.');
  }

  const plaintext = xorKeystream(ciphertext, encKey, iv);
  return JSON.parse(bytesToUtf8(plaintext));
}

export async function exportLocalBackup({ encrypted = false, passphrase = '' } = {}) {
  const snapshot = await exportDatabaseSnapshot();
  const payload = encrypted
    ? await encryptBackupSnapshot(snapshot, passphrase)
    : { format: BACKUP_FORMAT, encrypted: false, created_at: Date.now(), snapshot };

  const filename = encrypted
    ? `vedok-backup-encrypted-${Date.now()}.json`
    : `vedok-backup-${Date.now()}.json`;
  const dir = LegacyFS.cacheDirectory || LegacyFS.documentDirectory || 'file:///tmp/';
  const uri = `${dir}${filename}`;
  await LegacyFS.writeAsStringAsync(uri, JSON.stringify(payload, null, 2));

  const now = Date.now();
  setLastBackupAt(now);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/json',
      dialogTitle: encrypted ? 'Save Encrypted Vedok Backup' : 'Export Vedok Backup',
    });
  }

  return {
    uri,
    filename,
    encrypted,
    createdAt: now,
    counts: {
      threads: snapshot.threads.length,
      messages: snapshot.messages.length,
      personas: snapshot.personas.length,
      user_memory: snapshot.user_memory.length,
    },
  };
}

export async function pickBackupFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result?.canceled || !result?.assets?.[0]?.uri) {
    return null;
  }
  const asset = result.assets[0];
  const raw = await LegacyFS.readAsStringAsync(asset.uri);
  const parsed = JSON.parse(raw);
  if (parsed?.format !== BACKUP_FORMAT) {
    throw new Error('Selected file is not a Vedok backup.');
  }
  return { name: asset.name || 'backup.json', envelope: parsed };
}

export async function restoreBackupEnvelope(envelope, passphrase = '') {
  if (!envelope || envelope.format !== BACKUP_FORMAT) {
    throw new Error('Invalid backup envelope.');
  }
  const snapshot = envelope.encrypted
    ? decryptBackupEnvelope(envelope, passphrase)
    : envelope.snapshot;
  return importDatabaseSnapshot(snapshot);
}
