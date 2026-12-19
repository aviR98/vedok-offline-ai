export type Platform = 'ios' | 'android';
export type RamStatus = 'ok' | 'warn' | 'block';
export type RamBucket = '<4GB' | '4-6GB' | '6-8GB' | '8-12GB' | '12GB+';
export type LifecycleStatus = 'active' | 'deprecated' | 'revoked';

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
  status?: LifecycleStatus;
  deprecated_at?: string | null;
  replaced_by?: string | null;
  deprecation_reason?: string | null;
  description?: string | null;
  languages?: string[];
  tags?: string[];
  prompt_format?: string | null;
  stop_tokens?: string[];
  license_url?: string | null;
  source_repo?: string | null;
  min_os_version?: string | null;
  disk_footprint_mb?: number | null;
}

export interface ManifestPayload {
  manifest_version: string;
  issued_at: string;
  expires_at: string;
  models: ModelEntry[];
  min_supported_app_version?: string | null;
  latest_app_version?: string | null;
  force_update_url?: string | null;
  revoked_model_ids?: string[];
}

export interface ManifestFilter {
  ram_mb: number | null;
  platform: Platform | null;
  app_version?: string | null;
  compatible_model_ids: string[];
  warn_model_ids: string[];
  blocked_model_ids: string[];
  revoked_model_ids?: string[];
  deprecated_model_ids?: string[];
  incompatible_app_version_model_ids?: string[];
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

export interface PackPreviewEntry {
  title: string;
  snippet: string;
  topic?: string | null;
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
  min_app_version?: string;
  status?: LifecycleStatus;
  deprecated_at?: string | null;
  replaced_by?: string | null;
  deprecation_reason?: string | null;
  version?: string | null;
  updated_at?: string | null;
  entry_count?: number | null;
  languages?: string[];
  topics?: string[];
  source_url?: string | null;
  preview_entries?: PackPreviewEntry[];
}

export interface PackPreviewResponse {
  schema_version: '1';
  id: string;
  title: string;
  summary: string;
  category: string;
  license: string;
  size_bytes: number;
  recommended_model_id: string;
  min_app_version: string;
  status: LifecycleStatus;
  version: string | null;
  updated_at: string | null;
  entry_count: number | null;
  languages: string[];
  topics: string[];
  source_url: string | null;
  preview_entries: PackPreviewEntry[];
}

export interface PacksPayload {
  packs_version: string;
  issued_at: string;
  expires_at: string;
  packs: PackEntry[];
  revoked_pack_ids?: string[];
}

export interface PacksFilter {
  platform: Platform | null;
  category: string | null;
  app_version?: string | null;
  matching_pack_ids: string[];
  revoked_pack_ids?: string[];
  deprecated_pack_ids?: string[];
  incompatible_app_version_pack_ids?: string[];
}

export interface SignedPacksResponse {
  schema_version: '1';
  key_id: string;
  algorithm: 'Ed25519';
  canonicalization: 'RFC8785';
  signature: string;
  signatures?: SignatureEntry[] | null;
  payload: PacksPayload;
  filter?: PacksFilter | null;
}

export interface AppVersionResponse {
  schema_version: '1';
  min_supported_app_version: string;
  latest_app_version: string;
  force_update_url: string | null;
  manifest_version: string;
  manifest_expires_at: string;
  packs_version: string;
  packs_expires_at: string;
  key_ids: string[];
}

export interface TelemetryBucketSummary {
  model_id: string;
  quant: string;
  platform: Platform;
  ram_bucket: RamBucket;
  sample_count: number;
  median_tokens_per_sec: number | null;
  p25_tokens_per_sec: number | null;
  p75_tokens_per_sec: number | null;
  median_ttft_ms: number | null;
  p75_ttft_ms: number | null;
  median_peak_ram_mb: number | null;
  p95_peak_ram_mb: number | null;
  oom_rate: number;
  failure_rate: number;
  trimmed_mean_tokens_per_sec?: number | null;
  mad_filtered_median_tokens_per_sec?: number | null;
  trimmed_mean_ttft_ms?: number | null;
  mad_filtered_median_ttft_ms?: number | null;
  outlier_count?: number;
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
