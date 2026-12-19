import { createMMKV } from 'react-native-mmkv';

export const MMKV_STORAGE_ID = 'vedok-prefs';

export const PREF_KEYS = Object.freeze({
  TELEMETRY_OPT_IN: 'telemetry_opt_in',
  ACTIVE_PROFILE_ID: 'active_profile_id',
  THEME_PREFERENCE: 'theme_preference',
  FIRST_AID_DISCLAIMER_ACK: 'first_aid_disclaimer_ack',
  ONBOARDING_SKIPPED: 'onboarding_skipped',
  ACTIVE_MODEL_ID: 'active_model_id',
  CACHED_MANIFEST_JSON: 'cached_manifest_json',
  CACHED_PACKS_JSON: 'cached_packs_json',
});

let sharedInstance = null;

export function getPrefsStorage() {
  if (!sharedInstance) {
    sharedInstance = createMMKV({ id: MMKV_STORAGE_ID });
  }
  return sharedInstance;
}

export function setPrefsStorageForTests(instance) {
  sharedInstance = instance;
}

export function getTelemetryOptIn() {
  return Boolean(getPrefsStorage().getBoolean(PREF_KEYS.TELEMETRY_OPT_IN) ?? false);
}

export function setTelemetryOptIn(enabled) {
  getPrefsStorage().set(PREF_KEYS.TELEMETRY_OPT_IN, Boolean(enabled));
}

export function getActiveProfileId() {
  return getPrefsStorage().getString(PREF_KEYS.ACTIVE_PROFILE_ID) || 'standard';
}

export function setActiveProfileId(profileId) {
  getPrefsStorage().set(PREF_KEYS.ACTIVE_PROFILE_ID, String(profileId));
}

export function getThemePreference() {
  return getPrefsStorage().getString(PREF_KEYS.THEME_PREFERENCE) || 'system';
}

export function setThemePreference(pref) {
  getPrefsStorage().set(PREF_KEYS.THEME_PREFERENCE, String(pref));
}

export function hasAcknowledgedFirstAidDisclaimer() {
  return Boolean(getPrefsStorage().getBoolean(PREF_KEYS.FIRST_AID_DISCLAIMER_ACK) ?? false);
}

export function acknowledgeFirstAidDisclaimer() {
  getPrefsStorage().set(PREF_KEYS.FIRST_AID_DISCLAIMER_ACK, true);
}

export function getActiveModelId() {
  return getPrefsStorage().getString(PREF_KEYS.ACTIVE_MODEL_ID) || null;
}

export function setActiveModelId(modelId) {
  const storage = getPrefsStorage();
  if (!modelId) {
    storage.remove(PREF_KEYS.ACTIVE_MODEL_ID);
    return;
  }
  storage.set(PREF_KEYS.ACTIVE_MODEL_ID, String(modelId));
}

export function getCachedEnvelope(key) {
  const raw = getPrefsStorage().getString(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setCachedEnvelope(key, envelope) {
  getPrefsStorage().set(key, JSON.stringify(envelope));
}

export function resetAllPrefs() {
  const storage = getPrefsStorage();
  Object.values(PREF_KEYS).forEach((k) => storage.remove(k));
}
