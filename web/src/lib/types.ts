export type Platform = 'ios' | 'android';
export type RamStatus = 'ok' | 'warn' | 'block';
export type RamBucket = '<4GB' | '4-6GB' | '6-8GB' | '8-12GB' | '12GB+';

export interface ModelEntry {
  id: string;
  name: string;
  family: string;
  quant: string;
  kv_cache_quant: string;
  context_length: number;
  size_bytes: number;
  estimated_ram_mb: number;
  sha256: string;
  download_url: string;
  platforms: Platform[];
  license: string;
  min_app_version: string;
}

export interface ManifestPayload {
  manifest_version: string;
  issued_at: string;
  expires_at: string;
  models: ModelEntry[];
}

export interface ManifestFilter {
  ram_mb: number | null;
  platform: Platform | null;
  compatible_model_ids: string[];
  warn_model_ids: string[];
  blocked_model_ids: string[];
  recommended_model_id: string | null;
}

export interface SignatureEntry {
  key_id: string;
  algorithm: 'Ed25519';
  signature: string;
}

export interface SignedManifestResponse {
  schema_version: '1';
  key_id: string;
  algorithm: 'Ed25519';
  canonicalization: 'RFC8785';
  signature: string;
  signatures?: SignatureEntry[] | null;
  payload: ManifestPayload;
  filter: ManifestFilter | null;
}

export interface PackEntry {
  id: string;
  title: string;
  summary: string;
  category: string;
  recommended_model_id: string;
  size_bytes: number;
  sha256: string;
  download_url: string;
  platforms: Platform[];
  license: string;
}

export interface PacksPayload {
  packs_version: string;
  issued_at: string;
  expires_at: string;
  packs: PackEntry[];
}

export interface TelemetryBucketSummary {
  model_id: string;
  quant: string;
  platform: Platform;
  ram_bucket: RamBucket;
  sample_count: number;
  median_tokens_per_sec: number;
  p25_tokens_per_sec: number;
  p75_tokens_per_sec: number;
  median_ttft_ms: number;
  median_peak_ram_mb: number | null;
}

export interface TelemetrySummaryResponse {
  schema_version: '1';
  generated_at: string;
  min_bucket_samples: number;
  persistence: string;
  total_samples: number;
  buckets: TelemetryBucketSummary[];
}

export interface ApiResult<T> {
  data: T;
  source: 'live' | 'fallback';
  error: string | null;
}
