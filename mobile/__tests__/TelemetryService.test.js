import { buildBenchmarkPayload, TelemetryService } from '../src/services/TelemetryService';
import { getTelemetryOptIn, setPrefsStorageForTests, setTelemetryOptIn } from '../src/storage/mmkv';

describe('TelemetryService', () => {
  beforeEach(() => {
    const map = new Map();
    setPrefsStorageForTests({
      getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
      getString: (k) => (map.has(k) ? map.get(k) : undefined),
      set: (k, v) => map.set(k, v),
      remove: (k) => map.delete(k),
    });
  });

  it('defaults telemetry opt-in to false and refuses to send', async () => {
    expect(getTelemetryOptIn()).toBe(false);
    const fetchFn = jest.fn();
    const svc = new TelemetryService({ fetchFn });
    const res = await svc.sendBenchmark({
      modelId: 'llama-3.2-1b-instruct-q4_k_m',
      quant: 'Q4_K_M',
      platform: 'ios',
      deviceRamMb: 6144,
      tokensPerSec: 18.4,
      ttftMs: 420,
      peakRamMb: 1450,
    });
    expect(res).toEqual({ sent: false, reason: 'opt_out' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('skips telemetry completely on canceled turns even when opted in', async () => {
    setTelemetryOptIn(true);
    const fetchFn = jest.fn();
    const svc = new TelemetryService({ fetchFn });
    const res = await svc.sendBenchmark({
      modelId: 'm1',
      quant: 'Q4_K_M',
      platform: 'ios',
      deviceRamMb: 4096,
      tokensPerSec: 10,
      ttftMs: 500,
      canceled: true,
    });
    expect(res).toEqual({ sent: false, reason: 'canceled' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('sends strictly allowlisted anonymous payload including peak_ram_mb when opted in', async () => {
    setTelemetryOptIn(true);
    const fetchFn = jest.fn(async () => ({ ok: true, status: 202 }));
    const svc = new TelemetryService({
      fetchFn,
      endpointUrl: 'https://api.vedok.app/v1/telemetry/benchmarks',
    });
    const res = await svc.sendBenchmark({
      modelId: 'llama-3.2-1b-instruct-q4_k_m',
      quant: 'Q4_K_M',
      platform: 'android',
      osMajor: '15.0',
      deviceRamMb: 6144,
      tokensPerSec: 21.3,
      ttftMs: 390,
      peakRamMb: 1520,
      contextLength: 4096,
    });
    expect(res).toEqual({ sent: true, status: 202 });
    const body = JSON.parse(fetchFn.mock.calls[0][1].body);
    expect(body).toEqual({
      opt_in: true,
      model_id: 'llama-3.2-1b-instruct-q4_k_m',
      quant: 'Q4_K_M',
      platform: 'android',
      os_major: '15.0',
      device_ram_mb: 6144,
      tokens_per_sec: 21.3,
      ttft_ms: 390,
      peak_ram_mb: 1520,
      context_length: 4096,
    });
  });

  it('omits peak_ram_mb when unavailable and maps/validates backend lowercase error_code', () => {
    const oomPayload = buildBenchmarkPayload({
      modelId: 'm1',
      quant: 'Q4_K_M',
      platform: 'android',
      deviceRamMb: 3072,
      outcome: 'oom',
      errorCode: 'MODEL_OOM',
      appVersion: '1.0.0',
    });
    expect(oomPayload.peak_ram_mb).toBeUndefined();
    expect(oomPayload.tokens_per_sec).toBeUndefined();
    expect(oomPayload.outcome).toBe('oom');
    expect(oomPayload.error_code).toBe('out_of_memory');

    const badCodePayload = buildBenchmarkPayload({
      modelId: 'm1',
      quant: 'Q4_K_M',
      platform: 'android',
      deviceRamMb: 3072,
      outcome: 'load_failed',
      errorCode: 'ARBITRARY_USER_ERROR',
    });
    expect(badCodePayload.error_code).toBeUndefined();

    const exactPayload = buildBenchmarkPayload({
      modelId: 'm1',
      quant: 'Q4_K_M',
      platform: 'android',
      deviceRamMb: 3072,
      outcome: 'corrupt_file',
      errorCode: 'corrupt_gguf',
    });
    expect(exactPayload.error_code).toBe('corrupt_gguf');
  });

  it('times out after timeoutMs and maintains a bounded sent-log ring buffer', async () => {
    setTelemetryOptIn(true);
    const abortFetch = jest.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );
    const svc = new TelemetryService({
      fetchFn: abortFetch,
      timeoutMs: 10,
      sentLogLimit: 2,
    });
    const r1 = await svc.sendBenchmark({
      modelId: 'm1',
      quant: 'Q4_K_M',
      platform: 'ios',
      deviceRamMb: 4096,
      tokensPerSec: 12,
      ttftMs: 400,
    });
    expect(r1).toEqual({ sent: false, reason: 'timeout' });

    svc.fetchFn = jest.fn(async () => ({ ok: true, status: 202 }));
    await svc.sendBenchmark({
      modelId: 'm2',
      quant: 'Q4_K_M',
      platform: 'ios',
      deviceRamMb: 4096,
      tokensPerSec: 14,
      ttftMs: 300,
    });
    await svc.sendBenchmark({
      modelId: 'm3',
      quant: 'Q4_K_M',
      platform: 'ios',
      deviceRamMb: 4096,
      tokensPerSec: 16,
      ttftMs: 250,
    });
    const log = svc.getSentLog();
    expect(log).toHaveLength(2);
    expect(log.map((e) => e.model_id)).toEqual(['m2', 'm3']);
  });

  it('rejects out-of-bounds metrics', () => {
    expect(() =>
      buildBenchmarkPayload({
        modelId: 'm1',
        quant: 'Q4_K_M',
        platform: 'ios',
        deviceRamMb: 100,
        tokensPerSec: 10,
        ttftMs: 100,
      }),
    ).toThrow();
  });
});
