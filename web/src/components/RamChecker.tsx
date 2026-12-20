'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, CloudOff, Cpu, ShieldBan } from 'lucide-react';
import { fetchModelManifest } from '@/lib/api';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';
import {
  computeManifestFilter,
  computeRequiredDiskBytes,
  evaluateRamStatus,
  formatBytes,
  formatRamGb,
} from '@/lib/ramGuard';
import type { Platform, RamStatus, SignedManifestResponse } from '@/lib/types';

const RAM_PRESETS_GB = [3, 4, 6, 8, 12, 16, 24];
const FETCH_DEBOUNCE_MS = 200;

const STATUS_STYLES: Record<RamStatus, { badge: string; bar: string; icon: typeof CheckCircle2 }> =
  {
    ok: {
      badge: 'bg-ok-soft text-ok border-ok/30',
      bar: 'bg-ok',
      icon: CheckCircle2,
    },
    warn: {
      badge: 'bg-warn-soft text-warn border-warn/30',
      bar: 'bg-warn',
      icon: AlertTriangle,
    },
    block: {
      badge: 'bg-block-soft text-block border-block/30',
      bar: 'bg-block',
      icon: ShieldBan,
    },
  };

export function RamChecker() {
  const [ramGb, setRamGb] = useState<number>(6);
  const [platform, setPlatform] = useState<'all' | Platform>('all');
  const [manifest, setManifest] = useState<SignedManifestResponse>(FALLBACK_MANIFEST);
  const [source, setSource] = useState<'loading' | 'live' | 'fallback'>('loading');

  const ramMb = ramGb * 1024;
  const queryPlatform = platform === 'all' ? undefined : platform;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const timer = setTimeout(() => {
      async function load() {
        const result = await fetchModelManifest({
          ramMb,
          platform: queryPlatform,
          signal: controller.signal,
        });
        if (!active) return;
        setManifest(result.data);
        setSource(result.source);
      }

      load().catch(() => {
        // Aborted requests are expected during rapid slider adjustments.
      });
    }, FETCH_DEBOUNCE_MS);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [ramMb, queryPlatform]);

  const expectedPlatform = queryPlatform ?? null;
  const filter =
    manifest.filter &&
    manifest.filter.ram_mb === ramMb &&
    manifest.filter.platform === expectedPlatform
      ? manifest.filter
      : computeManifestFilter(manifest.payload.models, ramMb, queryPlatform);

  const models = manifest.payload.models.filter(
    (m) => !queryPlatform || m.platforms.includes(queryPlatform),
  );

  const okCount = filter.compatible_model_ids.length;
  const warnCount = filter.warn_model_ids.length;
  const blockCount = filter.blocked_model_ids.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Cpu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Interactive device check</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Can My Phone Run Vedok?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Pick your device memory to test eligibility using the exact runtime guardrails shared
            with the mobile app: <span className="font-semibold text-ok">&lt;50% OK</span>,{' '}
            <span className="font-semibold text-warn">50–60% Warn</span>,{' '}
            <span className="font-semibold text-block">&ge;60% Blocked</span>.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-2 self-start rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-normal text-ink-muted"
          role="status"
          aria-live="polite"
        >
          {source === 'live' ? (
            <>
              <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
              <span>Live manifest v{manifest.payload.manifest_version}</span>
            </>
          ) : source === 'loading' ? (
            <>
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-ink-muted"
                aria-hidden="true"
              />
              <span>Checking manifest&hellip;</span>
            </>
          ) : (
            <>
              <CloudOff className="h-4 w-4 text-warn" strokeWidth={1.75} aria-hidden="true" />
              <span>Offline catalog snapshot (v{manifest.payload.manifest_version})</span>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 rounded-xl border border-border bg-surface p-5 md:grid-cols-[1fr_auto]">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="device-ram-slider" className="text-sm font-semibold text-ink">
              Device Memory (RAM)
            </label>
            <span
              className="font-mono text-lg font-semibold text-primary"
              data-testid="selected-ram"
            >
              {ramGb} GB ({ramMb} MB)
            </span>
          </div>
          <input
            id="device-ram-slider"
            type="range"
            min={2}
            max={24}
            step={1}
            value={ramGb}
            aria-valuetext={`${ramGb} gigabytes`}
            onChange={(e) => setRamGb(Number(e.target.value))}
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-sunken accent-primary"
          />
          <p className="mt-1.5 text-xs text-ink-muted">
            Memory uses binary units (1 GiB = 1024 MiB), matching mobile OS memory guards.
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick RAM presets">
            {RAM_PRESETS_GB.map((preset) => {
              const active = ramGb === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRamGb(preset)}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-border-strong bg-surface text-ink hover:bg-sunken'
                  }`}
                >
                  {preset} GB
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <span className="text-sm font-semibold text-ink">Platform</span>
          <div
            className="mt-2 inline-flex rounded-xl border border-border bg-sunken p-1"
            role="group"
            aria-label="Platform filter"
          >
            {(['all', 'android', 'ios'] as const).map((item) => {
              const active = platform === item;
              const label = item === 'all' ? 'All' : item === 'ios' ? 'iOS' : 'Android';
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlatform(item)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-surface text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-3 text-xs"
        aria-live="polite"
        data-testid="ram-summary"
      >
        <span className="rounded-full bg-ok-soft px-3 py-1 font-semibold text-ok">
          {okCount} compatible
        </span>
        <span className="rounded-full bg-warn-soft px-3 py-1 font-semibold text-warn">
          {warnCount} tight fit
        </span>
        <span className="rounded-full bg-block-soft px-3 py-1 font-semibold text-block">
          {blockCount} blocked
        </span>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {models.map((model) => {
          const evalResult = evaluateRamStatus(model.estimated_ram_mb, ramMb);
          const style = STATUS_STYLES[evalResult.status];
          const StatusIcon = style.icon;
          const isRecommended = filter.recommended_model_id === model.id;
          const barWidth = Math.min(100, Math.max(4, evalResult.percent));
          const requiredDiskBytes = computeRequiredDiskBytes(model.size_bytes);

          return (
            <article
              key={model.id}
              data-testid={`model-card-${model.id}`}
              data-status={evalResult.status}
              className={`p-4 transition-colors sm:p-5 ${isRecommended ? 'bg-primary-soft/45' : 'bg-surface'}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-ink">{model.name}</h3>
                    {isRecommended && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-0.5 text-xs font-semibold text-on-primary">
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    {model.quant} &middot; KV {model.kv_cache_quant} &middot;{' '}
                    {formatBytes(model.size_bytes)}
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-2.5 py-1 text-xs font-semibold ${style.badge}`}
                >
                  <StatusIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {evalResult.label}
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">
                    Est. runtime memory:{' '}
                    <span className="font-mono font-semibold text-ink">
                      {model.estimated_ram_mb} MB ({formatRamGb(model.estimated_ram_mb)})
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-ink">{evalResult.percent}%</span>
                </div>
                <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-sunken">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${style.bar}`}
                    style={{ width: `${barWidth}%` }}
                  />
                  <span
                    className="absolute top-0 bottom-0 left-[50%] w-px bg-ink/40"
                    aria-hidden="true"
                  />
                  <span
                    className="absolute top-0 bottom-0 left-[60%] w-px bg-block/60"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-ink-muted">{evalResult.reason}</p>
                  <p className="font-mono text-xs text-ink-muted">
                    Free storage required: &ge; {formatBytes(requiredDiskBytes)} (1.25&times; + 256
                    MiB)
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
