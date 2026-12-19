import { requireOptionalNativeModule } from 'expo-modules-core';

import { logger } from '../../src/utils/logger';

const NativeVedokFileUtils = requireOptionalNativeModule('VedokFileUtils');

/**
 * Compute lowercase hex SHA-256 of a local file URI using buffered 1 MB reads.
 * @param {string} uri - Local file:// URI or filesystem path.
 * @returns {Promise<string>}
 */
export async function sha256File(uri) {
  if (!uri || typeof uri !== 'string') {
    throw new Error('sha256File requires a non-empty file URI.');
  }
  if (!NativeVedokFileUtils || typeof NativeVedokFileUtils.sha256File !== 'function') {
    throw new Error('VedokFileUtils native module is unavailable. Rebuild with Expo Dev Client.');
  }
  return NativeVedokFileUtils.sha256File(uri);
}

/**
 * Mark a local file or directory URI as excluded from iOS iCloud/iTunes backups.
 * No-op returning true on Android (handled globally by plugins/withNoBackup.js).
 * @param {string} uri - Local file:// URI or filesystem path.
 * @returns {Promise<boolean>}
 */
export async function setExcludedFromBackup(uri) {
  if (!uri || typeof uri !== 'string') {
    throw new Error('setExcludedFromBackup requires a non-empty file URI.');
  }
  if (!NativeVedokFileUtils || typeof NativeVedokFileUtils.setExcludedFromBackup !== 'function') {
    logger.warn('vedok-file-utils', { event: 'backup_exclusion_native_unavailable' });
    return false;
  }
  const excluded = Boolean(await NativeVedokFileUtils.setExcludedFromBackup(uri));
  if (!excluded) {
    logger.warn('vedok-file-utils', { event: 'backup_exclusion_failed' });
  }
  return excluded;
}

export default {
  sha256File,
  setExcludedFromBackup,
};
