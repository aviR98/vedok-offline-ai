import { EMPTY_TELEMETRY_SUMMARY, FALLBACK_MANIFEST } from './fallbackData';
import { computeManifestFilter } from './ramGuard';
import type { ApiResult, Platform, SignedManifestResponse, TelemetrySummaryResponse } from './types';

const DEFAULT_API_BASE_URL = 'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 4000;

export function getApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fall through to safe local default.
  }
  return DEFAULT_API_BASE_URL;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidManifestResponse(value: unknown): value is SignedManifestResponse {
  if (!isRecord(value)) return false;
  if (value.schema_version !== '1' || value.algorithm !== 'Ed25519') return false;
  if (!isRecord(value.payload)) return false;
  return Array.isArray(value.payload.models) && value.payload.models.length > 0;
}

function isValidTelemetrySummary(value: unknown): value is TelemetrySummaryResponse {
  if (!isRecord(value)) return false;
  if (value.schema_version !== '1') return false;
  if (typeof value.min_bucket_samples !== 'number') return false;
  if (typeof value.total_samples !== 'number') return false;
  return Array.isArray(value.buckets);
}

async function fetchJsonWithTimeout(url: string, externalSignal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface ManifestQuery {
  ramMb?: number;
  platform?: Platform;
  signal?: AbortSignal;
}

export async function fetchModelManifest(
  query: ManifestQuery = {},
): Promise<ApiResult<SignedManifestResponse>> {
  const params = new URLSearchParams();
  if (query.ramMb !== undefined && Number.isFinite(query.ramMb)) {
    params.set('ram_mb', String(Math.round(query.ramMb)));
  }
  if (query.platform) {
    params.set('platform', query.platform);
  }

  const qs = params.toString();
  const url = `${getApiBaseUrl()}/v1/models/manifest${qs ? `?${qs}` : ''}`;

  try {
    const payload = await fetchJsonWithTimeout(url, query.signal);
    if (!isValidManifestResponse(payload)) {
      throw new Error('Invalid manifest payload');
    }
    return { data: payload, source: 'live', error: null };
  } catch (err) {
    if (query.signal?.aborted) {
      throw err;
    }
    const fallbackFilter =
      query.ramMb !== undefined
        ? computeManifestFilter(FALLBACK_MANIFEST.payload.models, query.ramMb, query.platform)
        : null;
    const message = err instanceof Error ? err.message : 'Network unavailable';
    return {
      data: { ...FALLBACK_MANIFEST, filter: fallbackFilter },
      source: 'fallback',
      error: message,
    };
  }
}

export interface TelemetryQuery {
  platform?: Platform;
  modelId?: string;
  signal?: AbortSignal;
}

export async function fetchTelemetrySummary(
  query: TelemetryQuery = {},
): Promise<ApiResult<TelemetrySummaryResponse>> {
  const params = new URLSearchParams();
  if (query.platform) {
    params.set('platform', query.platform);
  }
  if (query.modelId) {
    params.set('model_id', query.modelId);
  }

  const qs = params.toString();
  const url = `${getApiBaseUrl()}/v1/telemetry/summary${qs ? `?${qs}` : ''}`;

  try {
    const payload = await fetchJsonWithTimeout(url, query.signal);
    if (!isValidTelemetrySummary(payload)) {
      throw new Error('Invalid telemetry payload');
    }
    return { data: payload, source: 'live', error: null };
  } catch (err) {
    if (query.signal?.aborted) {
      throw err;
    }
    const message = err instanceof Error ? err.message : 'Network unavailable';
    return {
      data: EMPTY_TELEMETRY_SUMMARY,
      source: 'fallback',
      error: message,
    };
  }
}
