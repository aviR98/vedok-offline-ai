import { Platform } from 'react-native';

import { API_ENDPOINTS, buildApiUrl } from '../config/api';

const SUMMARY_TIMEOUT_MS = 8000;

export async function fetchTelemetrySummary({
  modelId = null,
  platform = Platform.OS === 'ios' ? 'ios' : 'android',
  fetchFn = global.fetch,
  timeoutMs = SUMMARY_TIMEOUT_MS,
} = {}) {
  const params = new URLSearchParams();
  if (platform === 'ios' || platform === 'android') params.set('platform', platform);
  if (modelId) params.set('model_id', String(modelId));
  const query = params.toString();
  const url = `${buildApiUrl(API_ENDPOINTS.telemetrySummary)}${query ? `?${query}` : ''}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!response.ok) {
      return { status: 'offline', buckets: [], minSamples: 5 };
    }
    const data = await response.json();
    const rawBuckets = Array.isArray(data?.buckets) ? data.buckets : [];
    return {
      status: 'ok',
      buckets: rawBuckets,
      minSamples: Number(data?.min_samples) || 5,
    };
  } catch {
    return { status: 'offline', buckets: [], minSamples: 5 };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function pickModelCrowdMetrics(buckets, modelId, quant = null) {
  if (!Array.isArray(buckets) || !modelId) return null;
  const matching = buckets.filter((b) => b && b.model_id === modelId);
  if (matching.length === 0) return null;
  const preferred = quant ? matching.filter((b) => b.quant === quant) : matching;
  const pool = preferred.length > 0 ? preferred : matching;
  let best = pool[0];
  for (const item of pool) {
    if ((Number(item.sample_count) || 0) > (Number(best.sample_count) || 0)) {
      best = item;
    }
  }
  return {
    modelId: best.model_id,
    quant: best.quant,
    ramBucket: best.ram_bucket,
    sampleCount: Number(best.sample_count) || 0,
    medianTokensPerSec: Number.isFinite(Number(best.median_tokens_per_sec))
      ? Number(best.median_tokens_per_sec)
      : null,
    medianTtftMs: Number.isFinite(Number(best.median_ttft_ms)) ? Number(best.median_ttft_ms) : null,
    p25TokensPerSec: Number.isFinite(Number(best.p25_tokens_per_sec))
      ? Number(best.p25_tokens_per_sec)
      : null,
    p75TokensPerSec: Number.isFinite(Number(best.p75_tokens_per_sec))
      ? Number(best.p75_tokens_per_sec)
      : null,
    p95PeakRamMb: Number.isFinite(Number(best.p95_peak_ram_mb))
      ? Number(best.p95_peak_ram_mb)
      : null,
    oomRate: Number.isFinite(Number(best.oom_rate)) ? Number(best.oom_rate) : null,
    failureRate: Number.isFinite(Number(best.failure_rate)) ? Number(best.failure_rate) : null,
  };
}
