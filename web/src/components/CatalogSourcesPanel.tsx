import { CloudOff, Link2, ShieldCheck } from 'lucide-react';
import { formatBytes } from '@/lib/ramGuard';
import type { SignedManifestResponse } from '@/lib/types';

export interface CatalogSourcesPanelProps {
  manifest: SignedManifestResponse;
  source: 'loading' | 'live' | 'fallback';
  error: string | null;
}

export function CatalogSourcesPanel({ manifest, source, error }: CatalogSourcesPanelProps) {
  const additionalKeys =
    manifest.signatures?.map((entry) => entry.key_id).filter((id) => id !== manifest.key_id) ?? [];
  const allKeyIds = [manifest.key_id, ...additionalKeys];

  return (
    <section aria-labelledby="catalog-sources-heading" data-testid="catalog-sources-panel">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Link2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Catalog sources</span>
          </div>
          <h2
            id="catalog-sources-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-ink"
          >
            Read-Only Model Source Registry
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Upstream artifact URLs, SHA-256 digests, exact byte sizes, and signing keys published in{' '}
            <code className="rounded-md bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
              /v1/models/manifest
            </code>{' '}
            (manifest v{manifest.payload.manifest_version}).
          </p>
        </div>

        <span
          data-testid="catalog-sources-status"
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-surface px-3 py-1 text-xs font-normal text-ink-muted"
          role="status"
          aria-live="polite"
        >
          {source === 'live' ? (
            <>
              <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.75} aria-hidden="true" />
              <span>Live manifest sources</span>
            </>
          ) : source === 'loading' ? (
            <>
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-ink-muted"
                aria-hidden="true"
              />
              <span>Loading catalog sources&hellip;</span>
            </>
          ) : (
            <>
              <CloudOff className="h-4 w-4 text-warn" strokeWidth={1.75} aria-hidden="true" />
              <span>Offline fallback sources</span>
            </>
          )}
        </span>
      </div>

      {source === 'fallback' && (
        <div
          data-testid="catalog-sources-fallback"
          className="mt-4 flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-xs text-ink"
        >
          <CloudOff
            className="mt-0.5 h-4 w-4 shrink-0 text-warn"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p>
            Backend manifest endpoint is unreachable{error ? ` (${error})` : ''}. Displaying bundled
            static fallback source metadata; live signatures and upstream URLs cannot be confirmed
            until the API reconnects.
          </p>
        </div>
      )}

      <ul
        data-testid="catalog-sources-list"
        className="mt-5 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface"
      >
        {manifest.payload.models.map((model) => (
          <li key={model.id} data-testid={`catalog-source-${model.id}`} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-base font-semibold text-ink">{model.name}</h3>
                <span className="font-mono text-xs text-ink-muted">{model.id}</span>
              </div>
              <span className="rounded-lg bg-sunken px-2.5 py-0.5 text-xs text-ink-muted">
                {model.license}
              </span>
            </div>

            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-[120px_1fr]">
              <dt className="font-semibold text-ink-muted">Upstream URL</dt>
              <dd className="break-all font-mono text-ink">{model.download_url}</dd>

              <dt className="font-semibold text-ink-muted">SHA-256</dt>
              <dd className="break-all font-mono text-ink-muted">{model.sha256}</dd>

              <dt className="font-semibold text-ink-muted">Size</dt>
              <dd className="font-mono text-ink">
                {formatBytes(model.size_bytes)} ({model.size_bytes.toLocaleString()} bytes)
              </dd>

              <dt className="font-semibold text-ink-muted">Signing key</dt>
              <dd className="font-mono text-ink-muted">{allKeyIds.join(', ')}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
