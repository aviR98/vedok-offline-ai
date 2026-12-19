import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

export const PIN_STORE_KEY = 'vedok.kid_pin_record.v1';
export const PBKDF2_ITERATIONS = 100_000;
export const PBKDF2_KEY_LEN = 32;
export const SALT_BYTES = 16;
export const MAX_FAILED_ATTEMPTS = 5;
export const BASE_LOCKOUT_MS = 30_000;
export const MAX_LOCKOUT_MS = 15 * 60_000;

const SECURE_STORE_OPTIONS = Object.freeze({
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
});

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function utf8ToBytes(str) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const utf8 = unescape(encodeURIComponent(str));
  const out = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) out[i] = utf8.charCodeAt(i);
  return out;
}

function constantTimeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPinFormat(pin) {
  return typeof pin === 'string' && /^\d{4,8}$/.test(pin);
}

export function derivePinHash(pin, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const derived = pbkdf2(sha256, utf8ToBytes(pin), saltBytes, {
    c: iterations,
    dkLen: PBKDF2_KEY_LEN,
  });
  return bytesToHex(derived);
}

async function readRecord() {
  const raw = await SecureStore.getItemAsync(PIN_STORE_KEY, SECURE_STORE_OPTIONS);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeRecord(record) {
  await SecureStore.setItemAsync(PIN_STORE_KEY, JSON.stringify(record), SECURE_STORE_OPTIONS);
}

export async function hasKidPin() {
  const record = await readRecord();
  return Boolean(record && record.hash && record.salt);
}

export async function setKidPin(pin) {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  const saltBytes = await Crypto.getRandomBytesAsync(SALT_BYTES);
  const hash = derivePinHash(pin, saltBytes, PBKDF2_ITERATIONS);
  await writeRecord({
    salt: bytesToHex(saltBytes),
    hash,
    iterations: PBKDF2_ITERATIONS,
    failedAttempts: 0,
    lockedUntil: 0,
  });
  return true;
}

export async function clearKidPin() {
  await SecureStore.deleteItemAsync(PIN_STORE_KEY, SECURE_STORE_OPTIONS);
}

export async function getPinLockoutStatus(nowMs = Date.now()) {
  const record = await readRecord();
  if (!record || !record.lockedUntil || record.lockedUntil <= nowMs) {
    return { locked: false, remainingMs: 0, failedAttempts: record?.failedAttempts || 0 };
  }
  return {
    locked: true,
    remainingMs: record.lockedUntil - nowMs,
    failedAttempts: record.failedAttempts || 0,
  };
}

export async function verifyKidPin(pin, nowMs = Date.now()) {
  const record = await readRecord();
  if (!record || !record.hash || !record.salt) {
    return { ok: false, reason: 'not_set', remainingMs: 0, attemptsLeft: 0 };
  }
  if (record.lockedUntil && record.lockedUntil > nowMs) {
    return {
      ok: false,
      reason: 'locked',
      remainingMs: record.lockedUntil - nowMs,
      attemptsLeft: 0,
    };
  }
  if (!isValidPinFormat(pin)) {
    return {
      ok: false,
      reason: 'invalid_format',
      remainingMs: 0,
      attemptsLeft: MAX_FAILED_ATTEMPTS,
    };
  }

  const candidate = derivePinHash(
    pin,
    hexToBytes(record.salt),
    record.iterations || PBKDF2_ITERATIONS,
  );
  if (constantTimeEqualHex(candidate, record.hash)) {
    await writeRecord({ ...record, failedAttempts: 0, lockedUntil: 0 });
    return { ok: true, reason: null, remainingMs: 0, attemptsLeft: MAX_FAILED_ATTEMPTS };
  }

  const failedAttempts = (record.failedAttempts || 0) + 1;
  let lockedUntil = 0;
  let remainingMs = 0;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    const exponent = Math.min(failedAttempts - MAX_FAILED_ATTEMPTS, 5);
    remainingMs = Math.min(BASE_LOCKOUT_MS * 2 ** exponent, MAX_LOCKOUT_MS);
    lockedUntil = nowMs + remainingMs;
  }

  await writeRecord({ ...record, failedAttempts, lockedUntil });
  return {
    ok: false,
    reason: lockedUntil > 0 ? 'locked' : 'mismatch',
    remainingMs,
    attemptsLeft: Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts),
  };
}
