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
  FONT_SCALE_OVERRIDE: 'font_scale_override',
  HIGH_CONTRAST_PREF: 'high_contrast_pref',
  APP_LOCK_ENABLED: 'app_lock_enabled',
  ACTIVE_PERSONA_ID: 'active_persona_id',
  MEMORY_ENABLED: 'memory_enabled',
  LAST_BACKUP_AT: 'last_backup_at',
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

export function getFontScaleOverride() {
  const raw = getPrefsStorage().getString(PREF_KEYS.FONT_SCALE_OVERRIDE);
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(1.6, Math.max(0.9, Math.round(parsed * 100) / 100));
}

export function setFontScaleOverride(scale) {
  const storage = getPrefsStorage();
  if (scale === null || scale === undefined) {
    storage.remove(PREF_KEYS.FONT_SCALE_OVERRIDE);
    return;
  }
  const num = Number(scale);
  if (!Number.isFinite(num)) {
    storage.remove(PREF_KEYS.FONT_SCALE_OVERRIDE);
    return;
  }
  const clamped = Math.min(1.6, Math.max(0.9, Math.round(num * 100) / 100));
  storage.set(PREF_KEYS.FONT_SCALE_OVERRIDE, String(clamped));
}

export function getHighContrastPref() {
  return Boolean(getPrefsStorage().getBoolean(PREF_KEYS.HIGH_CONTRAST_PREF) ?? false);
}

export function setHighContrastPref(enabled) {
  getPrefsStorage().set(PREF_KEYS.HIGH_CONTRAST_PREF, Boolean(enabled));
}

export function getAppLockEnabled() {
  return Boolean(getPrefsStorage().getBoolean(PREF_KEYS.APP_LOCK_ENABLED) ?? false);
}

export function setAppLockEnabled(enabled) {
  getPrefsStorage().set(PREF_KEYS.APP_LOCK_ENABLED, Boolean(enabled));
}

export function getActivePersonaId() {
  return getPrefsStorage().getString(PREF_KEYS.ACTIVE_PERSONA_ID) || null;
}

export function setActivePersonaId(personaId) {
  const storage = getPrefsStorage();
  if (!personaId) {
    storage.remove(PREF_KEYS.ACTIVE_PERSONA_ID);
    return;
  }
  storage.set(PREF_KEYS.ACTIVE_PERSONA_ID, String(personaId));
}

export function getMemoryEnabled() {
  return Boolean(getPrefsStorage().getBoolean(PREF_KEYS.MEMORY_ENABLED) ?? true);
}

export function setMemoryEnabled(enabled) {
  getPrefsStorage().set(PREF_KEYS.MEMORY_ENABLED, Boolean(enabled));
}

export function getLastBackupAt() {
  const raw = getPrefsStorage().getString(PREF_KEYS.LAST_BACKUP_AT);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function setLastBackupAt(ts) {
  const storage = getPrefsStorage();
  if (!ts) {
    storage.remove(PREF_KEYS.LAST_BACKUP_AT);
    return;
  }
  storage.set(PREF_KEYS.LAST_BACKUP_AT, String(Math.round(Number(ts))));
}

export function resetAllPrefs() {
  const storage = getPrefsStorage();
  Object.values(PREF_KEYS).forEach((k) => storage.remove(k));
}
