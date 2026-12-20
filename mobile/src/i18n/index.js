import { useCallback, useEffect, useState } from 'react';

import { getPrefsStorage } from '../storage/mmkv';
import ar from './locales/ar';
import bn from './locales/bn';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import hi from './locales/hi';
import kn from './locales/kn';
import mr from './locales/mr';
import sw from './locales/sw';
import ta from './locales/ta';
import te from './locales/te';

export const LANGUAGE_PREF_KEY = 'app_language';
export const DEFAULT_LANGUAGE = 'en';

export const LANGUAGES = Object.freeze([
  Object.freeze({
    code: 'en',
    name: 'English',
    nativeName: 'English',
    label: 'English',
    isRtl: false,
  }),
  Object.freeze({
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    label: 'हिन्दी · Hindi',
    isRtl: false,
  }),
  Object.freeze({
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    label: 'বাংলা · Bengali',
    isRtl: false,
  }),
  Object.freeze({
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    label: 'தமிழ் · Tamil',
    isRtl: false,
  }),
  Object.freeze({
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    label: 'मराठी · Marathi',
    isRtl: false,
  }),
  Object.freeze({
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    label: 'తెలుగు · Telugu',
    isRtl: false,
  }),
  Object.freeze({
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    label: 'ಕನ್ನಡ · Kannada',
    isRtl: false,
  }),
  Object.freeze({
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    label: 'Español · Spanish',
    isRtl: false,
  }),
  Object.freeze({
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    label: 'Français · French',
    isRtl: false,
  }),
  Object.freeze({
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    label: 'العربية · Arabic',
    isRtl: true,
  }),
  Object.freeze({
    code: 'sw',
    name: 'Swahili',
    nativeName: 'Kiswahili',
    label: 'Kiswahili · Swahili',
    isRtl: false,
  }),
]);

export const LOCALES = Object.freeze({
  en,
  hi,
  bn,
  ta,
  mr,
  te,
  kn,
  es,
  fr,
  ar,
  sw,
});

const LANGUAGE_MAP = Object.freeze(
  LANGUAGES.reduce((acc, item) => {
    acc[item.code] = item;
    return acc;
  }, {}),
);

const listeners = new Set();
let fallbackLanguage = DEFAULT_LANGUAGE;

function normalizeCode(code) {
  if (typeof code !== 'string') return null;
  const trimmed = code.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(LOCALES, trimmed) ? trimmed : null;
}

function getNestedValue(obj, key) {
  if (!obj || typeof key !== 'string' || !key) return undefined;
  if (Object.prototype.hasOwnProperty.call(obj, key) && typeof obj[key] === 'string') {
    return obj[key];
  }
  const parts = key.split('.');
  let current = obj;
  for (let i = 0; i < parts.length; i += 1) {
    if (!current || typeof current !== 'object') {
      current = undefined;
      break;
    }
    current = current[parts[i]];
  }
  if (typeof current === 'string') {
    return current;
  }
  if (parts.length === 1 && obj.onboarding && typeof obj.onboarding[key] === 'string') {
    return obj.onboarding[key];
  }
  return undefined;
}

function interpolate(template, params) {
  if (!params || typeof params !== 'object') return template;
  return template.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (match, k1, k2) => {
    const paramKey = k1 || k2;
    const val = params[paramKey];
    return val !== undefined && val !== null ? String(val) : match;
  });
}

export function getLanguageMeta(code) {
  const normalized = normalizeCode(code) || DEFAULT_LANGUAGE;
  return LANGUAGE_MAP[normalized] || LANGUAGE_MAP[DEFAULT_LANGUAGE];
}

export function isRtlLanguage(code) {
  return getLanguageMeta(code).isRtl;
}

export function getLanguage() {
  try {
    const stored = getPrefsStorage()?.getString?.(LANGUAGE_PREF_KEY);
    const normalized = normalizeCode(stored);
    if (normalized) {
      fallbackLanguage = normalized;
      return normalized;
    }
    if (stored === undefined || stored === null || stored === '') {
      fallbackLanguage = DEFAULT_LANGUAGE;
      return DEFAULT_LANGUAGE;
    }
  } catch {
    // Fallback to in-memory selection when MMKV is unavailable.
  }
  return fallbackLanguage;
}

export function setLanguage(code) {
  const normalized = normalizeCode(code);
  if (!normalized) {
    return getLanguage();
  }
  fallbackLanguage = normalized;
  try {
    getPrefsStorage()?.set?.(LANGUAGE_PREF_KEY, normalized);
  } catch {
    // Keep in-memory state if storage is temporarily unavailable.
  }
  listeners.forEach((listener) => {
    try {
      listener(normalized);
    } catch {
      // Do not break remaining subscribers on listener errors.
    }
  });
  return normalized;
}

export function t(key, params = {}, langOverride = null) {
  const lang = normalizeCode(langOverride) || getLanguage();
  const localized = getNestedValue(LOCALES[lang], key);
  const template = localized !== undefined ? localized : getNestedValue(LOCALES.en, key);
  if (typeof template !== 'string') {
    return typeof key === 'string' ? key : '';
  }
  return interpolate(template, params);
}

export function useTranslation() {
  const [language, setLangState] = useState(() => getLanguage());

  useEffect(() => {
    const syncLatest = () => {
      setLangState(getLanguage());
    };
    syncLatest();
    const onChange = (nextCode) => {
      setLangState(nextCode);
    };
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const translate = useCallback((key, params) => t(key, params, language), [language]);
  const currentMeta = getLanguageMeta(language);

  return {
    t: translate,
    language,
    setLanguage,
    isRtl: currentMeta.isRtl,
    currentLanguageMeta: currentMeta,
    languages: LANGUAGES,
  };
}
