import Constants from 'expo-constants';

const DEFAULT_API_BASE_URL = 'https://api.vedok.app';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function defaultIsDev() {
  return typeof __DEV__ !== 'undefined' ? Boolean(__DEV__) : process.env.NODE_ENV !== 'production';
}

export function validateApiBaseUrl(rawUrl, { isDev = defaultIsDev() } = {}) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    throw new Error('API base URL must be a non-empty string.');
  }
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid API base URL format.');
  }
  if (!parsed.hostname) {
    throw new Error('API base URL must include a hostname.');
  }
  if (parsed.protocol === 'https:') {
    return trimmed;
  }
  if (parsed.protocol === 'http:' && isDev && LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
    return trimmed;
  }
  throw new Error('Insecure API base URL rejected: only https:// URLs are permitted.');
}

export function getApiBaseUrl() {
  const configured =
    Constants?.expoConfig?.extra?.apiBaseUrl ||
    (typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_BASE_URL : null) ||
    DEFAULT_API_BASE_URL;
  return validateApiBaseUrl(String(configured));
}

export function buildApiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}

export const API_ENDPOINTS = Object.freeze({
  manifest: '/v1/models/manifest',
  packs: '/v1/packs',
  telemetryBenchmarks: '/v1/telemetry/benchmarks',
  telemetrySummary: '/v1/telemetry/summary',
  issueReport: '/v1/issues/report',
});
