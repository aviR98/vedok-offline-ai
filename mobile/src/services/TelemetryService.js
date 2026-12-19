import { Platform } from 'react-native';

import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { getTelemetryOptIn } from '../storage/mmkv';
import { logger } from '../utils/logger';

const MODEL_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;
const QUANT_PATTERN = /^[A-Za-z0-9_.-]{1,32}$/;
const OS_MAJOR_PATTERN = /^[0-9]{1,3}(\.[0-9]{1,2})?$/;

export function sanitizeOsMajor(rawVersion) {
  if (rawVersion === null || rawVersion === undefined) return undefined;
  const match = String(rawVersion).match(/^([0-9]{1,3}(?:\.[0-9]{1,2})?)/);
  if (!match || !OS_MAJOR_PATTERN.test(match[1])) return undefined;
  return match[1];
}

export function buildBenchmarkPayload({
  modelId,
  quant,
  platform = Platform.OS === 'ios' ? 'ios' : 'android',
  osMajor = Platform.Version,
  deviceRamMb,
  tokensPerSec,
  ttftMs,
  peakRamMb,
  contextLength,
}) {
  if (!MODEL_ID_PATTERN.test(String(modelId || ''))) {
    throw new Error('Invalid model_id for telemetry.');
  }
  if (!QUANT_PATTERN.test(String(quant || ''))) {
    throw new Error('Invalid quant for telemetry.');
  }
  if (platform !== 'ios' && platform !== 'android') {
    throw new Error('Invalid platform for telemetry.');
  }

  const ram = Math.round(Number(deviceRamMb));
  const tps = Number(tokensPerSec);
  const ttft = Number(ttftMs);

  if (!Number.isFinite(ram) || ram < 512 || ram > 65_536) {
    throw new Error('device_ram_mb out of bounds.');
  }
  if (!Number.isFinite(tps) || tps <= 0 || tps > 500) {
    throw new Error('tokens_per_sec out of bounds.');
  }
  if (!Number.isFinite(ttft) || ttft <= 0 || ttft > 60_000) {
    throw new Error('ttft_ms out of bounds.');
  }

  const payload = {
    opt_in: true,
    model_id: modelId,
    quant,
    platform,
    device_ram_mb: ram,
    tokens_per_sec: Number(tps.toFixed(2)),
    ttft_ms: Number(ttft.toFixed(2)),
  };

  const cleanOs = sanitizeOsMajor(osMajor);
  if (cleanOs) payload.os_major = cleanOs;

  if (peakRamMb !== undefined && peakRamMb !== null) {
    const peak = Math.round(Number(peakRamMb));
    if (Number.isFinite(peak) && peak >= 64 && peak <= 65_536) {
      payload.peak_ram_mb = peak;
    }
  }

  if (contextLength !== undefined && contextLength !== null) {
    const ctx = Math.round(Number(contextLength));
    if (Number.isFinite(ctx) && ctx >= 256 && ctx <= 32_768) {
      payload.context_length = ctx;
    }
  }

  return payload;
}

export class TelemetryService {
  constructor(deps = {}) {
    this.isOptedIn = deps.isOptedIn || getTelemetryOptIn;
    this.fetchFn = deps.fetchFn || global.fetch;
    this.endpointUrl = deps.endpointUrl || buildApiUrl(API_ENDPOINTS.telemetryBenchmarks);
  }

  async sendBenchmark(metrics) {
    if (!this.isOptedIn()) {
      return { sent: false, reason: 'opt_out' };
    }
    const payload = buildBenchmarkPayload(metrics);
    const response = await this.fetchFn(this.endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      logger.warn('TelemetryService', { event: 'send_rejected', status: response.status });
      return { sent: false, status: response.status, reason: 'http_error' };
    }
    return { sent: true, status: response.status };
  }
}

export const telemetryService = new TelemetryService();
