import {
  checkDeviceGuard,
  DEFAULT_DEVICE_RAM_MB,
  DISK_BUFFER_BYTES,
  evaluateDiskGuard,
  evaluateRamGuard,
  getDeviceRamMb,
  recommendOnboardingTiers,
} from '../src/utils/deviceGuard';

describe('deviceGuard', () => {
  it('allows RAM usage strictly below 50%', () => {
    expect(evaluateRamGuard(1999, 4000).status).toBe('allow');
  });

  it('warns at 50% up to <60% RAM usage', () => {
    expect(evaluateRamGuard(2000, 4000).status).toBe('warn');
    expect(evaluateRamGuard(2399, 4000).status).toBe('warn');
  });

  it('blocks at >=60% RAM usage', () => {
    expect(evaluateRamGuard(2400, 4000).status).toBe('block');
    expect(evaluateRamGuard(3200, 4000).status).toBe('block');
  });

  it('requires disk >= 1.25 * size + 256MB', () => {
    const size = 1000;
    const exactRequired = 1250 + DISK_BUFFER_BYTES;
    expect(evaluateDiskGuard(size, exactRequired - 1).allowed).toBe(false);
    expect(evaluateDiskGuard(size, exactRequired).allowed).toBe(true);
  });

  it('skips RAM limit for Life Packs while still checking disk', () => {
    const res = checkDeviceGuard({
      estimatedRamMb: 99999,
      deviceRamMb: 2048,
      sizeBytes: 1024,
      freeDiskBytes: DISK_BUFFER_BYTES + 2048,
      isPack: true,
    });
    expect(res.status).toBe('allow');
  });

  it('recommends Fast & Light and Smart & Detailed within RAM guard', () => {
    const models = [
      { id: 'm1', estimated_ram_mb: 1400 },
      { id: 'm2', estimated_ram_mb: 1900 },
      { id: 'm3', estimated_ram_mb: 3200 },
    ];
    const recs = recommendOnboardingTiers(models, 4096);
    expect(recs.fast.id).toBe('m1');
    expect(recs.smart.id).toBe('m2');
  });

  it('falls back to conservative 2048 MB with warning when device RAM is unknown', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(DEFAULT_DEVICE_RAM_MB).toBe(2048);
    expect(getDeviceRamMb({})).toBe(2048);
    expect(getDeviceRamMb({ totalMemory: 0 })).toBe(2048);
    expect(warnSpy).toHaveBeenCalledTimes(2);
    warnSpy.mockRestore();
  });
});
