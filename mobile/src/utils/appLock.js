import * as LocalAuthentication from 'expo-local-authentication';

export async function getBiometricAvailability() {
  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return {
      available: Boolean(hasHardware && isEnrolled),
      hasHardware: Boolean(hasHardware),
      isEnrolled: Boolean(isEnrolled),
      types: Array.isArray(types) ? types : [],
    };
  } catch (err) {
    return {
      available: false,
      hasHardware: false,
      isEnrolled: false,
      types: [],
      error: err?.message || 'Biometric check unavailable.',
    };
  }
}

export async function promptAppUnlock({ promptMessage = 'Unlock Vedok Offline AI' } = {}) {
  try {
    const availability = await getBiometricAvailability();
    if (!availability.available) {
      return { ok: false, reason: 'unavailable' };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: 'Use Passcode',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
    });
    if (result?.success) {
      return { ok: true, reason: null };
    }
    return { ok: false, reason: result?.error || 'canceled' };
  } catch (err) {
    return { ok: false, reason: err?.message || 'error' };
  }
}
