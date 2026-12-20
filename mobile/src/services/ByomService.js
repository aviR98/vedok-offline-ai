import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Device from 'expo-device';

import { sha256File, setExcludedFromBackup } from '../../modules/vedok-file-utils';
import { checkDeviceGuard, getDeviceRamMb } from '../utils/deviceGuard';
import { isValidHttpsUrl } from '../utils/formatters';
import { upsertInstalledModel } from '../storage/sqlite';
import { logger } from '../utils/logger';
import {
  MODEL_SOURCE_LABELS,
  getModelSourceLabel,
  getPersistedModelSourceLabel,
  getTargetDirectoryUri,
  persistModelSourceLabel,
} from './ModelDownloader';

export {
  MODEL_SOURCE_LABELS,
  getModelSourceLabel,
  getPersistedModelSourceLabel,
  persistModelSourceLabel,
};

export const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
export const GGUF_EXT_RE = /\.gguf$/i;
export const GGUF_MAGIC_BYTES = Object.freeze([0x47, 0x47, 0x55, 0x46]);
export const DEFAULT_BYOM_CONTEXT_LENGTH = 4096;
export const BYOM_ALLOWED_CONTEXTS = Object.freeze([2048, 4096]);
export const HEAD_TIMEOUT_MS = 15_000;

function sanitizeSlug(name) {
  const base = String(name || 'custom-model')
    .replace(GGUF_EXT_RE, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'custom-model';
}

function decodeBase64Prefix(b64) {
  if (!b64 || typeof b64 !== 'string') return new Uint8Array(0);
  if (typeof global.atob === 'function') {
    const bin = global.atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = alphabet.indexOf(clean[i]);
    const c2 = alphabet.indexOf(clean[i + 1]);
    const c3 = alphabet.indexOf(clean[i + 2]);
    const c4 = alphabet.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) break;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0 && clean[i + 2] !== '=') {
      bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    }
    if (c4 >= 0 && clean[i + 3] !== '=') {
      bytes.push(((c3 & 3) << 6) | c4);
    }
  }
  return new Uint8Array(bytes);
}

function readHeaderCaseInsensitive(headers, targetName) {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    return headers.get(targetName);
  }
  const lower = targetName.toLowerCase();
  const key = Object.keys(headers).find((k) => k.toLowerCase() === lower);
  return key ? headers[key] : null;
}

export function hasGgufMagicBytes(bytes) {
  if (!bytes || bytes.length < GGUF_MAGIC_BYTES.length) return false;
  return GGUF_MAGIC_BYTES.every((expected, index) => bytes[index] === expected);
}

export function validateByomUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, code: 'EMPTY_URL', reason: 'Enter an https:// URL ending in .gguf.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'INVALID_URL', reason: 'Enter a valid https:// URL.' };
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname) {
    return {
      ok: false,
      code: 'INSECURE_SCHEME',
      reason: 'Only https:// model URLs are permitted.',
    };
  }
  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: 'INVALID_URL',
      reason: 'Credentials in model URLs are not permitted.',
    };
  }
  if (parsed.search && parsed.search.length > 0) {
    return {
      ok: false,
      code: 'QUERY_NOT_ALLOWED',
      reason: 'URL must not include query parameters.',
    };
  }
  if (parsed.hash && parsed.hash.length > 0) {
    return {
      ok: false,
      code: 'INVALID_EXTENSION',
      reason: 'URL path must end cleanly with .gguf.',
    };
  }
  if (!GGUF_EXT_RE.test(parsed.pathname || '')) {
    return {
      ok: false,
      code: 'INVALID_EXTENSION',
      reason: 'URL pathname must end with .gguf.',
    };
  }
  const rawName = (parsed.pathname || '').split('/').pop() || 'remote-model.gguf';
  let fileName = rawName;
  try {
    fileName = decodeURIComponent(rawName);
  } catch {
    fileName = rawName;
  }
  return {
    ok: true,
    url: parsed.toString(),
    fileName: fileName || 'remote-model.gguf',
    hostname: parsed.hostname,
  };
}

export function validateGgufSelection(asset) {
  if (!asset || typeof asset !== 'object' || !asset.uri) {
    return { ok: false, code: 'NO_FILE', reason: 'Select a local .gguf model file.' };
  }
  const fileName = String(asset.name || asset.uri.split('/').pop() || '');
  if (!GGUF_EXT_RE.test(fileName)) {
    return {
      ok: false,
      code: 'INVALID_EXTENSION',
      reason: 'Only .gguf model files can be imported.',
    };
  }
  if (asset.size !== undefined && asset.size !== null) {
    if (!Number.isFinite(asset.size) || asset.size <= 0) {
      return { ok: false, code: 'EMPTY_FILE', reason: 'Selected .gguf file appears empty.' };
    }
  }
  return { ok: true, fileName, uri: asset.uri, sizeBytes: Number(asset.size) || 0 };
}

export function estimateByomRamMb({
  sizeBytes,
  contextLength = DEFAULT_BYOM_CONTEXT_LENGTH,
  overrideRamMb = null,
}) {
  if (Number.isFinite(overrideRamMb) && overrideRamMb > 0) {
    return Math.round(overrideRamMb);
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return 0;
  }
  const weightsMb = sizeBytes / (1024 * 1024);
  const kvOverheadMb = Math.round((contextLength / 4096) * 256);
  return Math.max(512, Math.ceil(weightsMb * 1.25 + kvOverheadMb));
}

export function evaluateByomImport({
  sizeBytes,
  freeDiskBytes,
  deviceRamMb,
  contextLength = DEFAULT_BYOM_CONTEXT_LENGTH,
  estimatedRamMb = null,
  unverifiedAccepted = false,
  expectedSha256 = '',
}) {
  if (!unverifiedAccepted) {
    return {
      ok: false,
      status: 'block',
      errorCode: 'UNVERIFIED_GATE_REQUIRED',
      errorMessage: 'Confirm the unverified third-party file warning before importing.',
      estimatedRamMb: estimateByomRamMb({
        sizeBytes,
        contextLength,
        overrideRamMb: estimatedRamMb,
      }),
      guard: null,
    };
  }

  const trimmedHash = String(expectedSha256 || '').trim();
  if (trimmedHash && !SHA256_HEX_RE.test(trimmedHash)) {
    return {
      ok: false,
      status: 'block',
      errorCode: 'INVALID_SHA256_FORMAT',
      errorMessage: 'Optional SHA-256 digest must be 64 hexadecimal characters.',
      estimatedRamMb: estimateByomRamMb({
        sizeBytes,
        contextLength,
        overrideRamMb: estimatedRamMb,
      }),
      guard: null,
    };
  }

  const ramEstimate = estimateByomRamMb({
    sizeBytes,
    contextLength,
    overrideRamMb: estimatedRamMb,
  });
  const guard = checkDeviceGuard({
    estimatedRamMb: ramEstimate,
    deviceRamMb,
    sizeBytes,
    freeDiskBytes,
    isPack: false,
  });

  if (guard.status === 'block') {
    const code = !guard.disk.allowed ? 'DISK_INSUFFICIENT' : 'RAM_BLOCKED';
    return {
      ok: false,
      status: 'block',
      errorCode: code,
      errorMessage: guard.disk.reason || guard.ram.reason || 'Blocked by device safety guard.',
      estimatedRamMb: ramEstimate,
      guard,
    };
  }

  return {
    ok: true,
    status: guard.status,
    errorCode: null,
    errorMessage: null,
    estimatedRamMb: ramEstimate,
    guard,
  };
}

function defaultDeps() {
  return {
    sha256: sha256File,
    excludeFromBackup: setExcludedFromBackup,
    fetchFn: (...args) => global.fetch(...args),
    getFreeDiskBytes: () => {
      if (typeof Paths.availableDiskSpace === 'number') {
        return Promise.resolve(Paths.availableDiskSpace);
      }
      return LegacyFS.getFreeDiskStorageAsync();
    },
    getDeviceRamMb: () => getDeviceRamMb(Device),
    getFileSize: async (uri) => {
      const f = new File(uri);
      if (f.exists && Number.isFinite(f.size) && f.size > 0) return f.size;
      if (typeof LegacyFS.getInfoAsync === 'function') {
        const info = await LegacyFS.getInfoAsync(uri);
        if (info?.exists && Number.isFinite(info.size)) return info.size;
      }
      return 0;
    },
    readMagicBytes: async (uri) => {
      const file = new File(uri);
      if (typeof file.open === 'function') {
        const handle = file.open();
        try {
          const bytes = handle.readBytes(GGUF_MAGIC_BYTES.length);
          return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
        } finally {
          if (typeof handle?.close === 'function') {
            handle.close();
          }
        }
      }
      if (typeof LegacyFS.readAsStringAsync === 'function') {
        const b64 = await LegacyFS.readAsStringAsync(uri, {
          encoding: 'base64',
          position: 0,
          length: GGUF_MAGIC_BYTES.length,
        });
        return decodeBase64Prefix(b64);
      }
      return new Uint8Array(0);
    },
    ensureDir: async (dirUri) => {
      const dir = new Directory(dirUri);
      if (!dir.exists) {
        dir.create({ intermediates: true, idempotent: true });
      }
    },
    createResumable: (url, tmpUri, options, onProgress, resumeData) =>
      LegacyFS.createDownloadResumable(url, tmpUri, options || {}, onProgress, resumeData || null),
    moveFileAtomic: async (fromUri, toUri) => {
      const dest = new File(toUri);
      if (dest.exists) dest.delete();
      const src = new File(fromUri);
      src.move(dest);
    },
    copyFile: async (fromUri, toUri) => {
      const dest = new File(toUri);
      if (dest.exists) dest.delete();
      const src = new File(fromUri);
      if (typeof src.copy === 'function') {
        src.copy(dest);
        return;
      }
      if (typeof LegacyFS.copyAsync === 'function') {
        await LegacyFS.copyAsync({ from: fromUri, to: toUri });
        return;
      }
      throw new Error('File copy API unavailable on this device.');
    },
    deleteIfExists: async (uri) => {
      try {
        const f = new File(uri);
        if (f.exists) f.delete();
      } catch {
        // Best-effort cleanup.
      }
    },
    saveModel: upsertInstalledModel,
    saveSourceLabel: persistModelSourceLabel,
    nowFn: () => Date.now(),
  };
}

function assertEvaluatedImport({
  sizeBytes,
  freeDiskBytes,
  deviceRamMb,
  contextLength,
  estimatedRamMb,
  unverifiedAccepted,
  expectedSha256,
  allowWarned,
}) {
  const evalResult = evaluateByomImport({
    sizeBytes,
    freeDiskBytes,
    deviceRamMb,
    contextLength,
    estimatedRamMb,
    unverifiedAccepted,
    expectedSha256,
  });

  if (!evalResult.ok) {
    const err = new Error(evalResult.errorMessage);
    err.code = evalResult.errorCode;
    err.guard = evalResult.guard;
    throw err;
  }

  if (evalResult.status === 'warn' && !allowWarned) {
    const err = new Error(evalResult.guard?.ram?.reason || 'High memory usage warning.');
    err.code = 'RAM_WARN_CONFIRM_REQUIRED';
    err.guard = evalResult.guard;
    throw err;
  }

  return evalResult;
}

async function verifyAndPersistByomArtifact({
  sourceFileUri,
  finalUri,
  dirUri,
  modelId,
  displayName,
  fallbackFileName,
  sizeBytes,
  contextLength,
  evalResult,
  expectedSha256,
  sourceLabel,
  sourceUrl = null,
  setActive,
  moveFromTmp = false,
  checkMagic = false,
  deps,
}) {
  let actualHash = '';
  const trimmedExpected = String(expectedSha256 || '')
    .trim()
    .toLowerCase();

  try {
    if (checkMagic) {
      const magicBytes = await deps.readMagicBytes(sourceFileUri);
      if (!hasGgufMagicBytes(magicBytes)) {
        const err = new Error(
          'Downloaded file is not a valid GGUF model (missing GGUF header); file deleted.',
        );
        err.code = 'INVALID_GGUF_MAGIC';
        throw err;
      }
    }

    actualHash = String(await deps.sha256(sourceFileUri))
      .trim()
      .toLowerCase();
    if (trimmedExpected && actualHash !== trimmedExpected) {
      const err = new Error('SHA-256 mismatch: imported file deleted.');
      err.code = 'SHA256_MISMATCH';
      throw err;
    }

    if (moveFromTmp) {
      await deps.moveFileAtomic(sourceFileUri, finalUri);
    }
  } catch (err) {
    await deps.deleteIfExists(sourceFileUri);
    throw err;
  }

  const excludedFile = Boolean(await deps.excludeFromBackup(finalUri));
  const excludedDir = Boolean(await deps.excludeFromBackup(dirUri));
  if (!excludedFile || !excludedDir) {
    logger.warn('ByomService', {
      event: 'byom_backup_exclusion_failed',
      modelId,
      excludedFile,
      excludedDir,
    });
  }

  const safeName = String(displayName || fallbackFileName.replace(GGUF_EXT_RE, '')).trim();
  const modelRecord = {
    id: modelId,
    name: `${safeName || 'Imported Model'} (BYOM)`,
    family: 'byom',
    quant: 'CUSTOM',
    kv_cache_quant: 'q8_0',
    context_length: contextLength,
    size_bytes: sizeBytes,
    estimated_ram_mb: evalResult.estimatedRamMb,
    sha256: actualHash,
    license: 'unverified-third-party',
    source_label: sourceLabel,
    ...(sourceUrl ? { source_url: sourceUrl } : {}),
  };

  await deps.saveModel(modelRecord, finalUri, { setActive });
  if (typeof deps.saveSourceLabel === 'function') {
    await deps.saveSourceLabel(modelId, sourceLabel);
  }
  logger.info('ByomService', {
    event: 'byom_imported',
    modelId,
    sourceLabel,
    verifiedSha256: Boolean(trimmedExpected),
  });

  return {
    model: { ...modelRecord, local_uri: finalUri },
    localUri: finalUri,
    sha256: actualHash,
    sourceLabel,
    guard: evalResult.guard,
    verifiedAgainstExpected: Boolean(trimmedExpected),
  };
}

export async function probeByomUrl({
  url,
  contextLength = DEFAULT_BYOM_CONTEXT_LENGTH,
  estimatedRamMb = null,
  timeoutMs = HEAD_TIMEOUT_MS,
  deps: customDeps = {},
}) {
  const deps = { ...defaultDeps(), ...customDeps };
  const validated = validateByomUrl(url);
  if (!validated.ok) {
    const err = new Error(validated.reason);
    err.code = validated.code;
    throw err;
  }

  const hasAbort = typeof AbortController === 'function';
  const controller = hasAbort ? new AbortController() : null;
  let timer = null;
  let response;
  try {
    if (controller && timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    response = await deps.fetchFn(validated.url, {
      method: 'HEAD',
      redirect: 'follow',
      ...(controller ? { signal: controller.signal } : {}),
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('HEAD request timed out.');
      timeoutErr.code = 'REMOTE_HEAD_TIMEOUT';
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (response?.url && !isValidHttpsUrl(response.url)) {
    const err = new Error('Redirect to non-HTTPS URL rejected.');
    err.code = 'INSECURE_REDIRECT';
    throw err;
  }

  if (!response || !response.ok) {
    const status = response?.status ?? 'unknown';
    const err = new Error(`Remote server returned HTTP ${status} for HEAD request.`);
    err.code = 'REMOTE_HEAD_FAILED';
    err.httpStatus = typeof status === 'number' ? status : null;
    throw err;
  }

  const rawLength = readHeaderCaseInsensitive(response.headers, 'content-length');
  const sizeBytes = Number(rawLength);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    const err = new Error('Remote server did not provide a valid Content-Length header.');
    err.code = 'MISSING_CONTENT_LENGTH';
    throw err;
  }

  const [freeDiskBytes, deviceRamMb] = await Promise.all([
    deps.getFreeDiskBytes(),
    Promise.resolve(deps.getDeviceRamMb()),
  ]);

  const ramEstimate = estimateByomRamMb({
    sizeBytes,
    contextLength,
    overrideRamMb: estimatedRamMb,
  });
  const guard = checkDeviceGuard({
    estimatedRamMb: ramEstimate,
    deviceRamMb,
    sizeBytes,
    freeDiskBytes,
    isPack: false,
  });

  return {
    url: validated.url,
    finalUrl: response.url || validated.url,
    fileName: validated.fileName,
    sizeBytes,
    estimatedRamMb: ramEstimate,
    guard,
    freeDiskBytes,
    deviceRamMb,
  };
}

export async function downloadByomFromUrl({
  url,
  displayName = '',
  expectedSha256 = '',
  unverifiedAccepted = false,
  allowWarned = false,
  contextLength = DEFAULT_BYOM_CONTEXT_LENGTH,
  estimatedRamMb = null,
  setActive = false,
  onProgress = null,
  deps: customDeps = {},
}) {
  const deps = { ...defaultDeps(), ...customDeps };
  const validated = validateByomUrl(url);
  if (!validated.ok) {
    const err = new Error(validated.reason);
    err.code = validated.code;
    throw err;
  }

  if (!unverifiedAccepted) {
    const err = new Error('Confirm the unverified third-party file warning before importing.');
    err.code = 'UNVERIFIED_GATE_REQUIRED';
    throw err;
  }

  const trimmedHash = String(expectedSha256 || '').trim();
  if (trimmedHash && !SHA256_HEX_RE.test(trimmedHash)) {
    const err = new Error('Optional SHA-256 digest must be 64 hexadecimal characters.');
    err.code = 'INVALID_SHA256_FORMAT';
    throw err;
  }

  const probe = await probeByomUrl({
    url: validated.url,
    contextLength,
    estimatedRamMb,
    deps,
  });

  const evalResult = assertEvaluatedImport({
    sizeBytes: probe.sizeBytes,
    freeDiskBytes: probe.freeDiskBytes,
    deviceRamMb: probe.deviceRamMb,
    contextLength,
    estimatedRamMb,
    unverifiedAccepted,
    expectedSha256,
    allowWarned,
  });

  const now = deps.nowFn();
  const slug = sanitizeSlug(displayName || validated.fileName);
  const modelId = `byom-${slug}-${now}`;
  const dirUri = getTargetDirectoryUri('model');
  const tmpUri = `${dirUri}/${modelId}.tmp`;
  const finalUri = `${dirUri}/${modelId}.gguf`;

  await deps.ensureDir(dirUri);
  await deps.deleteIfExists(tmpUri);

  const emitProgress = (progress) => {
    if (!onProgress) return;
    const total = progress?.totalBytesExpectedToWrite || progress?.totalBytes || probe.sizeBytes;
    const written = progress?.totalBytesWritten ?? progress?.bytesWritten ?? 0;
    const ratio = total > 0 ? Math.min(1, written / total) : 0;
    onProgress({ bytesWritten: written, totalBytes: total, ratio });
  };

  try {
    let result = null;
    if (typeof deps.downloadToFile === 'function') {
      result = await deps.downloadToFile(validated.url, tmpUri, emitProgress);
    } else {
      const resumable = deps.createResumable(validated.url, tmpUri, {}, emitProgress, null);
      result = await resumable.downloadAsync();
    }
    if (!result || (result.status && result.status >= 400)) {
      const err = new Error(`Download failed with status ${result?.status ?? 'unknown'}.`);
      err.code = 'DOWNLOAD_FAILED';
      throw err;
    }
  } catch (err) {
    await deps.deleteIfExists(tmpUri);
    throw err;
  }

  return verifyAndPersistByomArtifact({
    sourceFileUri: tmpUri,
    finalUri,
    dirUri,
    modelId,
    displayName,
    fallbackFileName: validated.fileName,
    sizeBytes: probe.sizeBytes,
    contextLength,
    evalResult,
    expectedSha256,
    sourceLabel: MODEL_SOURCE_LABELS.COMMUNITY_URL,
    sourceUrl: validated.url,
    setActive,
    moveFromTmp: true,
    checkMagic: true,
    deps,
  });
}

export async function importLocalGguf({
  asset,
  displayName = '',
  expectedSha256 = '',
  unverifiedAccepted = false,
  allowWarned = false,
  contextLength = DEFAULT_BYOM_CONTEXT_LENGTH,
  estimatedRamMb = null,
  setActive = false,
  deps: customDeps = {},
}) {
  const deps = { ...defaultDeps(), ...customDeps };

  const selected = validateGgufSelection(asset);
  if (!selected.ok) {
    const err = new Error(selected.reason);
    err.code = selected.code;
    throw err;
  }

  const sizeBytes = selected.sizeBytes > 0 ? selected.sizeBytes : await deps.getFileSize(asset.uri);
  const [freeDiskBytes, deviceRamMb] = await Promise.all([
    deps.getFreeDiskBytes(),
    Promise.resolve(deps.getDeviceRamMb()),
  ]);

  const evalResult = assertEvaluatedImport({
    sizeBytes,
    freeDiskBytes,
    deviceRamMb,
    contextLength,
    estimatedRamMb,
    unverifiedAccepted,
    expectedSha256,
    allowWarned,
  });

  const now = deps.nowFn();
  const slug = sanitizeSlug(displayName || selected.fileName);
  const modelId = `byom-${slug}-${now}`;
  const dirUri = getTargetDirectoryUri('model');
  const finalUri = `${dirUri}/${modelId}.gguf`;

  await deps.ensureDir(dirUri);
  await deps.copyFile(selected.uri, finalUri);

  return verifyAndPersistByomArtifact({
    sourceFileUri: finalUri,
    finalUri,
    dirUri,
    modelId,
    displayName,
    fallbackFileName: selected.fileName,
    sizeBytes,
    contextLength,
    evalResult,
    expectedSha256,
    sourceLabel: MODEL_SOURCE_LABELS.LOCAL_FILE,
    setActive,
    moveFromTmp: false,
    checkMagic: false,
    deps,
  });
}
