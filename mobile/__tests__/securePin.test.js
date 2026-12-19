import * as SecureStore from 'expo-secure-store';
import {
  clearKidPin,
  hasKidPin,
  MAX_FAILED_ATTEMPTS,
  PIN_STORE_KEY,
  setKidPin,
  verifyKidPin,
} from '../src/utils/securePin';

const mockSecureStore = jest.requireMock('expo-secure-store');

describe('securePin (PBKDF2-SHA256 + lockout)', () => {
  beforeEach(async () => {
    mockSecureStore.__store.clear();
    jest.clearAllMocks();
    await clearKidPin();
  });

  it('hashes PIN with PBKDF2-SHA256 and stores using THIS_DEVICE_ONLY', async () => {
    expect(await hasKidPin()).toBe(false);
    await setKidPin('2580');
    expect(await hasKidPin()).toBe(true);
    const raw = mockSecureStore.__store.get(PIN_STORE_KEY);
    expect(raw).not.toContain('2580');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      PIN_STORE_KEY,
      expect.any(String),
      expect.objectContaining({
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      }),
    );
    expect((await verifyKidPin('2580', 1000)).ok).toBe(true);
  });

  it('locks out after MAX_FAILED_ATTEMPTS and unlocks after timer expires', async () => {
    await setKidPin('1234');
    const baseTime = 1_000_000;
    let last;
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      last = await verifyKidPin('0000', baseTime);
    }
    expect(last.ok).toBe(false);
    expect(last.reason).toBe('locked');
    expect(last.remainingMs).toBeGreaterThan(0);

    // Even correct PIN is rejected while locked.
    const blocked = await verifyKidPin('1234', baseTime + 5000);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('locked');

    // Correct PIN succeeds after lockout expires.
    const unlocked = await verifyKidPin('1234', baseTime + last.remainingMs + 100);
    expect(unlocked.ok).toBe(true);
  });

  it('rejects non-numeric or too-short PINs', async () => {
    await expect(setKidPin('12')).rejects.toThrow(/4 to 8/);
    await expect(setKidPin('abcd')).rejects.toThrow(/4 to 8/);
  });
});
