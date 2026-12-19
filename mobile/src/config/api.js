import Constants from 'expo-constants';

const DEFAULT_API_BASE_URL = 'https://api.vedok.app';

export function getApiBaseUrl() {
  const configured =
    Constants?.expoConfig?.extra?.apiBaseUrl ||
    (typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_BASE_URL : null) ||
    DEFAULT_API_BASE_URL;
  return String(configured).replace(/\/+$/, '');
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
});
