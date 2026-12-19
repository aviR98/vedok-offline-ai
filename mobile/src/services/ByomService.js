import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Device from 'expo-device';

import { sha256File, setExcludedFromBackup } from '../../modules/vedok-file-utils';
import { checkDeviceGuard, getDeviceRamMb } from '../utils/deviceGuard';
import { upsertInstalledModel } from '../storage/sqlite';
import { logger } from '../utils/logger';
import { getTargetDirectoryUri } from './ModelDownloader';

export const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
export const GGUF_EXT_RE = /\.gguf$/i;
export const DEFAULT_BYOM_CONTEXT_LENGTH = 4096;
export const BYOM_ALLOWED_CONTEXTS = Object.freeze([2048, 4096]);

function sanitizeSlug(name) {
  const base = String(name || 'custom-model')
    .replace(GGUF_EXT_RE, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'custom-model';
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
    ensureDir: async (dirUri) => {
      const dir = new Directory(dirUri);
      if (!dir.exists) {
        dir.create({ intermediates: true, idempotent: true });
      }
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
    nowFn: () => Date.now(),
  };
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

  const now = deps.nowFn();
  const slug = sanitizeSlug(displayName || selected.fileName);
  const modelId = `byom-${slug}-${now}`;
  const dirUri = getTargetDirectoryUri('model');
  const finalUri = `${dirUri}/${modelId}.gguf`;

  await deps.ensureDir(dirUri);
  await deps.copyFile(selected.uri, finalUri);

  let actualHash = '';
  const trimmedExpected = String(expectedSha256 || '')
    .trim()
    .toLowerCase();
  try {
    actualHash = String(await deps.sha256(finalUri))
      .trim()
      .toLowerCase();
    if (trimmedExpected && actualHash !== trimmedExpected) {
      await deps.deleteIfExists(finalUri);
      const err = new Error('SHA-256 mismatch: imported file deleted.');
      err.code = 'SHA256_MISMATCH';
      throw err;
    }
  } catch (err) {
    if (err?.code === 'SHA256_MISMATCH') throw err;
    await deps.deleteIfExists(finalUri);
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

  const safeName = String(displayName || selected.fileName.replace(GGUF_EXT_RE, '')).trim();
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
  };

  await deps.saveModel(modelRecord, finalUri, { setActive });
  logger.info('ByomService', {
    event: 'byom_imported',
    modelId,
    verifiedSha256: Boolean(trimmedExpected),
  });

  return {
    model: { ...modelRecord, local_uri: finalUri },
    localUri: finalUri,
    sha256: actualHash,
    guard: evalResult.guard,
    verifiedAgainstExpected: Boolean(trimmedExpected),
  };
}
