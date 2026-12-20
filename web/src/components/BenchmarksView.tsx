'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { Activity, CloudOff, Database, RotateCw, ShieldCheck } from 'lucide-react';
import { CatalogSourcesPanel } from '@/components/CatalogSourcesPanel';
import { fetchModelManifest, fetchTelemetrySummary } from '@/lib/api';
import { EMPTY_TELEMETRY_SUMMARY, FALLBACK_MANIFEST } from '@/lib/fallbackData';
import { formatBytes } from '@/lib/ramGuard';
import type { Platform, SignedManifestResponse, TelemetrySummaryResponse } from '@/lib/types';

const TelemetryCharts = dynamic(
  () => import('./TelemetryCharts').then((mod) => mod.TelemetryCharts),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-xl border border-border bg-surface text-sm text-ink-muted">
        Loading benchmark charts&hellip;
      </div>
    ),
  },
);

const MIN_DISPLAY_SAMPLES = 5;
const SUMMARY_TABLE_ID = 'telemetry-summary-table';

function formatPersistenceLabel(persistence: string): string {
  switch (persistence) {
    case 'ephemeral-memory':
      return 'In-memory (resets on server restart)';
    case 'redis':
      return 'Redis (rolling retention window)';
    case 'postgres':
      return 'Database (rolling retention window)';
    default:
      return 'Rolling retention window';
  }
}

export function BenchmarksView() {
  const [platform, setPlatform] = useState<'all' | Platform>('all');
  const [modelId, setModelId] = useState<string>('all');
  const [manifest, setManifest] = useState<SignedManifestResponse>(FALLBACK_MANIFEST);
  const [manifestSource, setManifestSource] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySummaryResponse>(EMPTY_TELEMETRY_SUMMARY);
  const [telemetrySource, setTelemetrySource] = useState<'loading' | 'live' | 'fallback'>(
    'loading',
  );
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const queryPlatform = platform === 'all' ? undefined : platform;
  const queryModelId = modelId === 'all' ? undefined : modelId;

  const handleRetry = useCallback(() => {
    setManifestSource('loading');
    setManifestError(null);
    setTelemetrySource('loading');
    setTelemetryError(null);
    setRetryToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadManifest() {
      const result = await fetchModelManifest({ signal: controller.signal });
      if (!active) return;
      setManifest(result.data);
      setManifestSource(result.source);
      setManifestError(result.error);
    }

    loadManifest().catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [retryToken]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadTelemetry() {
      const result = await fetchTelemetrySummary({
        platform: queryPlatform,
        modelId: queryModelId,
        signal: controller.signal,
      });
      if (!active) return;
      setTelemetry(result.data);
      setTelemetrySource(result.source);
      setTelemetryError(result.error);
    }

    loadTelemetry().catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [queryPlatform, queryModelId, retryToken]);

  const minThreshold = Math.max(MIN_DISPLAY_SAMPLES, telemetry.min_bucket_samples);
  const eligibleBuckets = telemetry.buckets.filter((b) => b.sample_count >= minThreshold);
  const hasChartData = eligibleBuckets.length > 0;
  const isTelemetryLive = telemetrySource === 'live';

  return (
    <div className="space-y-12">
      <section aria-labelledby="registry-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Database className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Signed model registry</span>
            </div>
            <h2
              id="registry-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-ink"
            >
              Verified Model Specs
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Manifest v{manifest.payload.manifest_version} &middot; {manifest.algorithm} +{' '}
              {manifest.canonicalization} ({manifest.key_id}) &middot; Expires{' '}
              <time dateTime={manifest.payload.expires_at}>
                {manifest.payload.expires_at.slice(0, 10)}
              </time>
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-surface px-3 py-1 text-xs font-normal text-ink-muted"
            role="status"
            aria-live="polite"
          >
            {manifestSource === 'live' ? (
              <>
                <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.75} aria-hidden="true" />
                Live signed catalog
              </>
            ) : manifestSource === 'loading' ? (
              <>
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-ink-muted"
                  aria-hidden="true"
                />
                Checking signed catalog&hellip;
              </>
            ) : (
              <>
                <CloudOff className="h-4 w-4 text-warn" strokeWidth={1.75} aria-hidden="true" />
                Unverified static snapshot (API offline)
              </>
            )}
          </span>
        </div>

        {manifestSource === 'fallback' && (
          <div
            data-testid="manifest-offline-banner"
            className="mt-4 flex flex-col gap-3 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-xs text-ink sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <CloudOff
                className="mt-0.5 h-4 w-4 shrink-0 text-warn"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p>
                Showing unverified static fallback model specs
                {manifestError ? ` (${manifestError})` : ''}. Live signatures cannot be confirmed
                until the API reconnects.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RotateCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Retry manifest
            </button>
          </div>
        )}

        <div className="mt-5 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="min-w-full divide-y divide-border text-left text-sm">
            <thead className="bg-sunken text-xs font-semibold text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Model
                </th>
                <th scope="col" className="px-4 py-3">
                  Quant / KV
                </th>
                <th scope="col" className="px-4 py-3">
                  Context
                </th>
                <th scope="col" className="px-4 py-3">
                  File Size
                </th>
                <th scope="col" className="px-4 py-3">
                  Est. RAM
                </th>
                <th scope="col" className="px-4 py-3">
                  Platforms
                </th>
                <th scope="col" className="px-4 py-3">
                  Min App
                </th>
                <th scope="col" className="px-4 py-3">
                  SHA-256
                </th>
                <th scope="col" className="px-4 py-3">
                  License
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {manifest.payload.models.map((model) => (
                <tr key={model.id} className="hover:bg-bg/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{model.name}</div>
                    <div className="font-mono text-xs text-ink-muted">{model.id}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {model.quant} / {model.kv_cache_quant}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {model.context_length.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {formatBytes(model.size_bytes)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                    {model.estimated_ram_mb} MB
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-ink-muted">
                    {model.platforms.join(', ')}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                    v{model.min_app_version}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted" title={model.sha256}>
                    {model.sha256.slice(0, 12)}&hellip;
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{model.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CatalogSourcesPanel manifest={manifest} source={manifestSource} error={manifestError} />

      <section aria-labelledby="telemetry-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Activity className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Opt-in anonymous diagnostics</span>
            </div>
            <h2
              id="telemetry-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-ink"
            >
              Aggregated Device Performance
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Buckets are suppressed below {minThreshold} opt-in reports to preserve k-anonymity.
              Storage mode: {formatPersistenceLabel(telemetry.persistence)}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span>Platform</span>
              <select
                aria-label="Filter telemetry by platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as 'all' | Platform)}
                className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-normal text-ink"
              >
                <option value="all">All</option>
                <option value="android">Android</option>
                <option value="ios">iOS</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span>Model</span>
              <select
                aria-label="Filter telemetry by model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-normal text-ink"
              >
                <option value="all">All models</option>
                {manifest.payload.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-5 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
          <div className="bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">Total samples</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-ink"
              data-testid="kpi-total-samples"
            >
              {isTelemetryLive ? telemetry.total_samples : '—'}
            </p>
          </div>
          <div className="bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">Published buckets</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-ink"
              data-testid="kpi-published-buckets"
            >
              {isTelemetryLive ? eligibleBuckets.length : '—'}
            </p>
          </div>
          <div className="bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">Privacy threshold</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-primary">
              &ge; {minThreshold} samples
            </p>
          </div>
        </div>

        <div className="mt-6">
          {telemetrySource === 'loading' ? (
            <div
              data-testid="telemetry-loading-state"
              className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted"
            >
              Loading telemetry summary&hellip;
            </div>
          ) : telemetrySource === 'fallback' ? (
            <div
              data-testid="telemetry-offline-state"
              className="rounded-xl border border-dashed border-warn/60 bg-surface p-8 text-center"
            >
              <CloudOff
                className="mx-auto h-8 w-8 text-warn"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3 className="mt-3 text-base font-semibold text-ink">Telemetry API unavailable</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
                The telemetry API is currently unreachable
                {telemetryError ? ` (${telemetryError})` : ''}.{' '}
                {manifestSource === 'live'
                  ? 'Live signed model registry specs remain available above'
                  : `Static fallback model specs remain available above (unverified offline${
                      manifestError ? `; manifest error: ${manifestError}` : ''
                    })`}
                , and charts appear automatically once the API responds with eligible buckets.
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border-strong bg-sunken px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <RotateCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Retry connection
              </button>
            </div>
          ) : !hasChartData ? (
            <div
              data-testid="telemetry-empty-state"
              className="rounded-xl border border-dashed border-border-strong bg-surface p-8 text-center"
            >
              <Activity
                className="mx-auto h-8 w-8 text-ink-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3 className="mt-3 text-base font-semibold text-ink">
                Not enough anonymous samples yet
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
                Charts remain hidden until at least {minThreshold} opt-in benchmark reports exist
                for a model, platform, and coarse RAM bucket. Current sample count:{' '}
                {telemetry.total_samples}.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <TelemetryCharts buckets={eligibleBuckets} tableId={SUMMARY_TABLE_ID} />

              <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                <table
                  id={SUMMARY_TABLE_ID}
                  className="min-w-full divide-y divide-border text-left text-sm"
                >
                  <thead className="bg-sunken text-xs font-semibold text-ink-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Model / Quant
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Platform
                      </th>
                      <th scope="col" className="px-4 py-3">
                        RAM Bucket
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Samples
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Median tok/s (P25–P75)
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Median TTFT
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Median Peak RAM
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {eligibleBuckets.map((bucket) => (
                      <tr
                        key={`${bucket.model_id}-${bucket.quant}-${bucket.platform}-${bucket.ram_bucket}`}
                        className="hover:bg-bg/70"
                      >
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {bucket.model_id} ({bucket.quant})
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-ink">{bucket.platform}</td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {bucket.ram_bucket}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {bucket.sample_count}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                          {bucket.median_tokens_per_sec !== null
                            ? `${bucket.median_tokens_per_sec} (${bucket.p25_tokens_per_sec ?? '—'}–${bucket.p75_tokens_per_sec ?? '—'})`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {bucket.median_ttft_ms !== null ? `${bucket.median_ttft_ms} ms` : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {bucket.median_peak_ram_mb !== null
                            ? `${bucket.median_peak_ram_mb} MiB`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
