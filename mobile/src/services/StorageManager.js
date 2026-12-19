import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';

import { sha256File } from '../../modules/vedok-file-utils';
import { logger } from '../utils/logger';
import { getTargetDirectoryUri } from './ModelDownloader';

function createDefaultDeps() {
  return {
    getDirUri: getTargetDirectoryUri,
    listFiles: async (dirUri) => {
      const dir = new Directory(dirUri);
      if (!dir.exists || typeof dir.list !== 'function') return [];
      const entries = dir.list();
      return entries
        .filter((entry) => entry && typeof entry.uri === 'string' && !(entry instanceof Directory))
        .map((entry) => ({
          uri: entry.uri,
          name: entry.name || entry.uri.split('/').pop() || '',
          size: Number.isFinite(entry.size) ? entry.size : 0,
        }));
    },
    getFileSize: async (uri) => {
      try {
        const file = new File(uri);
        if (!file.exists) return 0;
        return Number.isFinite(file.size) ? file.size : 0;
      } catch {
        return 0;
      }
    },
    deleteFile: async (uri) => {
      const file = new File(uri);
      if (!file.exists) return { deleted: false, freedBytes: 0 };
      const size = Number.isFinite(file.size) ? file.size : 0;
      file.delete();
      return { deleted: true, freedBytes: size };
    },
    getFreeDiskBytes: async () => {
      if (typeof Paths.availableDiskSpace === 'number') {
        return Paths.availableDiskSpace;
      }
      return LegacyFS.getFreeDiskStorageAsync();
    },
    sha256: sha256File,
  };
}

export class StorageManager {
  constructor(deps = {}) {
    this.deps = { ...createDefaultDeps(), ...deps };
  }

  async safeDeleteFile(uri) {
    if (!uri || typeof uri !== 'string') {
      return { deleted: false, freedBytes: 0, error: null };
    }
    try {
      const res = await this.deps.deleteFile(uri);
      return { deleted: Boolean(res?.deleted), freedBytes: res?.freedBytes || 0, error: null };
    } catch (err) {
      logger.warn('StorageManager', {
        event: 'file_delete_failed',
        message: err?.message || 'unknown',
      });
      return { deleted: false, freedBytes: 0, error: err?.message || 'Failed to delete file.' };
    }
  }

  async listOrphanTempFiles() {
    const kinds = ['model', 'pack'];
    const orphans = [];
    for (const kind of kinds) {
      try {
        const dirUri = this.deps.getDirUri(kind);
        const entries = await this.deps.listFiles(dirUri);
        for (const entry of entries) {
          if (entry.name.endsWith('.tmp') || entry.uri.endsWith('.tmp')) {
            orphans.push({ ...entry, kind });
          }
        }
      } catch (err) {
        logger.warn('StorageManager', {
          event: 'list_orphans_failed',
          kind,
          message: err?.message || 'unknown',
        });
      }
    }
    return orphans;
  }

  async sweepOrphanTempFiles() {
    const orphans = await this.listOrphanTempFiles();
    let deletedCount = 0;
    let freedBytes = 0;
    const errors = [];

    for (const orphan of orphans) {
      const res = await this.safeDeleteFile(orphan.uri);
      if (res.deleted) {
        deletedCount += 1;
        freedBytes += res.freedBytes || orphan.size || 0;
      } else if (res.error) {
        errors.push({ uri: orphan.uri, error: res.error });
      }
    }
    return { deletedCount, freedBytes, errors };
  }

  async getStorageBreakdown({ installedModels = [], installedPacks = [] } = {}) {
    const models = await Promise.all(
      installedModels.map(async (item) => {
        const diskBytes = await this.deps.getFileSize(item.local_uri);
        return {
          ...item,
          kind: 'model',
          diskBytes: diskBytes > 0 ? diskBytes : item.size_bytes || 0,
        };
      }),
    );
    const packs = await Promise.all(
      installedPacks.map(async (item) => {
        const diskBytes = await this.deps.getFileSize(item.local_uri);
        return {
          ...item,
          kind: 'pack',
          diskBytes: diskBytes > 0 ? diskBytes : item.size_bytes || 0,
        };
      }),
    );
    const orphans = await this.listOrphanTempFiles();
    const freeDiskBytes = await this.deps.getFreeDiskBytes();

    const modelsBytes = models.reduce((sum, m) => sum + (m.diskBytes || 0), 0);
    const packsBytes = packs.reduce((sum, p) => sum + (p.diskBytes || 0), 0);
    const orphanBytes = orphans.reduce((sum, o) => sum + (o.size || 0), 0);

    return {
      models,
      packs,
      orphans,
      modelsBytes,
      packsBytes,
      orphanBytes,
      totalUsedBytes: modelsBytes + packsBytes + orphanBytes,
      freeDiskBytes: Number.isFinite(freeDiskBytes) ? freeDiskBytes : 0,
    };
  }

  async verifyArtifactIntegrity(record) {
    if (!record?.local_uri || !record?.sha256) {
      return {
        id: record?.id || 'unknown',
        ok: false,
        status: 'error',
        expected: record?.sha256 || '',
        actual: '',
        error: 'Missing local file URI or expected SHA-256 digest.',
      };
    }
    try {
      const actual = String(await this.deps.sha256(record.local_uri))
        .trim()
        .toLowerCase();
      const expected = String(record.sha256).trim().toLowerCase();
      const ok = actual === expected;
      return {
        id: record.id,
        ok,
        status: ok ? 'verified' : 'mismatch',
        expected,
        actual,
        error: ok ? null : 'SHA-256 digest mismatch.',
      };
    } catch (err) {
      return {
        id: record.id,
        ok: false,
        status: 'error',
        expected: String(record.sha256).trim().toLowerCase(),
        actual: '',
        error: err?.message || 'Unable to compute SHA-256 hash.',
      };
    }
  }
}

export const storageManager = new StorageManager();
