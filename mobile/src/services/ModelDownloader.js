import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Device from 'expo-device';
import * as Network from 'expo-network';

import { sha256File, setExcludedFromBackup } from '../../modules/vedok-file-utils';
import { verifySignedEnvelope } from '../utils/cryptoVerify';
import { checkDeviceGuard, getDeviceRamMb } from '../utils/deviceGuard';
import { isValidHttpsUrl } from '../utils/formatters';
import {
  deleteDownloadTask,
  getDownloadTask,
  listDownloadTasks,
  updateDownloadTask,
  upsertDownloadTask,
  upsertInstalledModel,
  upsertLifePack,
} from '../storage/sqlite';
import { getPrefsStorage } from '../storage/mmkv';
import { logger } from '../utils/logger';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;
const MODEL_SOURCE_LABELS_KEY = 'model_source_labels_json';

export const MODEL_SOURCE_LABELS = Object.freeze({
  VERIFIED_CATALOG: 'Verified catalog',
  COMMUNITY_URL: 'Community URL',
  LOCAL_FILE: 'Local file',
});

function readSourceLabelsMap() {
  try {
    const raw = getPrefsStorage()?.getString?.(MODEL_SOURCE_LABELS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function persistModelSourceLabel(modelId, sourceLabel) {
  if (!modelId || !sourceLabel) return;
  try {
    const map = readSourceLabelsMap();
    map[modelId] = String(sourceLabel);
    getPrefsStorage()?.set?.(MODEL_SOURCE_LABELS_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal preference metadata write failure.
  }
}

export function getPersistedModelSourceLabel(modelId) {
  if (!modelId) return null;
  const map = readSourceLabelsMap();
  return typeof map[modelId] === 'string' && map[modelId] ? map[modelId] : null;
}

export function getModelSourceLabel(model) {
  if (!model || typeof model !== 'object') {
    return MODEL_SOURCE_LABELS.VERIFIED_CATALOG;
  }
  if (typeof model.source_label === 'string' && model.source_label) {
    return model.source_label;
  }
  const persisted = getPersistedModelSourceLabel(model.id);
  if (persisted) {
    return persisted;
  }
  if (
    model.family === 'byom' ||
    String(model.id || '').startsWith('byom-') ||
    model.license === 'unverified-third-party'
  ) {
    return MODEL_SOURCE_LABELS.COMMUNITY_URL;
  }
  return MODEL_SOURCE_LABELS.VERIFIED_CATALOG;
}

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

export function normalizeCatalogEntry(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  const defaultSourceLabel =
    entry.family === 'byom'
      ? MODEL_SOURCE_LABELS.COMMUNITY_URL
      : MODEL_SOURCE_LABELS.VERIFIED_CATALOG;
  return {
    ...entry,
    status: entry.status || 'active',
    min_app_version: entry.min_app_version || '1.0.0',
    source_label: entry.source_label || defaultSourceLabel,
  };
}

async function extractResumeData(resumable, pauseResult = null) {
  if (pauseResult && typeof pauseResult.resumeData === 'string' && pauseResult.resumeData) {
    return pauseResult.resumeData;
  }
  if (resumable && typeof resumable.saveDataAsync === 'function') {
    const saved = await resumable.saveDataAsync();
    if (typeof saved === 'string' && saved) return saved;
    if (saved && typeof saved.resumeData === 'string' && saved.resumeData) {
      return saved.resumeData;
    }
  }
  if (resumable && typeof resumable.savable === 'function') {
    const savable = resumable.savable();
    if (savable && typeof savable.resumeData === 'string' && savable.resumeData) {
      return savable.resumeData;
    }
  }
  return null;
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
    getNetworkState: () => Network.getNetworkStateAsync(),
    nowFn: () => Date.now(),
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
    getQueueTask: getDownloadTask,
    saveQueueTask: upsertDownloadTask,
    updateQueueTask: updateDownloadTask,
    listQueueTasks: listDownloadTasks,
    removeQueueTask: deleteDownloadTask,
  };
}

export class ModelDownloader {
  constructor(deps = {}) {
    this.deps = { ...defaultDeps(), ...deps };
    this.activeLocks = new Set();
    this.activeHandles = new Map();
    this.listeners = new Set();
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event) {
    this.listeners.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // Do not let UI listener failures interrupt downloads.
      }
    });
  }

  async safeQueueCall(fnName, ...args) {
    const fn = this.deps[fnName];
    if (typeof fn !== 'function') return null;
    try {
      return await fn(...args);
    } catch (err) {
      logger.warn('ModelDownloader', {
        event: 'queue_persist_error',
        fnName,
        message: err?.message,
      });
      return null;
    }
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

  async checkPreFlightGates({
    entry,
    kind,
    envelope = null,
    allowWarned = false,
    allowCellular = false,
  }) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Download entry is required.');
    }

    const normalized = normalizeCatalogEntry(entry);
    if (normalized.status === 'revoked') {
      const err = new Error('This catalog item has been revoked and cannot be downloaded.');
      err.code = 'ARTIFACT_REVOKED';
      throw err;
    }

    // 1. Defense-in-depth HTTPS-only check (ADR-007).
    if (!isValidHttpsUrl(normalized.download_url)) {
      throw new Error('Insecure download_url rejected: only https:// URLs are permitted.');
    }

    // 2. Validate expected SHA-256 format before touching disk/network.
    if (!SHA256_HEX_PATTERN.test(String(normalized.sha256 || ''))) {
      throw new Error('Invalid expected SHA-256 digest in catalog entry.');
    }

    // 3. Verify signed catalog envelope if supplied.
    if (envelope) {
      const verified = this.deps.verifyEnvelope(envelope);
      if (!verified.valid) {
        throw new Error(`Catalog signature verification failed: ${verified.reason}`);
      }
    }

    // 4. Device RAM, storage, and network guardrail check.
    const [freeDiskBytes, deviceRamMb, networkState] = await Promise.all([
      this.deps.getFreeDiskBytes(),
      Promise.resolve(this.deps.getDeviceRamMb()),
      this.deps.getNetworkState ? this.deps.getNetworkState() : Promise.resolve(null),
    ]);

    const guard = checkDeviceGuard({
      estimatedRamMb: normalized.estimated_ram_mb,
      deviceRamMb,
      sizeBytes: normalized.size_bytes,
      freeDiskBytes,
      isPack: kind === 'pack',
    });
    if (guard.status === 'block') {
      const err = new Error(guard.disk.reason || guard.ram.reason || 'Blocked by device guard.');
      err.code = !guard.disk.allowed ? 'DISK_INSUFFICIENT' : 'RAM_BLOCKED';
      err.guard = guard;
      throw err;
    }
    if (guard.status === 'warn' && !allowWarned) {
      const err = new Error(guard.ram.reason || 'High memory usage warning.');
      err.code = 'RAM_WARN_CONFIRM_REQUIRED';
      err.guard = guard;
      throw err;
    }

    if (networkState && networkState.isConnected === false) {
      const err = new Error('No internet connection. Reconnect to start or resume this download.');
      err.code = 'OFFLINE_NETWORK';
      err.network = networkState;
      err.guard = guard;
      throw err;
    }

    const netType = String(networkState?.type || '').toUpperCase();
    if (netType === 'CELLULAR' && !allowCellular) {
      const err = new Error('Cellular connection detected. Confirm mobile data usage to continue.');
      err.code = 'CELLULAR_CONFIRM_REQUIRED';
      err.network = networkState;
      err.guard = guard;
      throw err;
    }

    return { entry: normalized, guard, networkState };
  }

  async downloadArtifact({
    entry,
    kind = 'model',
    envelope = null,
    allowWarned = false,
    allowCellular = false,
    resume = false,
    resumeData: resumeDataOverride = null,
    onProgress = null,
    setActive = true,
  }) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Download entry is required.');
    }

    // Per-ID concurrency mutex (prevents double-tap duplicate downloads).
    if (this.activeLocks.has(entry.id)) {
      const err = new Error(`Download already in progress for ${entry.id}.`);
      err.code = 'DOWNLOAD_IN_PROGRESS';
      throw err;
    }

    const { entry: normalized, guard } = await this.checkPreFlightGates({
      entry,
      kind,
      envelope,
      allowWarned,
      allowCellular,
    });

    const { dirUri, tmpUri, finalUri } = buildArtifactPaths(normalized.id, kind);
    await this.deps.ensureDir(dirUri);

    const existingTask = await this.safeQueueCall('getQueueTask', normalized.id);
    const savedResumeData =
      resumeDataOverride ?? (resume ? existingTask?.resume_data || null : null);
    const isResuming = Boolean(savedResumeData);

    // Only remove .tmp when starting fresh (never wipe resumable bytes!).
    if (!isResuming) {
      await this.deps.deleteIfExists(tmpUri);
    }

    this.activeLocks.add(normalized.id);
    const handleState = {
      id: normalized.id,
      kind,
      resumable: null,
      paused: false,
      canceled: false,
      startedAt: this.deps.nowFn(),
      bytesWritten: isResuming ? Number(existingTask?.bytes_written || 0) : 0,
      totalBytes: Number(existingTask?.total_bytes || normalized.size_bytes || 0),
      speedBps: 0,
      etaSeconds: null,
      lastProgressPersistAt: 0,
    };
    this.activeHandles.set(normalized.id, handleState);

    await this.safeQueueCall('saveQueueTask', {
      id: normalized.id,
      kind,
      entry: normalized,
      status: 'downloading',
      url: normalized.download_url,
      tmp_uri: tmpUri,
      final_uri: finalUri,
      expected_sha256: normalized.sha256,
      bytes_written: handleState.bytesWritten,
      total_bytes: handleState.totalBytes,
      resume_data: savedResumeData,
      set_active: setActive,
      error_message: null,
    });
    this.emit({ type: 'status', id: normalized.id, status: 'downloading' });

    const emitProgress = (progress) => {
      const total =
        progress.totalBytesExpectedToWrite || handleState.totalBytes || normalized.size_bytes || 0;
      const written = progress.totalBytesWritten || 0;
      const now = this.deps.nowFn();
      const elapsedSec = Math.max(0.001, (now - handleState.startedAt) / 1000);
      const speedBps = written > 0 ? Math.round(written / elapsedSec) : 0;
      const remaining = Math.max(0, total - written);
      const etaSeconds = speedBps > 0 && total > 0 ? Math.ceil(remaining / speedBps) : null;
      const ratio = total > 0 ? Math.min(1, written / total) : 0;

      handleState.bytesWritten = written;
      handleState.totalBytes = total;
      handleState.speedBps = speedBps;
      handleState.etaSeconds = etaSeconds;

      const payload = { bytesWritten: written, totalBytes: total, ratio, speedBps, etaSeconds };
      if (onProgress) onProgress(payload);
      this.emit({ type: 'progress', id: normalized.id, ...payload });

      if (now - handleState.lastProgressPersistAt >= 1000) {
        handleState.lastProgressPersistAt = now;
        this.safeQueueCall('updateQueueTask', normalized.id, {
          bytes_written: written,
          total_bytes: total,
        });
      }
    };

    try {
      // Support legacy injected downloadToFile dependency in unit tests.
      let result = null;
      if (typeof this.deps.downloadToFile === 'function') {
        result = await this.deps.downloadToFile(normalized.download_url, tmpUri, (p) => {
          if (p) {
            emitProgress({
              totalBytesWritten: p.bytesWritten ?? 0,
              totalBytesExpectedToWrite: p.totalBytes ?? normalized.size_bytes ?? 0,
            });
          }
        });
      } else {
        const resumable = this.deps.createResumable(
          normalized.download_url,
          tmpUri,
          {},
          emitProgress,
          savedResumeData,
        );
        handleState.resumable = resumable;
        result =
          savedResumeData && typeof resumable.resumeAsync === 'function'
            ? await resumable.resumeAsync()
            : await resumable.downloadAsync();
        if (!handleState.paused && !handleState.canceled) {
          if (!result || (result.status && result.status >= 400)) {
            const err = new Error(`Download failed with status ${result?.status ?? 'unknown'}.`);
            err.httpStatus = result?.status ?? null;
            err.cleanupTmp = true;
            throw err;
          }
        }
      }

      if (handleState.canceled) {
        await this.deps.deleteIfExists(tmpUri);
        await this.safeQueueCall('updateQueueTask', normalized.id, {
          status: 'canceled',
          resume_data: null,
          bytes_written: 0,
          error_message: null,
        });
        this.emit({ type: 'status', id: normalized.id, status: 'canceled' });
        return { canceled: true, paused: false, id: normalized.id };
      }

      if (handleState.paused) {
        this.emit({ type: 'status', id: normalized.id, status: 'paused' });
        return {
          paused: true,
          canceled: false,
          id: normalized.id,
          bytesWritten: handleState.bytesWritten,
          totalBytes: handleState.totalBytes,
        };
      }

      await this.safeQueueCall('updateQueueTask', normalized.id, { status: 'verifying' });
      this.emit({ type: 'status', id: normalized.id, status: 'verifying' });

      let actualHash = '';
      try {
        actualHash = String(await this.deps.sha256(tmpUri))
          .trim()
          .toLowerCase();
      } catch (verifyErr) {
        verifyErr.cleanupTmp = true;
        throw verifyErr;
      }
      if (actualHash !== normalized.sha256) {
        await this.deps.deleteIfExists(tmpUri);
        await this.safeQueueCall('updateQueueTask', normalized.id, {
          status: 'failed',
          resume_data: null,
          bytes_written: 0,
          error_message: 'SHA-256 integrity check failed; downloaded file deleted.',
        });
        this.emit({ type: 'status', id: normalized.id, status: 'failed' });
        const err = new Error('SHA-256 integrity check failed; downloaded file deleted.');
        err.code = 'SHA256_MISMATCH';
        throw err;
      }

      try {
        await this.deps.moveFileAtomic(tmpUri, finalUri);
      } catch (moveErr) {
        moveErr.cleanupTmp = true;
        throw moveErr;
      }
      const fileExcluded = Boolean(await this.deps.excludeFromBackup(finalUri));
      const dirExcluded = Boolean(await this.deps.excludeFromBackup(dirUri));
      if (!fileExcluded || !dirExcluded) {
        logger.warn('ModelDownloader', {
          event: 'artifact_backup_exclusion_failed',
          kind,
          id: normalized.id,
          fileExcluded,
          dirExcluded,
        });
      }

      if (kind === 'pack') {
        await this.deps.savePack(normalized, finalUri);
      } else {
        await this.deps.saveModel(normalized, finalUri, { setActive });
        persistModelSourceLabel(normalized.id, normalized.source_label);
      }

      await this.safeQueueCall('updateQueueTask', normalized.id, {
        status: 'completed',
        bytes_written: handleState.totalBytes || normalized.size_bytes,
        resume_data: null,
        error_message: null,
      });
      this.emit({ type: 'status', id: normalized.id, status: 'completed' });
      logger.info('ModelDownloader', { event: 'download_verified', kind, id: normalized.id });
      return { localUri: finalUri, sha256: actualHash, guard };
    } catch (err) {
      if (handleState.canceled) {
        await this.deps.deleteIfExists(tmpUri);
        await this.safeQueueCall('updateQueueTask', normalized.id, {
          status: 'canceled',
          resume_data: null,
          bytes_written: 0,
          error_message: null,
        });
        this.emit({ type: 'status', id: normalized.id, status: 'canceled' });
        return { canceled: true, paused: false, id: normalized.id };
      }

      if (handleState.paused) {
        this.emit({ type: 'status', id: normalized.id, status: 'paused' });
        return {
          paused: true,
          canceled: false,
          id: normalized.id,
          bytesWritten: handleState.bytesWritten,
          totalBytes: handleState.totalBytes,
        };
      }

      if (err?.code === 'SHA256_MISMATCH') {
        throw err;
      }

      if (err?.cleanupTmp || (Number.isFinite(err?.httpStatus) && err.httpStatus >= 400)) {
        await this.deps.deleteIfExists(tmpUri);
        await this.safeQueueCall('updateQueueTask', normalized.id, {
          status: 'failed',
          bytes_written: 0,
          total_bytes: handleState.totalBytes,
          resume_data: null,
          error_message: err?.message || 'Download failed.',
        });
        this.emit({ type: 'status', id: normalized.id, status: 'failed', error: err?.message });
        throw err;
      }

      // Preserve .tmp on transient network/stream errors so user can resume.
      const resumeData = await extractResumeData(handleState.resumable);
      await this.safeQueueCall('updateQueueTask', normalized.id, {
        status: 'failed',
        bytes_written: handleState.bytesWritten,
        total_bytes: handleState.totalBytes,
        resume_data: resumeData ?? savedResumeData,
        error_message: err?.message || 'Download interrupted.',
      });
      this.emit({ type: 'status', id: normalized.id, status: 'failed', error: err?.message });
      throw err;
    } finally {
      this.activeHandles.delete(normalized.id);
      this.activeLocks.delete(normalized.id);
    }
  }

  async pauseDownload(id) {
    const handle = this.activeHandles.get(id);
    if (!handle) {
      const existing = await this.safeQueueCall('getQueueTask', id);
      if (existing && existing.status === 'downloading') {
        await this.safeQueueCall('updateQueueTask', id, { status: 'paused' });
        this.emit({ type: 'status', id, status: 'paused' });
        return true;
      }
      return false;
    }

    handle.paused = true;
    let pauseResult = null;
    try {
      if (handle.resumable && typeof handle.resumable.pauseAsync === 'function') {
        pauseResult = await handle.resumable.pauseAsync();
      }
    } catch (err) {
      logger.warn('ModelDownloader', { event: 'pause_failed', id, message: err?.message });
    }
    const resumeData = await extractResumeData(handle.resumable, pauseResult);
    await this.safeQueueCall('updateQueueTask', id, {
      status: 'paused',
      bytes_written: handle.bytesWritten,
      total_bytes: handle.totalBytes,
      resume_data: resumeData,
      error_message: null,
    });
    this.emit({ type: 'status', id, status: 'paused', resumeData: Boolean(resumeData) });
    return true;
  }

  async resumeDownload(id, options = {}) {
    const task = await this.safeQueueCall('getQueueTask', id);
    if (!task) {
      throw new Error(`No queued download found for ${id}.`);
    }
    let entry;
    try {
      entry = JSON.parse(task.entry_json);
    } catch {
      throw new Error('Stored download metadata is unreadable.');
    }
    return this.downloadArtifact({
      ...options,
      entry,
      kind: task.kind || 'model',
      resume: true,
      resumeData: task.resume_data || null,
      setActive: Boolean(task.set_active),
    });
  }

  async cancelDownload(id) {
    const handle = this.activeHandles.get(id);
    let tmpUri = null;
    if (handle) {
      handle.canceled = true;
      try {
        if (handle.resumable && typeof handle.resumable.cancelAsync === 'function') {
          await handle.resumable.cancelAsync();
        } else if (handle.resumable && typeof handle.resumable.pauseAsync === 'function') {
          await handle.resumable.pauseAsync();
        }
      } catch (err) {
        logger.warn('ModelDownloader', { event: 'cancel_stop_failed', id, message: err?.message });
      }
      tmpUri = buildArtifactPaths(id, handle.kind).tmpUri;
    } else {
      const existing = await this.safeQueueCall('getQueueTask', id);
      tmpUri = existing?.tmp_uri || null;
    }

    if (tmpUri) {
      await this.deps.deleteIfExists(tmpUri);
    }
    await this.safeQueueCall('updateQueueTask', id, {
      status: 'canceled',
      resume_data: null,
      bytes_written: 0,
      error_message: null,
    });
    this.emit({ type: 'status', id, status: 'canceled' });
    return true;
  }

  async removeQueueItem(id) {
    if (this.activeLocks.has(id)) {
      await this.cancelDownload(id);
    }
    await this.safeQueueCall('removeQueueTask', id);
    this.emit({ type: 'removed', id });
  }

  async getQueue() {
    const rows = (await this.safeQueueCall('listQueueTasks')) || [];
    return rows.map((row) => {
      const live = this.activeHandles.get(row.id);
      let entry = null;
      try {
        entry = JSON.parse(row.entry_json);
      } catch {
        entry = null;
      }
      const bytesWritten = live ? live.bytesWritten : Number(row.bytes_written || 0);
      const totalBytes = live ? live.totalBytes : Number(row.total_bytes || entry?.size_bytes || 0);
      return {
        ...row,
        entry,
        bytes_written: bytesWritten,
        total_bytes: totalBytes,
        ratio: totalBytes > 0 ? Math.min(1, bytesWritten / totalBytes) : 0,
        speedBps: live ? live.speedBps : 0,
        etaSeconds: live ? live.etaSeconds : null,
        isActive: Boolean(live),
      };
    });
  }

  downloadModel(entry, options = {}) {
    return this.downloadArtifact({ ...options, entry, kind: 'model' });
  }

  downloadPack(entry, options = {}) {
    return this.downloadArtifact({ ...options, entry, kind: 'pack' });
  }
}

export const modelDownloader = new ModelDownloader();
