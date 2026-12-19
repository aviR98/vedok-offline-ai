import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchModelManifest, fetchTelemetrySummary, getApiBaseUrl } from '@/lib/api';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';
import { computeManifestFilter, evaluateRamStatus } from '@/lib/ramGuard';

describe('ramGuard', () => {
  it('enforces <50% ok, 50-60% warn, >=60% block thresholds', () => {
    expect(evaluateRamStatus(1999, 4000).status).toBe('ok');
    expect(evaluateRamStatus(2000, 4000).status).toBe('warn');
    expect(evaluateRamStatus(2399, 4000).status).toBe('warn');
    expect(evaluateRamStatus(2400, 4000).status).toBe('block');
  });

  it('computes recommended model from highest compatible estimated_ram_mb', () => {
    const filter = computeManifestFilter(FALLBACK_MANIFEST.payload.models, 4096, 'android');
    expect(filter.compatible_model_ids).toEqual([
      'llama-3.2-1b-instruct-q4_k_m',
      'gemma-3-1b-it-q4_k_m',
      'qwen2.5-1.5b-instruct-q4_k_m',
    ]);
    expect(filter.recommended_model_id).toBe('qwen2.5-1.5b-instruct-q4_k_m');
    expect(filter.blocked_model_ids).toContain('qwen2.5-3b-instruct-q4_k_m');
    expect(filter.blocked_model_ids).toContain('phi-3.5-mini-instruct-q4_k_m');
  });
});

describe('api client', () => {
  const originalEnv = process.env.NEXT_PUBLIC_API_BASE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_BASE_URL = 'http://localhost:8000/';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_API_BASE_URL = originalEnv;
  });

  it('normalizes trailing slash and rejects unsafe URL schemes', () => {
    expect(getApiBaseUrl()).toBe('http://localhost:8000');
    process.env.NEXT_PUBLIC_API_BASE_URL = 'javascript:alert(1)';
    expect(getApiBaseUrl()).toBe('http://localhost:8000');
  });

  it('returns live manifest and passes ram_mb + platform query params', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(FALLBACK_MANIFEST), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await fetchModelManifest({ ramMb: 6144, platform: 'ios' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://localhost:8000/v1/models/manifest?ram_mb=6144&platform=ios',
    );
    expect(result.source).toBe('live');
    expect(result.error).toBeNull();
    expect(result.data.payload.models).toHaveLength(5);
  });

  it('falls back cleanly with computed filter when manifest API fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Connection refused'));

    const result = await fetchModelManifest({ ramMb: 6144 });
    expect(result.source).toBe('fallback');
    expect(result.error).toBe('Connection refused');
    expect(result.data.filter?.ram_mb).toBe(6144);
    expect(result.data.filter?.warn_model_ids).toEqual([
      'qwen2.5-3b-instruct-q4_k_m',
      'phi-3.5-mini-instruct-q4_k_m',
    ]);
  });

  it('falls back on malformed HTTP response for telemetry summary', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('error', { status: 503 }),
    );

    const result = await fetchTelemetrySummary({ platform: 'android' });
    expect(result.source).toBe('fallback');
    expect(result.error).toBe('HTTP 503');
    expect(result.data.total_samples).toBe(0);
    expect(result.data.buckets).toEqual([]);
  });

  it('returns live telemetry summary when valid payload is returned', async () => {
    const payload = {
      schema_version: '1',
      generated_at: '2026-12-19T00:00:00Z',
      min_bucket_samples: 5,
      persistence: 'ephemeral-memory',
      total_samples: 6,
      buckets: [
        {
          model_id: 'llama-3.2-1b-instruct-q4_k_m',
          quant: 'Q4_K_M',
          platform: 'android',
          ram_bucket: '6-8GB',
          sample_count: 6,
          median_tokens_per_sec: 19.4,
          p25_tokens_per_sec: 17.8,
          p75_tokens_per_sec: 21.1,
          median_ttft_ms: 420,
          median_peak_ram_mb: 1380,
        },
      ],
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await fetchTelemetrySummary({
      platform: 'android',
      modelId: 'llama-3.2-1b-instruct-q4_k_m',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://localhost:8000/v1/telemetry/summary?platform=android&model_id=llama-3.2-1b-instruct-q4_k_m',
    );
    expect(result.source).toBe('live');
    expect(result.data.buckets).toHaveLength(1);
  });
});
