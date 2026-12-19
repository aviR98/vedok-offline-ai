import { EMPTY_TELEMETRY_SUMMARY, FALLBACK_MANIFEST, FALLBACK_PACKS } from './fallbackData';
import { computeManifestFilter } from './ramGuard';
import type {
  ApiResult,
  Platform,
  SignedManifestResponse,
  SignedPacksResponse,
  TelemetrySummaryResponse,
} from './types';

const DEFAULT_API_BASE_URL = 'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 4000;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function getApiBaseUrl(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const allowInsecureLocal = process.env.NEXT_PUBLIC_ALLOW_INSECURE_LOCAL_API === 'true';
  const raw = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim();

  if (isProd) {
    if (!raw) {
      throw new Error(
        'NEXT_PUBLIC_API_BASE_URL must be set to an https:// URL in production builds (set NEXT_PUBLIC_ALLOW_INSECURE_LOCAL_API=true only for local loopback E2E).',
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error(`Invalid NEXT_PUBLIC_API_BASE_URL in production: "${raw}".`);
    }
    if (parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
    if (parsed.protocol === 'http:' && allowInsecureLocal && isLoopbackHost(parsed.hostname)) {
      return parsed.toString().replace(/\/+$/, '');
    }
    throw new Error(
      `NEXT_PUBLIC_API_BASE_URL must use https:// in production builds (got "${parsed.protocol}//${parsed.host}").`,
    );
  }

  const candidate = raw || DEFAULT_API_BASE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fall through to safe local default in non-production environments.
  }
  return DEFAULT_API_BASE_URL;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isValidIsoTimestamp(value: unknown): value is string {
  return isNonEmptyString(value) && Number.isFinite(Date.parse(value));
}

function isValidHttpsUrl(value: unknown): boolean {
  if (!isNonEmptyString(value)) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidSignatureEntry(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.key_id) &&
    value.algorithm === 'Ed25519' &&
    isNonEmptyString(value.signature)
  );
}

function isValidModelEntry(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.family) &&
    isNonEmptyString(value.quant) &&
    isNonEmptyString(value.kv_cache_quant) &&
    isPositiveFiniteNumber(value.context_length) &&
    isPositiveFiniteNumber(value.size_bytes) &&
    isPositiveFiniteNumber(value.estimated_ram_mb) &&
    typeof value.sha256 === 'string' &&
    SHA256_HEX_RE.test(value.sha256) &&
    isValidHttpsUrl(value.download_url) &&
    Array.isArray(value.platforms) &&
    value.platforms.length > 0 &&
    value.platforms.every((p) => p === 'ios' || p === 'android') &&
    isNonEmptyString(value.license) &&
    isNonEmptyString(value.min_app_version)
  );
}

function isValidPackEntry(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.summary) &&
    isNonEmptyString(value.category) &&
    isNonEmptyString(value.recommended_model_id) &&
    isPositiveFiniteNumber(value.size_bytes) &&
    typeof value.sha256 === 'string' &&
    SHA256_HEX_RE.test(value.sha256) &&
    isValidHttpsUrl(value.download_url) &&
    Array.isArray(value.platforms) &&
    value.platforms.length > 0 &&
    value.platforms.every((p) => p === 'ios' || p === 'android') &&
    isNonEmptyString(value.license)
  );
}

function isValidSignedEnvelopeHeader(value: Record<string, unknown>): boolean {
  if (
    value.schema_version !== '1' ||
    value.algorithm !== 'Ed25519' ||
    value.canonicalization !== 'RFC8785'
  ) {
    return false;
  }
  if (!isNonEmptyString(value.key_id) || !isNonEmptyString(value.signature)) return false;
  if (value.signatures !== undefined && value.signatures !== null) {
    if (
      !Array.isArray(value.signatures) ||
      value.signatures.length === 0 ||
      !value.signatures.every(isValidSignatureEntry)
    ) {
      return false;
    }
  }
  return true;
}

function isValidManifestResponse(value: unknown): value is SignedManifestResponse {
  if (!isRecord(value) || !isValidSignedEnvelopeHeader(value)) return false;
  if (!isRecord(value.payload)) return false;
  if (!isNonEmptyString(value.payload.manifest_version)) return false;
  if (!isValidIsoTimestamp(value.payload.issued_at)) return false;
  if (!isValidIsoTimestamp(value.payload.expires_at)) return false;
  if (Date.parse(value.payload.expires_at) <= Date.now()) return false;
  return (
    Array.isArray(value.payload.models) &&
    value.payload.models.length > 0 &&
    value.payload.models.every(isValidModelEntry)
  );
}

function isValidPacksResponse(value: unknown): value is SignedPacksResponse {
  if (!isRecord(value) || !isValidSignedEnvelopeHeader(value)) return false;
  if (!isRecord(value.payload)) return false;
  if (!isNonEmptyString(value.payload.packs_version)) return false;
  if (!isValidIsoTimestamp(value.payload.issued_at)) return false;
  if (!isValidIsoTimestamp(value.payload.expires_at)) return false;
  if (Date.parse(value.payload.expires_at) <= Date.now()) return false;
  return (
    Array.isArray(value.payload.packs) &&
    value.payload.packs.length > 0 &&
    value.payload.packs.every(isValidPackEntry)
  );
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

export interface PacksQuery {
  platform?: Platform;
  category?: string;
  signal?: AbortSignal;
}

export async function fetchPacks(query: PacksQuery = {}): Promise<ApiResult<SignedPacksResponse>> {
  const params = new URLSearchParams();
  if (query.platform) {
    params.set('platform', query.platform);
  }
  if (query.category) {
    params.set('category', query.category);
  }

  const qs = params.toString();
  const url = `${getApiBaseUrl()}/v1/packs${qs ? `?${qs}` : ''}`;

  try {
    const payload = await fetchJsonWithTimeout(url, query.signal);
    if (!isValidPacksResponse(payload)) {
      throw new Error('Invalid packs payload');
    }
    return { data: payload, source: 'live', error: null };
  } catch (err) {
    if (query.signal?.aborted) {
      throw err;
    }
    const matching = FALLBACK_PACKS.payload.packs.filter(
      (p) =>
        (!query.platform || p.platforms.includes(query.platform)) &&
        (!query.category || p.category === query.category),
    );
    const message = err instanceof Error ? err.message : 'Network unavailable';
    return {
      data: {
        ...FALLBACK_PACKS,
        filter:
          query.platform || query.category
            ? {
                platform: query.platform ?? null,
                category: query.category ?? null,
                matching_pack_ids: matching.map((p) => p.id),
              }
            : null,
      },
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
