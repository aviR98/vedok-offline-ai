import { validateApiBaseUrl } from '../src/config/api';
import { setExcludedFromBackup } from '../modules/vedok-file-utils';

describe('FDE-M04 security config and backup exclusion', () => {
  it('enforces https in production and loopback-only http in dev', () => {
    expect(validateApiBaseUrl('https://api.vedok.app/', { isDev: false })).toBe(
      'https://api.vedok.app',
    );
    expect(() => validateApiBaseUrl('http://api.vedok.app', { isDev: false })).toThrow(/https/i);
    expect(() => validateApiBaseUrl('http://localhost:8000', { isDev: false })).toThrow(/https/i);
    expect(validateApiBaseUrl('http://localhost:8000/', { isDev: true })).toBe(
      'http://localhost:8000',
    );
    expect(validateApiBaseUrl('http://127.0.0.1:8000', { isDev: true })).toBe(
      'http://127.0.0.1:8000',
    );
    expect(() => validateApiBaseUrl('http://192.168.1.10:8000', { isDev: true })).toThrow(/https/i);
    expect(() => validateApiBaseUrl('not-a-url', { isDev: true })).toThrow(/invalid/i);
  });

  it('logs warning when backup exclusion native module is unavailable', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const ok = await setExcludedFromBackup('file:///docs/models');
    expect(ok).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      '[vedok-file-utils]',
      expect.objectContaining({ event: 'backup_exclusion_native_unavailable' }),
    );
    warnSpy.mockRestore();
  });
});
