import { Platform } from 'react-native';

import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { getTelemetryOptIn } from '../storage/mmkv';
import { logger } from '../utils/logger';

const MODEL_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;
const QUANT_PATTERN = /^[A-Za-z0-9_.-]{1,32}$/;
const OS_MAJOR_PATTERN = /^[0-9]{1,3}(\.[0-9]{1,2})?$/;
const VALID_ERROR_CODES = new Set([
  'out_of_memory',
  'model_load_failed',
  'checksum_mismatch',
  'corrupt_gguf',
  'download_failed',
  'context_init_failed',
  'thermal_throttled',
  'generation_truncated',
  'unknown_runtime_error',
]);

const CLIENT_ERROR_CODE_MAP = Object.freeze({
  MODEL_OOM: 'out_of_memory',
  MODEL_CORRUPT: 'corrupt_gguf',
  MODEL_LOAD_FAILED: 'model_load_failed',
  SHA256_MISMATCH: 'checksum_mismatch',
  DOWNLOAD_FAILED: 'download_failed',
  CONTEXT_INIT_FAILED: 'context_init_failed',
  THERMAL_THROTTLED: 'thermal_throttled',
  GENERATION_TRUNCATED: 'generation_truncated',
});

export function normalizeTelemetryErrorCode(rawCode) {
  if (typeof rawCode !== 'string' || rawCode.trim().length === 0) return undefined;
  const trimmed = rawCode.trim();
  if (VALID_ERROR_CODES.has(trimmed)) return trimmed;
  if (Object.prototype.hasOwnProperty.call(CLIENT_ERROR_CODE_MAP, trimmed)) {
    return CLIENT_ERROR_CODE_MAP[trimmed];
  }
  return undefined;
}

const VALID_OUTCOMES = new Set([
  'ok',
  'oom',
  'load_failed',
  'corrupt_file',
  'thermal_throttle',
  'truncated',
]);

export const TELEMETRY_TIMEOUT_MS = 8_000;
export const TELEMETRY_SENT_LOG_LIMIT = 50;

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
  outcome = undefined,
  appVersion = undefined,
  errorCode = undefined,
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
  if (!Number.isFinite(ram) || ram < 512 || ram > 65_536) {
    throw new Error('device_ram_mb out of bounds.');
  }

  const isNonOk = outcome !== undefined && outcome !== 'ok';
  if (outcome !== undefined && !VALID_OUTCOMES.has(outcome)) {
    throw new Error('Invalid outcome for telemetry.');
  }

  const payload = {
    opt_in: true,
    model_id: modelId,
    quant,
    platform,
    device_ram_mb: ram,
  };

  if (tokensPerSec !== undefined && tokensPerSec !== null) {
    const tps = Number(tokensPerSec);
    if (!Number.isFinite(tps) || tps <= 0 || tps > 500) {
      throw new Error('tokens_per_sec out of bounds.');
    }
    payload.tokens_per_sec = Number(tps.toFixed(2));
  } else if (!isNonOk) {
    throw new Error('tokens_per_sec out of bounds.');
  }

  if (ttftMs !== undefined && ttftMs !== null) {
    const ttft = Number(ttftMs);
    if (!Number.isFinite(ttft) || ttft <= 0 || ttft > 60_000) {
      throw new Error('ttft_ms out of bounds.');
    }
    payload.ttft_ms = Number(ttft.toFixed(2));
  } else if (!isNonOk) {
    throw new Error('ttft_ms out of bounds.');
  }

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

  if (outcome !== undefined) {
    payload.outcome = outcome;
  }
  if (typeof appVersion === 'string' && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(appVersion)) {
    payload.app_version = appVersion;
  }
  const normalizedErrorCode = normalizeTelemetryErrorCode(errorCode);
  if (normalizedErrorCode) {
    payload.error_code = normalizedErrorCode;
  }

  return payload;
}

export class TelemetryService {
  constructor(deps = {}) {
    this.isOptedIn = deps.isOptedIn || getTelemetryOptIn;
    this.fetchFn = deps.fetchFn || global.fetch;
    this.endpointUrl = deps.endpointUrl || buildApiUrl(API_ENDPOINTS.telemetryBenchmarks);
    this.timeoutMs = deps.timeoutMs ?? TELEMETRY_TIMEOUT_MS;
    this.nowFn = deps.nowFn || (() => Date.now());
    this.sentLogLimit = deps.sentLogLimit ?? TELEMETRY_SENT_LOG_LIMIT;
    this.sentLog = [];
  }

  recordLogEntry(entry) {
    this.sentLog.push(entry);
    if (this.sentLog.length > this.sentLogLimit) {
      this.sentLog.splice(0, this.sentLog.length - this.sentLogLimit);
    }
  }

  getSentLog() {
    return this.sentLog.slice();
  }

  clearSentLog() {
    this.sentLog = [];
  }

  async sendBenchmark(metrics) {
    if (metrics?.canceled === true || metrics?.outcome === 'canceled') {
      return { sent: false, reason: 'canceled' };
    }
    if (!this.isOptedIn()) {
      return { sent: false, reason: 'opt_out' };
    }

    const payload = buildBenchmarkPayload(metrics);
    const hasAbort = typeof AbortController === 'function';
    const controller = hasAbort ? new AbortController() : null;
    let timer = null;

    try {
      if (controller && this.timeoutMs > 0) {
        timer = setTimeout(() => controller.abort(), this.timeoutMs);
      }
      const response = await this.fetchFn(this.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response.ok) {
        logger.warn('TelemetryService', { event: 'send_rejected', status: response.status });
        this.recordLogEntry({
          timestamp: this.nowFn(),
          model_id: payload.model_id,
          quant: payload.quant,
          platform: payload.platform,
          outcome: payload.outcome || 'ok',
          sent: false,
          status: response.status,
          reason: 'http_error',
        });
        return { sent: false, status: response.status, reason: 'http_error' };
      }
      this.recordLogEntry({
        timestamp: this.nowFn(),
        model_id: payload.model_id,
        quant: payload.quant,
        platform: payload.platform,
        outcome: payload.outcome || 'ok',
        sent: true,
        status: response.status,
        reason: null,
      });
      return { sent: true, status: response.status };
    } catch (err) {
      const reason = err?.name === 'AbortError' ? 'timeout' : 'network_error';
      logger.warn('TelemetryService', { event: 'send_failed', reason });
      this.recordLogEntry({
        timestamp: this.nowFn(),
        model_id: payload.model_id,
        quant: payload.quant,
        platform: payload.platform,
        outcome: payload.outcome || 'ok',
        sent: false,
        status: null,
        reason,
      });
      return { sent: false, reason };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

export const telemetryService = new TelemetryService();
