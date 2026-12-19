import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Device from 'expo-device';

import { sha256File, setExcludedFromBackup } from '../../modules/vedok-file-utils';
import { verifySignedEnvelope } from '../utils/cryptoVerify';
import { checkDeviceGuard, getDeviceRamMb } from '../utils/deviceGuard';
import { isValidHttpsUrl } from '../utils/formatters';
import { upsertInstalledModel, upsertLifePack } from '../storage/sqlite';
import { logger } from '../utils/logger';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

export function getTargetDirectoryUri(kind) {
  const base = Paths.document?.uri || LegacyFS.documentDirectory || '';
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const folder = kind === 'pack' ? 'packs' : 'models';
  return `${cleanBase}/${folder}`;
}

export function buildArtifactPaths(entryId, kind) {
  if (!SAFE_ID_PATTERN.test(String(entryId || ''))) {
    throw new Error('Invalid artifact identifier.');
  }
  const dirUri = getTargetDirectoryUri(kind);
  const ext = kind === 'pack' ? 'sqlite' : 'gguf';
  return {
    dirUri,
    tmpUri: `${dirUri}/${entryId}.tmp`,
    finalUri: `${dirUri}/${entryId}.${ext}`,
  };
}

function defaultDeps() {
  return {
    verifyEnvelope: verifySignedEnvelope,
    sha256: sha256File,
    excludeFromBackup: setExcludedFromBackup,
    getFreeDiskBytes: () => {
      if (typeof Paths.availableDiskSpace === 'number') {
        return Promise.resolve(Paths.availableDiskSpace);
      }
      return LegacyFS.getFreeDiskStorageAsync();
    },
    getDeviceRamMb: () => getDeviceRamMb(Device),
    ensureDir: async (dirUri) => {
      const dir = new Directory(dirUri);
      if (!dir.exists) {
        dir.create({ intermediates: true, idempotent: true });
      }
    },
    downloadToFile: async (url, tmpUri, onProgress) => {
      const resumable = LegacyFS.createDownloadResumable(url, tmpUri, {}, (progress) => {
        if (onProgress && progress.totalBytesExpectedToWrite > 0) {
          onProgress({
            bytesWritten: progress.totalBytesWritten,
            totalBytes: progress.totalBytesExpectedToWrite,
            ratio: progress.totalBytesWritten / progress.totalBytesExpectedToWrite,
          });
        }
      });
      const result = await resumable.downloadAsync();
      if (!result || (result.status && result.status >= 400)) {
        throw new Error(`Download failed with status ${result?.status ?? 'unknown'}.`);
      }
      return { uri: result.uri, cancel: () => resumable.pauseAsync() };
    },
    moveFileAtomic: async (fromUri, toUri) => {
      const dest = new File(toUri);
      if (dest.exists) dest.delete();
      const src = new File(fromUri);
      src.move(dest);
    },
    deleteIfExists: async (uri) => {
      try {
        const f = new File(uri);
        if (f.exists) f.delete();
      } catch {
        // Best-effort cleanup of temp artifacts.
      }
    },
    saveModel: upsertInstalledModel,
    savePack: upsertLifePack,
  };
}

export class ModelDownloader {
  constructor(deps = {}) {
    this.deps = { ...defaultDeps(), ...deps };
  }

  async ensureDirectoryBackupExcluded(kind) {
    const dirUri = getTargetDirectoryUri(kind);
    await this.deps.ensureDir(dirUri);
    const ok = Boolean(await this.deps.excludeFromBackup(dirUri));
    if (!ok) {
      logger.warn('ModelDownloader', { event: 'dir_backup_exclusion_failed', kind });
    }
    return ok;
  }

  async downloadArtifact({
    entry,
    kind = 'model',
    envelope = null,
    allowWarned = false,
    onProgress = null,
    setActive = true,
  }) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Download entry is required.');
    }

    // 1. Defense-in-depth HTTPS-only check (ADR-007).
    if (!isValidHttpsUrl(entry.download_url)) {
      throw new Error('Insecure download_url rejected: only https:// URLs are permitted.');
    }

    // 2. Validate expected SHA-256 format before touching disk/network.
    if (!SHA256_HEX_PATTERN.test(String(entry.sha256 || ''))) {
      throw new Error('Invalid expected SHA-256 digest in catalog entry.');
    }

    // 3. Verify signed catalog envelope if supplied.
    if (envelope) {
      const verified = this.deps.verifyEnvelope(envelope);
      if (!verified.valid) {
        throw new Error(`Catalog signature verification failed: ${verified.reason}`);
      }
    }

    // 4. Device RAM and storage guardrail check.
    const [freeDiskBytes, deviceRamMb] = await Promise.all([
      this.deps.getFreeDiskBytes(),
      Promise.resolve(this.deps.getDeviceRamMb()),
    ]);
    const guard = checkDeviceGuard({
      estimatedRamMb: entry.estimated_ram_mb,
      deviceRamMb,
      sizeBytes: entry.size_bytes,
      freeDiskBytes,
      isPack: kind === 'pack',
    });
    if (guard.status === 'block') {
      throw new Error(guard.disk.reason || guard.ram.reason || 'Blocked by device guard.');
    }
    if (guard.status === 'warn' && !allowWarned) {
      const err = new Error(guard.ram.reason || 'High memory usage warning.');
      err.code = 'RAM_WARN_CONFIRM_REQUIRED';
      err.guard = guard;
      throw err;
    }

    // 5. Download to .tmp, verify streaming SHA-256, atomically move, exclude from backup.
    const { dirUri, tmpUri, finalUri } = buildArtifactPaths(entry.id, kind);
    await this.deps.ensureDir(dirUri);
    await this.deps.deleteIfExists(tmpUri);

    try {
      await this.deps.downloadToFile(entry.download_url, tmpUri, onProgress);

      const actualHash = String(await this.deps.sha256(tmpUri))
        .trim()
        .toLowerCase();
      if (actualHash !== entry.sha256) {
        await this.deps.deleteIfExists(tmpUri);
        throw new Error('SHA-256 integrity check failed; downloaded file deleted.');
      }

      await this.deps.moveFileAtomic(tmpUri, finalUri);
      const fileExcluded = Boolean(await this.deps.excludeFromBackup(finalUri));
      const dirExcluded = Boolean(await this.deps.excludeFromBackup(dirUri));
      if (!fileExcluded || !dirExcluded) {
        logger.warn('ModelDownloader', {
          event: 'artifact_backup_exclusion_failed',
          kind,
          id: entry.id,
          fileExcluded,
          dirExcluded,
        });
      }

      if (kind === 'pack') {
        await this.deps.savePack(entry, finalUri);
      } else {
        await this.deps.saveModel(entry, finalUri, { setActive });
      }

      logger.info('ModelDownloader', { event: 'download_verified', kind, id: entry.id });
      return { localUri: finalUri, sha256: actualHash, guard };
    } catch (err) {
      await this.deps.deleteIfExists(tmpUri);
      throw err;
    }
  }

  downloadModel(entry, options = {}) {
    return this.downloadArtifact({ ...options, entry, kind: 'model' });
  }

  downloadPack(entry, options = {}) {
    return this.downloadArtifact({ ...options, entry, kind: 'pack' });
  }
}

export const modelDownloader = new ModelDownloader();
