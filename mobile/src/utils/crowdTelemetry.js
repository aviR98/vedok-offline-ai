import { Platform } from 'react-native';

import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import { parseCacheControlMaxAgeMs } from '../services/CatalogService';

const SUMMARY_TIMEOUT_MS = 8000;
export const SUMMARY_CACHE_TTL_MS = 60 * 1000; // Matches backend Cache-Control: max-age=60
const SUMMARY_CACHE_LIMIT = 20;

const summaryCache = new Map();

export function clearTelemetrySummaryCacheForTests() {
  summaryCache.clear();
}

function readHeader(response, name) {
  const headers = response?.headers;
  if (!headers || typeof headers.get !== 'function') return null;
  return headers.get(name) || headers.get(name.toLowerCase()) || null;
}

function storeSummaryCache(key, entry) {
  if (summaryCache.has(key)) summaryCache.delete(key);
  summaryCache.set(key, entry);
  if (summaryCache.size > SUMMARY_CACHE_LIMIT) {
    const oldestKey = summaryCache.keys().next().value;
    summaryCache.delete(oldestKey);
  }
}

export async function fetchTelemetrySummary({
  modelId = null,
  platform = Platform.OS === 'ios' ? 'ios' : 'android',
  fetchFn = global.fetch,
  timeoutMs = SUMMARY_TIMEOUT_MS,
  nowFn = () => Date.now(),
  forceRefresh = false,
} = {}) {
  const params = new URLSearchParams();
  if (platform === 'ios' || platform === 'android') params.set('platform', platform);
  if (modelId) params.set('model_id', String(modelId));
  const query = params.toString();
  const url = `${buildApiUrl(API_ENDPOINTS.telemetrySummary)}${query ? `?${query}` : ''}`;

  const nowMs = nowFn();
  const cached = summaryCache.get(url) || null;
  if (
    !forceRefresh &&
    cached &&
    cached.ttlMs > 0 &&
    nowMs >= cached.fetchedAt &&
    nowMs - cached.fetchedAt < cached.ttlMs
  ) {
    return { ...cached.result, fromCache: true };
  }

  const headers = { Accept: 'application/json' };
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers,
      signal: controller?.signal,
    });
    if (response.status === 304 && cached) {
      const checkedMs = nowFn();
      const cacheControl = readHeader(response, 'cache-control');
      const nextTtlMs = cacheControl
        ? parseCacheControlMaxAgeMs(cacheControl, cached.ttlMs)
        : cached.ttlMs;
      storeSummaryCache(url, {
        ...cached,
        fetchedAt: checkedMs,
        ttlMs: nextTtlMs,
        etag: readHeader(response, 'etag') || cached.etag,
      });
      return { ...cached.result, fromCache: true, notModified: true };
    }
    if (!response.ok) {
      if (cached) return { ...cached.result, fromCache: true, stale: true };
      return { status: 'offline', buckets: [], minSamples: 5 };
    }
    const data = await response.json();
    const rawBuckets = Array.isArray(data?.buckets) ? data.buckets : [];
    const result = {
      status: 'ok',
      buckets: rawBuckets,
      minSamples: Number(data?.min_samples) || 5,
    };
    const nextTtlMs = parseCacheControlMaxAgeMs(
      readHeader(response, 'cache-control'),
      SUMMARY_CACHE_TTL_MS,
    );
    storeSummaryCache(url, {
      result,
      fetchedAt: nowFn(),
      ttlMs: nextTtlMs,
      etag: readHeader(response, 'etag'),
    });
    return { ...result, fromCache: false };
  } catch {
    if (cached) return { ...cached.result, fromCache: true, stale: true };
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
