import type { ManifestFilter, ModelEntry, Platform, RamStatus } from './types';

// Exact parity with backend/app/services/catalog.py and mobile/src/utils/deviceGuard.js
export const RAM_WARN_RATIO = 0.5;
export const RAM_BLOCK_RATIO = 0.6;

export interface RamEvaluation {
  status: RamStatus;
  ratio: number;
  percent: number;
  label: string;
  reason: string;
}

export function evaluateRamStatus(estimatedRamMb: number, deviceRamMb: number): RamEvaluation {
  if (!Number.isFinite(estimatedRamMb) || estimatedRamMb <= 0 || !Number.isFinite(deviceRamMb) || deviceRamMb <= 0) {
    return {
      status: 'block',
      ratio: 1,
      percent: 100,
      label: 'Blocked',
      reason: 'Unable to determine safe memory headroom.',
    };
  }

  const ratio = estimatedRamMb / deviceRamMb;
  const percent = Math.round(ratio * 100);

  if (ratio < RAM_WARN_RATIO) {
    return {
      status: 'ok',
      ratio,
      percent,
      label: 'Compatible',
      reason: 'Runs comfortably below 50% of device RAM.',
    };
  }

  if (ratio < RAM_BLOCK_RATIO) {
    return {
      status: 'warn',
      ratio,
      percent,
      label: 'Tight Fit',
      reason: 'Uses 50–60% of device RAM; close background apps for smoother output.',
    };
  }

  return {
    status: 'block',
    ratio,
    percent,
    label: 'Blocked',
    reason: 'Needs 60% or more of device RAM and risks OS termination.',
  };
}

export function computeManifestFilter(
  models: ModelEntry[],
  ramMb: number,
  platform?: Platform,
): ManifestFilter {
  const candidates = platform ? models.filter((m) => m.platforms.includes(platform)) : models;
  const compatible: string[] = [];
  const warn: string[] = [];
  const blocked: string[] = [];

  for (const model of candidates) {
    const { status } = evaluateRamStatus(model.estimated_ram_mb, ramMb);
    if (status === 'ok') compatible.push(model.id);
    else if (status === 'warn') warn.push(model.id);
    else blocked.push(model.id);
  }

  const compatibleModels = candidates.filter((m) => compatible.includes(m.id));
  const recommended =
    compatibleModels.length > 0
      ? compatibleModels.reduce((best, current) => {
          if (current.estimated_ram_mb > best.estimated_ram_mb) return current;
          if (current.estimated_ram_mb === best.estimated_ram_mb && current.id > best.id) {
            return current;
          }
          return best;
        }).id
      : null;

  return {
    ram_mb: ramMb,
    platform: platform ?? null,
    compatible_model_ids: compatible,
    warn_model_ids: warn,
    blocked_model_ids: blocked,
    recommended_model_id: recommended,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / 1_000_000_000;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}

export function formatRamGb(ramMb: number): string {
  const gb = ramMb / 1024;
  return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
}
