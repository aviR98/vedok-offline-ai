import { logger } from './logger';

// Device RAM & storage guardrails aligned with backend/app/services/catalog.py.

export const RAM_WARN_RATIO = 0.5;
export const RAM_BLOCK_RATIO = 0.6;
export const DISK_MULTIPLIER = 1.25;
export const DISK_BUFFER_BYTES = 256 * 1024 * 1024; // 256 MiB
export const FAST_TIER_MAX_RAM_MB = 1600;
export const DEFAULT_DEVICE_RAM_MB = 2048;

/**
 * Evaluate model RAM compatibility.
 * - ratio < 0.50 -> allow
 * - 0.50 <= ratio < 0.60 -> warn
 * - ratio >= 0.60 -> block
 */
export function evaluateRamGuard(estimatedRamMb, deviceRamMb) {
  if (!Number.isFinite(estimatedRamMb) || estimatedRamMb <= 0) {
    return { status: 'block', ratio: 1, reason: 'Invalid model RAM estimate.' };
  }
  if (!Number.isFinite(deviceRamMb) || deviceRamMb <= 0) {
    return { status: 'block', ratio: 1, reason: 'Unable to determine device RAM.' };
  }
  const ratio = estimatedRamMb / deviceRamMb;
  if (ratio < RAM_WARN_RATIO) {
    return { status: 'allow', ratio, reason: null };
  }
  if (ratio < RAM_BLOCK_RATIO) {
    return {
      status: 'warn',
      ratio,
      reason: 'This option uses over half your phone memory and may run slower.',
    };
  }
  return {
    status: 'block',
    ratio,
    reason: 'This option needs more memory than your device can safely spare.',
  };
}

/**
 * Require free disk >= (1.25 * sizeBytes) + 256 MiB.
 */
export function evaluateDiskGuard(sizeBytes, freeDiskBytes) {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { allowed: false, requiredBytes: DISK_BUFFER_BYTES, reason: 'Invalid download size.' };
  }
  const requiredBytes = Math.ceil(sizeBytes * DISK_MULTIPLIER) + DISK_BUFFER_BYTES;
  if (!Number.isFinite(freeDiskBytes) || freeDiskBytes < 0) {
    return { allowed: false, requiredBytes, reason: 'Unable to verify free storage.' };
  }
  if (freeDiskBytes < requiredBytes) {
    return {
      allowed: false,
      requiredBytes,
      reason: 'Not enough free storage space for safe download and verification.',
    };
  }
  return { allowed: true, requiredBytes, reason: null };
}

/**
 * Combined pre-download device guard check.
 */
export function checkDeviceGuard({
  estimatedRamMb,
  deviceRamMb,
  sizeBytes,
  freeDiskBytes,
  isPack = false,
}) {
  const disk = evaluateDiskGuard(sizeBytes, freeDiskBytes);
  if (isPack) {
    return {
      status: disk.allowed ? 'allow' : 'block',
      ram: { status: 'allow', ratio: 0, reason: null },
      disk,
    };
  }
  const ram = evaluateRamGuard(estimatedRamMb, deviceRamMb);
  const status = !disk.allowed || ram.status === 'block' ? 'block' : ram.status;
  return { status, ram, disk };
}

/**
 * Recommend "Fast & Light" and "Smart & Detailed" choices for Auto-Pilot onboarding.
 */
export function recommendOnboardingTiers(models, deviceRamMb) {
  if (!Array.isArray(models) || models.length === 0) {
    return { fast: null, smart: null };
  }
  const evaluated = models.map((model) => ({
    model,
    guard: evaluateRamGuard(model.estimated_ram_mb, deviceRamMb),
  }));
  const allowed = evaluated
    .filter((item) => item.guard.status === 'allow')
    .sort((a, b) => a.model.estimated_ram_mb - b.model.estimated_ram_mb);

  if (allowed.length === 0) {
    const warned = evaluated
      .filter((item) => item.guard.status === 'warn')
      .sort((a, b) => a.model.estimated_ram_mb - b.model.estimated_ram_mb);
    return {
      fast: warned[0]?.model ?? null,
      smart: null,
    };
  }

  const fast = allowed[0].model;
  const larger = allowed.filter((item) => item.model.id !== fast.id);
  const smart = larger.length > 0 ? larger[larger.length - 1].model : fast;
  return { fast, smart };
}

export function getDeviceRamMb(deviceModule) {
  const totalMemory = deviceModule?.totalMemory;
  if (Number.isFinite(totalMemory) && totalMemory > 0) {
    return Math.round(totalMemory / (1024 * 1024));
  }
  logger.warn('deviceGuard', {
    event: 'unknown_device_ram_fallback',
    fallbackMb: DEFAULT_DEVICE_RAM_MB,
  });
  return DEFAULT_DEVICE_RAM_MB;
}
