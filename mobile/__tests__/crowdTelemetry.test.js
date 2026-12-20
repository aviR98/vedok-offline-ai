import {
  clearTelemetrySummaryCacheForTests,
  fetchTelemetrySummary,
} from '../src/utils/crowdTelemetry';

describe('crowdTelemetry response caching', () => {
  beforeEach(() => {
    clearTelemetrySummaryCacheForTests();
  });

  it('caches summary inside max-age, revalidates with ETag/304, and falls back when offline', async () => {
    const baseMs = 1_700_000_000_000;
    const sampleBuckets = [{ model_id: 'demo-1b', sample_count: 8, median_tokens_per_sec: 12.5 }];
    const fetchFn = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Map([
        ['etag', '"sum-v1"'],
        ['cache-control', 'public, max-age=60'],
      ]),
      json: async () => ({ buckets: sampleBuckets, min_samples: 5 }),
    }));

    const first = await fetchTelemetrySummary({
      fetchFn,
      nowFn: () => baseMs,
      platform: 'android',
    });
    expect(first.status).toBe('ok');
    expect(first.fromCache).toBe(false);
    expect(first.buckets).toEqual(sampleBuckets);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Inside 60s max-age: served from cache with no network request.
    const second = await fetchTelemetrySummary({
      fetchFn,
      nowFn: () => baseMs + 30_000,
      platform: 'android',
    });
    expect(second.fromCache).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Past 60s: sends If-None-Match and refreshes TTL on 304.
    fetchFn.mockResolvedValueOnce({
      ok: false,
      status: 304,
      headers: new Map([['cache-control', 'public, max-age=60']]),
    });
    const third = await fetchTelemetrySummary({
      fetchFn,
      nowFn: () => baseMs + 61_000,
      platform: 'android',
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[1][1].headers['If-None-Match']).toBe('"sum-v1"');
    expect(third.notModified).toBe(true);
    expect(third.buckets).toEqual(sampleBuckets);

    // Offline past TTL: falls back to last valid cached summary instead of empty list.
    fetchFn.mockRejectedValueOnce(new Error('Network down'));
    const offline = await fetchTelemetrySummary({
      fetchFn,
      nowFn: () => baseMs + 180_000,
      platform: 'android',
    });
    expect(offline.status).toBe('ok');
    expect(offline.stale).toBe(true);
    expect(offline.buckets).toEqual(sampleBuckets);
  });
});
