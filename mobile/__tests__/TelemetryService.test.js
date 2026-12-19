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

  it('sends strictly allowlisted anonymous payload including peak_ram_mb when opted in', async () => {
    setTelemetryOptIn(true);
    const fetchFn = jest.fn(async () => ({ ok: true, status: 202 }));
    const svc = new TelemetryService({ fetchFn, endpointUrl: 'https://api.vedok.app/v1/telemetry/benchmarks' });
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
